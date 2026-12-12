//! macOS: CoreWLAN (`CWWiFiClient.sharedWiFiClient().interface()`).
//!
//! Since macOS 14, `ssid`/`ssidData`/`bssid` return nil unless the *responsible* process (the app,
//! not a CLI tool run from a terminal) has Location authorization (ADR 005). Signal, noise and
//! channel do not need it.

// CoreWLAN getters are `unsafe` in objc2 only because they are not audited; they are plain
// property reads without preconditions.
#![allow(unsafe_code)]

use objc2_core_wlan::{CWChannelBand, CWChannelWidth, CWWiFiClient};

use super::{ApiCall, Band, WifiConnection, WifiError, parse_mac};

pub(super) fn read_current() -> Result<Option<WifiConnection>, WifiError> {
    // SAFETY: `sharedWiFiClient` returns a process-wide singleton; Apple documents CWWiFiClient
    // and CWInterface property reads as safe from any thread.
    let client = unsafe { CWWiFiClient::sharedWiFiClient() };
    // SAFETY: as above.
    let Some(iface) = (unsafe { client.interface() }) else {
        return Ok(None);
    };

    // SAFETY (all blocks below): property getters on a live CWInterface / CWChannel.
    let mut c = WifiConnection {
        interface: unsafe { iface.interfaceName() }.map(|s| s.to_string()),
        powered_on: Some(unsafe { iface.powerOn() }),
        api_calls: vec![ApiCall::ok("CWWiFiClient.interface")],
        ..WifiConnection::default()
    };

    match unsafe { iface.ssidData() } {
        Some(data) => {
            c.ssid = Some(data.to_vec());
            c.api_calls.push(ApiCall::ok("CWInterface.ssidData"));
        }
        None => c
            .api_calls
            .push(ApiCall::failed("CWInterface.ssidData", "nil")),
    }
    match unsafe { iface.bssid() } {
        Some(text) => {
            let text = text.to_string();
            c.bssid = parse_mac(&text);
            c.api_calls.push(if c.bssid.is_some() {
                ApiCall::ok("CWInterface.bssid")
            } else {
                // Do not echo the value: it may be a real BSSID.
                ApiCall::failed("CWInterface.bssid", "unparsable")
            });
        }
        None => c
            .api_calls
            .push(ApiCall::failed("CWInterface.bssid", "nil")),
    }

    // 0 means "not associated" for both values.
    let rssi = unsafe { iface.rssiValue() };
    let noise = unsafe { iface.noiseMeasurement() };
    c.rssi_dbm = (rssi != 0).then_some(rssi as i32);
    c.noise_dbm = (noise != 0).then_some(noise as i32);
    let rate = unsafe { iface.transmitRate() };
    c.tx_rate_mbps = (rate > 0.0).then_some(rate);

    if let Some(channel) = unsafe { iface.wlanChannel() } {
        let number = unsafe { channel.channelNumber() };
        c.channel = u32::try_from(number).ok().filter(|n| *n > 0);
        c.band = match unsafe { channel.channelBand() } {
            CWChannelBand::Band2GHz => Some(Band::Ghz2_4),
            CWChannelBand::Band5GHz => Some(Band::Ghz5),
            CWChannelBand::Band6GHz => Some(Band::Ghz6),
            _ => None,
        };
        c.channel_width_mhz = match unsafe { channel.channelWidth() } {
            CWChannelWidth::Width20MHz => Some(20),
            CWChannelWidth::Width40MHz => Some(40),
            CWChannelWidth::Width80MHz => Some(80),
            CWChannelWidth::Width160MHz => Some(160),
            _ => None,
        };
        c.api_calls.push(ApiCall::ok("CWInterface.wlanChannel"));
    } else {
        c.api_calls
            .push(ApiCall::failed("CWInterface.wlanChannel", "nil"));
    }

    Ok(Some(c))
}
