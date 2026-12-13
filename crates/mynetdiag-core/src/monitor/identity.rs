//! Which network the monitors measure on (DESIGN §10.2 "samples get a new `network_id`"; ADR 013
//! left network identity to S15; ADR 019, decision 7).
//!
//! A network is recognized by a key made from the local fingerprint, without sending anything:
//! the kind of the primary interface, the gateway's address, and, when known, the gateway's MAC
//! and the DHCP server. Two homes with the same router address and no MAC on record (the macOS
//! neighbor table is often empty, ADR 005) share a key; S20 adds the SSID and BSSID. The key holds
//! the user's identifiers and stays in the local database.

use super::scheduler::NetworkContext;
use crate::fingerprint::{Dhcp, LocalFingerprint};
use mynetdiag_store::NetworkId;

/// The key of the network `local` describes; `None` when offline (no gateway).
pub fn network_key(local: &LocalFingerprint) -> Option<String> {
    let gateway = local.gateway()?;
    let kind = local
        .interface
        .as_ref()
        .and_then(|i| serde_json::to_value(i.kind).ok())
        .and_then(|v| v.as_str().map(str::to_owned))
        .unwrap_or_else(|| "unknown".into());
    let mac = local
        .gateway_mac
        .as_deref()
        .map(str::to_ascii_lowercase)
        .unwrap_or_else(|| "-".into());
    let dhcp = match local.dhcp {
        Dhcp::Server { address } => address.to_string(),
        _ => "-".into(),
    };
    Some(format!("v1|{kind}|{gateway}|{mac}|{dhcp}"))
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
    use super::*;
    use mynetdiag_platform::permissions::PermissionState;
    use std::net::IpAddr;

    #[test]
    fn the_key_names_the_interface_kind_gateway_mac_and_dhcp_server() {
        let mut local = crate::testnet::local(PermissionState::Granted);
        local.gateway_mac = Some("00:00:5E:00:53:01".into());
        let gateway = local.gateway().unwrap();
        let key = network_key(&local).unwrap();
        assert_eq!(
            key,
            format!("v1|ethernet|{gateway}|00:00:5e:00:53:01|{gateway}")
        );
        local.gateway_mac = None;
        local.dhcp = Dhcp::Unknown;
        assert_eq!(
            network_key(&local).unwrap(),
            format!("v1|ethernet|{gateway}|-|-")
        );
        local.gateways.clear();
        assert_eq!(network_key(&local), None);
        let ctx = context(&local, None, true);
        assert!(!ctx.online && ctx.metered);
        let _: Option<IpAddr> = ctx.gateway;
    }
}
