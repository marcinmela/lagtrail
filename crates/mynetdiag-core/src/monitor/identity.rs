//! Which network the monitors measure on (DESIGN §10.2 "samples get a new `network_id`"; ADR 019,
//! decision 7).
//!
//! A network is recognized by comparing fingerprints, with the rule S12 set for naming networks
//! (ADR 016 §1), so a network the user named is the one its samples point to:
//!
//! - the gateway address must be the same (no gateway: no network);
//! - the interface does not count: cable and Wi-Fi to one router are one network (DESIGN §9.2);
//! - the gateway MAC, the DHCP server and the origin AS must agree when both sides know them; a
//!   value missing on one side (the macOS neighbor table often hides the MAC, ADR 005) neither
//!   confirms nor contradicts;
//! - DNS, proxy, VPN and the public address do not count.
//!
//! Of the stored networks that match, the one with the most agreeing values wins (the oldest on
//! a tie). No match: a new row. A match: its fingerprint is merged (values known before stay)
//! and `last_seen` moves on.
//!
//! The rule mirrors `mynetdiag_core::network` on S12's branch (ADR 016); once both are merged,
//! this module calls that one instead of keeping its own copy.

use std::net::IpAddr;

use mynetdiag_store::{NetworkId, Store};

use super::scheduler::NetworkContext;
use crate::fingerprint::{Dhcp, Fingerprint, LocalFingerprint, Lookup, PublicFingerprint};

/// How well two fingerprints agree: `None` when they are different networks (or either has no
/// gateway), else the number of values beyond the gateway known on both sides and equal.
pub fn agreement(a: &Fingerprint, b: &Fingerprint) -> Option<u8> {
    let gateway = a.local.gateway()?;
    if b.local.gateway()? != gateway {
        return None;
    }
    let mut score = 0;
    if let (Some(x), Some(y)) = (&a.local.gateway_mac, &b.local.gateway_mac) {
        if !x.eq_ignore_ascii_case(y) {
            return None;
        }
        score += 1;
    }
    if let (Some(x), Some(y)) = (dhcp_server(a), dhcp_server(b)) {
        if x != y {
            return None;
        }
        score += 1;
    }
    if let (Some(x), Some(y)) = (asn(a), asn(b)) {
        if x != y {
            return None;
        }
        score += 1;
    }
    Some(score)
}

/// The candidate that is the same network as `current` with the most agreeing values; on a tie,
/// the first (pass the oldest first).
pub fn best_match<'a, K: Copy>(
    current: &Fingerprint,
    candidates: impl IntoIterator<Item = (K, &'a Fingerprint)>,
) -> Option<K> {
    let mut best: Option<(K, u8)> = None;
    for (key, candidate) in candidates {
        if let Some(score) = agreement(current, candidate)
            && best.is_none_or(|(_, s)| score > s)
        {
            best = Some((key, score));
        }
    }
    best.map(|(key, _)| key)
}

/// The fingerprint to keep for a network seen again: `new`, with the gateway MAC, the DHCP server
/// and the public part taken from `old` where `new` does not know them.
pub fn merge(old: &Fingerprint, new: &Fingerprint) -> Fingerprint {
    let mut merged = new.clone();
    let Fingerprint { local: m, .. } = &mut merged;
    let Fingerprint { local: o, .. } = old;
    if m.gateway_mac.is_none() {
        m.gateway_mac.clone_from(&o.gateway_mac);
    }
    if dhcp_server(new).is_none() && dhcp_server(old).is_some() {
        m.dhcp = o.dhcp;
    }
    if merged.public.address.value().is_none() && old.public.address.value().is_some() {
        merged.public.address = old.public.address.clone();
    }
    if asn(&merged).is_none() && asn(old).is_some() {
        merged.public.origin = old.public.origin.clone();
    }
    if merged.public.first_public_hop.is_none() {
        merged.public.first_public_hop = old.public.first_public_hop;
    }
    merged
}

fn dhcp_server(f: &Fingerprint) -> Option<IpAddr> {
    match f.local.dhcp {
        Dhcp::Server { address } => Some(address),
        Dhcp::NoLease | Dhcp::Unknown => None,
    }
}

fn asn(f: &Fingerprint) -> Option<u32> {
    match &f.public.origin {
        Lookup::Found { value } => Some(value.asn),
        _ => None,
    }
}

