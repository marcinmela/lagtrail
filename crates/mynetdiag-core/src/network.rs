//! Recognizing a network again (DESIGN §9.1; ADR 016).
//!
//! Networks get names ("Home", "Office"), so the app must tell from a fingerprint whether it has
//! seen the network before. [`agreement`] compares two fingerprints:
//!
//! - **The gateway address must be the same.** Without a gateway (offline, or a tunnel without a
//!   next hop) a network cannot be recognized.
//! - **The interface does not count.** Cable and Wi-Fi to the same router are the same network
//!   (DESIGN §9.2, "Cable ↔ Wi-Fi"). This is the difference from
//!   [`crate::fingerprint::compare`], which invalidates a run when the interface changes.
//! - **Values known on both sides must agree:** the gateway MAC, the DHCP server and the public
//!   origin AS. A value missing on one side (the neighbor table often hides the MAC on macOS,
//!   ADR 005; the AS needs a scan) neither confirms nor contradicts.
//! - DNS servers, the proxy, the VPN state and the public address do not count: they change
//!   while the network stays the same (ADR 010, ADR 013).
//!
//! Two different networks with the same private gateway address, and no MAC, DHCP server or AS
//! known on one side, look the same. [`best_match`] then prefers the stored network whose known
//! values agree most.

use std::net::IpAddr;

use crate::fingerprint::{Dhcp, Fingerprint, Lookup};

/// How well two fingerprints agree: `None` when they are different networks (or either has no
/// gateway), else the number of values beyond the gateway that are known on both sides and equal.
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

/// Whether `a` and `b` are the same network.
pub fn same_network(a: &Fingerprint, b: &Fingerprint) -> bool {
    agreement(a, b).is_some()
}

/// The candidate that is the same network as `current` with the most agreeing values; on a tie,
/// the first one (callers pass the oldest first).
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

/// The fingerprint to keep for a network seen again: `new`, with the gateway MAC, the DHCP
/// server and the public part taken from `old` where `new` does not know them.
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

#[cfg(test)]
mod tests {
    use mynetdiag_platform::local::events::InterfaceRef;
    use mynetdiag_platform::local::interfaces::InterfaceKind;
    use mynetdiag_platform::permissions::PermissionState;

    use super::*;
    use crate::fingerprint::{AsOrigin, LocalFingerprint, PublicFingerprint};

    // Synthetic values only (ADR 007): documentation ranges and the allowlisted LAN placeholders.
    fn ip(s: &str) -> IpAddr {
        s.parse().unwrap()
    }

    fn home(kind: InterfaceKind) -> Fingerprint {
        Fingerprint {
            local: LocalFingerprint {
                interface: Some(InterfaceRef {
                    name: match kind {
                        InterfaceKind::WiFi => "en0".into(),
                        _ => "en9".into(),
                    },
                    kind,
                }),
                gateways: vec![ip("192.168.50.1"), ip("2001:db8::1")],
                gateway_mac: Some("00:00:5e:00:53:01".into()),
                dhcp: Dhcp::Server {
                    address: ip("192.168.50.1"),
                },
                dns_servers: vec!["192.168.50.1".into()],
                vpn: None,
                proxy: Some(false),
                local_network: PermissionState::Granted,
            },
            public: PublicFingerprint {
                address: Lookup::Found {
                    value: ip("198.51.100.17"),
                },
                origin: Lookup::Found {
                    value: AsOrigin {
                        asn: 64500,
                        other_asns: vec![],
                        prefix: "198.51.100.0/24".into(),
                        country: "ZZ".into(),
                        registry: "example".into(),
                        name: Some("ExampleNet".into()),
                    },
                },
                first_public_hop: Some(ip("203.0.113.1")),
            },
        }
    }

    /// `f` with a change to its local part.
    fn with(f: &Fingerprint, change: impl FnOnce(&mut LocalFingerprint)) -> Fingerprint {
        let mut c = f.clone();
        change(&mut c.local);
        c
    }