/// The id of the network `local` describes: the best stored match (updated) or a new row.
/// `None` when offline (no gateway).
pub fn resolve(
    store: &Store,
    local: &LocalFingerprint,
    now: i64,
) -> mynetdiag_store::Result<Option<NetworkId>> {
    let current = Fingerprint {
        local: local.clone(),
        public: PublicFingerprint::default(),
    };
    if local.gateway().is_none() {
        return Ok(None);
    }
    let stored: Vec<(NetworkId, Fingerprint)> = store
        .network_fingerprints()?
        .into_iter()
        .filter_map(|(id, json)| Some((id, serde_json::from_str(&json).ok()?)))
        .collect();
    let json = |f: &Fingerprint| serde_json::to_string(f).expect("a fingerprint serializes");
    match best_match(&current, stored.iter().map(|(id, f)| (*id, f))) {
        Some(id) => {
            let old = &stored.iter().find(|(i, _)| *i == id).expect("matched").1;
            store.network_seen(id, &json(&merge(old, &current)), now)?;
            Ok(Some(id))
        }
        None => Ok(Some(store.insert_seen_network(&json(&current), now)?)),
    }
}

/// The context for the scheduler.
pub fn context(
    local: &LocalFingerprint,
    network_id: Option<NetworkId>,
    metered: bool,
) -> NetworkContext {
    NetworkContext {
        network_id,
        gateway: local.gateway(),
        dns: local.dns_addresses(),
        online: local.gateway().is_some(),
        metered,
    }
}

#[cfg(test)]
mod tests {
    use mynetdiag_platform::local::interfaces::InterfaceKind;
    use mynetdiag_platform::permissions::PermissionState;

    use super::*;

    fn home() -> LocalFingerprint {
        crate::testnet::local(PermissionState::Granted)
    }

    #[test]
    fn cable_and_wifi_to_one_router_are_one_network() {
        let store = Store::open_in_memory().unwrap();
        let cable = home();
        let id = resolve(&store, &cable, 1).unwrap().unwrap();
        let mut wifi = cable.clone();
        wifi.interface.as_mut().unwrap().kind = InterfaceKind::WiFi;
        wifi.interface.as_mut().unwrap().name = "en0".into();
        assert_eq!(resolve(&store, &wifi, 2).unwrap(), Some(id));
        assert_eq!(store.counts().unwrap().networks, 1);
    }

    #[test]
    fn a_missing_mac_neither_confirms_nor_splits_and_is_kept() {
        let store = Store::open_in_memory().unwrap();
        let with_mac = home();
        let id = resolve(&store, &with_mac, 1).unwrap().unwrap();
        let mut hidden = with_mac.clone();
        hidden.gateway_mac = None;
        assert_eq!(resolve(&store, &hidden, 2).unwrap(), Some(id));
        // The MAC known before is kept in the stored fingerprint.
        let (_, json) = store.network_fingerprints().unwrap().remove(0);
        let Fingerprint { local: stored, .. } = serde_json::from_str(&json).unwrap();
        assert_eq!(stored.gateway_mac, with_mac.gateway_mac);
        // Another router at the same address (other MAC) is another network.
        let mut other = with_mac.clone();
        other.gateway_mac = Some("00:00:5e:00:53:02".into());
        let other_id = resolve(&store, &other, 3).unwrap().unwrap();
        assert_ne!(other_id, id);
        // A fingerprint without a MAC now matches both; the oldest wins on a tie.
        assert_eq!(resolve(&store, &hidden, 4).unwrap(), Some(id));
    }

    #[test]
    fn offline_is_no_network_and_a_new_gateway_is_a_new_network() {
        let store = Store::open_in_memory().unwrap();
        let mut offline = home();
        offline.gateways.clear();
        assert_eq!(resolve(&store, &offline, 1).unwrap(), None);
        let a = resolve(&store, &home(), 2).unwrap();
        let mut elsewhere = home();
        elsewhere.gateways = vec!["10.44.0.1".parse().unwrap()];
        elsewhere.gateway_mac = None;
        elsewhere.dhcp = Dhcp::Unknown;
        assert_ne!(resolve(&store, &elsewhere, 3).unwrap(), a);
        let ctx = context(&offline, None, true);
        assert!(!ctx.online && ctx.metered && ctx.gateway.is_none());
    }

    #[test]
    fn a_named_row_written_by_another_part_of_the_app_is_found() {
        // S12 stores the merged `Fingerprint` JSON when the user names a network.
        let store = Store::open_in_memory().unwrap();
        let named = Fingerprint {
            local: home(),
            public: PublicFingerprint::default(),
        };
        let id = store
            .insert_seen_network(&serde_json::to_string(&named).unwrap(), 1)
            .unwrap();
        assert_eq!(resolve(&store, &home(), 2).unwrap(), Some(id));
    }
}