    fn unknown_extras(mut f: Fingerprint) -> Fingerprint {
        f.local.gateway_mac = None;
        f.local.dhcp = Dhcp::Unknown;
        f.public = PublicFingerprint::default();
        f
    }

    #[test]
    fn cable_and_wifi_to_one_router_are_one_network() {
        let cable = home(InterfaceKind::Ethernet);
        let wifi = home(InterfaceKind::WiFi);
        assert_eq!(agreement(&cable, &wifi), Some(3));
        assert!(same_network(&wifi, &cable));
    }

    #[test]
    fn unknown_values_neither_confirm_nor_contradict() {
        let full = home(InterfaceKind::Ethernet);
        let bare = unknown_extras(home(InterfaceKind::WiFi));
        assert_eq!(agreement(&full, &bare), Some(0));

        // The MAC case is ignored (the neighbor table prints it in either case).
        let upper = with(&full, |l| l.gateway_mac = Some("00:00:5E:00:53:01".into()));
        assert_eq!(agreement(&full, &upper), Some(3));
    }

    #[test]
    fn a_known_difference_means_another_network() {
        let a = home(InterfaceKind::Ethernet);

        let gateway = with(&a, |l| l.gateways = vec![ip("10.44.0.1")]);
        assert_eq!(agreement(&a, &gateway), None);

        let mac = with(&a, |l| l.gateway_mac = Some("00:00:5e:00:53:02".into()));
        assert_eq!(agreement(&a, &mac), None);

        let dhcp = with(&a, |l| {
            l.dhcp = Dhcp::Server {
                address: ip("192.168.50.2"),
            }
        });
        assert_eq!(agreement(&a, &dhcp), None);

        let mut asn = a.clone();
        if let Lookup::Found { value } = &mut asn.public.origin {
            value.asn = 64501;
        }
        assert_eq!(agreement(&a, &asn), None);

        // The public address, DNS servers and proxy do not count.
        let mut moved = with(&a, |l| {
            l.dns_servers = vec!["1.1.1.1".into()];
            l.proxy = Some(true);
        });
        moved.public.address = Lookup::Found {
            value: ip("198.51.100.99"),
        };
        assert_eq!(agreement(&a, &moved), Some(3));
    }

    #[test]
    fn no_gateway_no_network() {
        let a = home(InterfaceKind::Ethernet);
        let offline = with(&a, |l| l.gateways.clear());
        assert_eq!(agreement(&a, &offline), None);
        assert_eq!(agreement(&offline, &offline), None);
    }

    #[test]
    fn the_best_match_has_the_most_agreeing_values() {
        let current = home(InterfaceKind::WiFi);
        let bare = unknown_extras(home(InterfaceKind::Ethernet));
        let full = home(InterfaceKind::Ethernet);
        let other = with(&full, |l| l.gateway_mac = Some("00:00:5e:00:53:09".into()));

        assert_eq!(
            best_match(&current, [(1, &bare), (2, &other), (3, &full)]),
            Some(3)
        );
        // A tie goes to the first candidate.
        assert_eq!(best_match(&current, [(1, &full), (2, &full)]), Some(1));
        assert_eq!(best_match(&current, [(2, &other)]), None);
        assert_eq!(best_match::<i32>(&current, []), None);
    }

    #[test]
    fn merge_keeps_what_was_known() {
        let old = home(InterfaceKind::Ethernet);
        let new = unknown_extras(home(InterfaceKind::WiFi));
        let merged = merge(&old, &new);
        let (
            Fingerprint { local: m, .. },
            Fingerprint { local: n, .. },
            Fingerprint { local: o, .. },
        ) = (&merged, &new, &old);
        assert_eq!(m.interface, n.interface);
        assert_eq!(m.gateway_mac, o.gateway_mac);
        assert_eq!(m.dhcp, o.dhcp);
        assert_eq!(merged.public, old.public);

        // Newer known values win.
        let mut newer = home(InterfaceKind::WiFi);
        newer.public.address = Lookup::Found {
            value: ip("198.51.100.99"),
        };
        assert_eq!(merge(&old, &newer).public.address, newer.public.address);
    }
}
