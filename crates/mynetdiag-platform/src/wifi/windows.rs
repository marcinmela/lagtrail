//! Windows: WinRT `WlanConnectionProfileDetails.GetConnectedSsid` + the Native Wi-Fi (WLAN) API.
//!
//! Windows 11 24H2 gates Wi-Fi data behind location consent: without it,
//! `WlanQueryInterface(wlan_intf_opcode_current_connection)` and `WlanGetNetworkBssList` fail with
//! `ERROR_ACCESS_DENIED`. Microsoft points to `GetConnectedSsid` for the SSID. Every call's
//! outcome is recorded in `api_calls`. **Runtime behavior is unverified in S03** (no Windows
//! machine); this path only compiles in CI (ADR 005).

// Win32 WLAN API calls and reads of the structures it allocates.
#![allow(unsafe_code)]

use std::ffi::c_void;
use std::ptr;

use windows::Networking::Connectivity::NetworkInformation;
use windows::Security::Authorization::AppCapabilityAccess::{
    AppCapability, AppCapabilityAccessStatus,
};
use windows::Win32::Foundation::HANDLE;
use windows::Win32::NetworkManagement::WiFi::{
    WLAN_BSS_LIST, WLAN_CONNECTION_ATTRIBUTES, WLAN_INTERFACE_INFO_LIST, WLAN_INTF_OPCODE,
    WlanCloseHandle, WlanEnumInterfaces, WlanFreeMemory, WlanGetNetworkBssList, WlanOpenHandle,
    WlanQueryInterface, dot11_BSS_type_infrastructure, wlan_interface_state_connected,
    wlan_intf_opcode_channel_number, wlan_intf_opcode_current_connection, wlan_intf_opcode_rssi,
};
use windows::core::HSTRING;

use super::{ApiCall, Band, WifiConnection, WifiError};

const ERROR_ACCESS_DENIED: u32 = 5;
const ERROR_SERVICE_NOT_ACTIVE: u32 = 1062;
const ERROR_NOT_FOUND: u32 = 1168;

fn win32_error(code: u32) -> String {
    match code {
        ERROR_ACCESS_DENIED => "ERROR_ACCESS_DENIED (5)".into(),
        ERROR_SERVICE_NOT_ACTIVE => "ERROR_SERVICE_NOT_ACTIVE (1062)".into(),
        ERROR_NOT_FOUND => "ERROR_NOT_FOUND (1168)".into(),
        other => format!("Win32 error {other}"),
    }
}

/// Status of a capability (`location`, `wiFiControl`) for this process.
fn capability(name: &str) -> String {
    let status = AppCapability::Create(&HSTRING::from(name)).and_then(|c| c.CheckAccess());
    match status {
        Ok(AppCapabilityAccessStatus::Allowed) => "Allowed".into(),
        Ok(AppCapabilityAccessStatus::DeniedByUser) => "DeniedByUser".into(),
        Ok(AppCapabilityAccessStatus::DeniedBySystem) => "DeniedBySystem".into(),
        Ok(AppCapabilityAccessStatus::UserPromptRequired) => "UserPromptRequired".into(),
        Ok(other) => format!("status {}", other.0),
        Err(e) => format!("error {e}"),
    }
}

/// WLAN client handle, closed on drop.
struct Client(HANDLE);

impl Drop for Client {
    fn drop(&mut self) {
        // SAFETY: the handle came from a successful WlanOpenHandle and is closed once.
        unsafe { WlanCloseHandle(self.0, None) };
    }
}

/// Memory allocated by the WLAN API, freed on drop.
struct WlanMemory(*mut c_void);

impl Drop for WlanMemory {
    fn drop(&mut self) {
        if !self.0.is_null() {
            // SAFETY: the pointer was returned by a WLAN API function and is freed once.
            unsafe { WlanFreeMemory(self.0) };
        }
    }
}

/// `WlanQueryInterface` for one opcode; returns the WLAN-allocated buffer.
fn query(
    client: &Client,
    guid: &windows::core::GUID,
    opcode: WLAN_INTF_OPCODE,
) -> Result<WlanMemory, u32> {
    let mut size = 0u32;
    let mut data: *mut c_void = ptr::null_mut();
    // SAFETY: valid handle and GUID; out-pointers point to locals.
    let rc =
        unsafe { WlanQueryInterface(client.0, guid, opcode, None, &mut size, &mut data, None) };
    let memory = WlanMemory(data);
    if rc != 0 {
        return Err(rc);
    }
    if memory.0.is_null() {
        return Err(ERROR_NOT_FOUND);
    }
    Ok(memory)
}

pub(super) fn read_current() -> Result<Option<WifiConnection>, WifiError> {
    let mut c = WifiConnection::default();

    // 1. Consent, as the OS sees it for this process (does not prompt).
    c.api_calls.push(ApiCall::failed(
        "AppCapability(location).CheckAccess",
        capability("location"),
    ));
    c.api_calls.push(ApiCall::failed(
        "AppCapability(wiFiControl).CheckAccess",
        capability("wiFiControl"),
    ));

    // 2. WinRT: the SSID path Microsoft documents as the replacement.
    let winrt_ssid = NetworkInformation::GetInternetConnectionProfile().and_then(|profile| {
        if profile.IsWlanConnectionProfile()? {
            Ok(Some(
                profile.WlanConnectionProfileDetails()?.GetConnectedSsid()?,
            ))
        } else {
            Ok(None)
        }
    });
    match winrt_ssid {
        Ok(Some(ssid)) => {
            c.ssid = Some(ssid.to_string_lossy().into_bytes());
            c.api_calls
                .push(ApiCall::ok("WlanConnectionProfileDetails.GetConnectedSsid"));
        }
        Ok(None) => c.api_calls.push(ApiCall::failed(
            "WlanConnectionProfileDetails.GetConnectedSsid",
            "internet profile is not Wi-Fi",
        )),
        Err(e) => c.api_calls.push(ApiCall::failed(
            "WlanConnectionProfileDetails.GetConnectedSsid",
            e.to_string(),
        )),
    }

    // 3. Native Wi-Fi API.
    let mut negotiated = 0u32;
    let mut handle = HANDLE::default();
    // SAFETY: out-pointers point to locals.
    let rc = unsafe { WlanOpenHandle(2, None, &mut negotiated, &mut handle) };
    if rc == ERROR_SERVICE_NOT_ACTIVE {
        // WLAN AutoConfig is not running: no Wi-Fi adapter in use.
        return Ok(None);
    }
    if rc != 0 {
        return Err(WifiError {
            api: "WlanOpenHandle",
            message: win32_error(rc),
        });
    }
    let client = Client(handle);

    let mut list: *mut WLAN_INTERFACE_INFO_LIST = ptr::null_mut();
    // SAFETY: valid handle; out-pointer points to a local.
    let rc = unsafe { WlanEnumInterfaces(client.0, None, &mut list) };
    let list_memory = WlanMemory(list.cast());
    if rc != 0 || list.is_null() {
        return Err(WifiError {
            api: "WlanEnumInterfaces",
            message: win32_error(rc),
        });
    }
    // SAFETY: the API returned a list with `dwNumberOfItems` entries laid out inline.
    let interfaces = unsafe {
        std::slice::from_raw_parts(
            (*list).InterfaceInfo.as_ptr(),
            (*list).dwNumberOfItems as usize,
        )
    };
    let Some(iface) = interfaces
        .iter()
        .find(|i| i.isState == wlan_interface_state_connected)
        .or(interfaces.first())
    else {
        return Ok(None);
    };
    let guid = iface.InterfaceGuid;
    let description = &iface.strInterfaceDescription;
    let end = description
        .iter()
        .position(|ch| *ch == 0)
        .unwrap_or(description.len());
    c.interface = Some(String::from_utf16_lossy(&description[..end]));
    drop(list_memory);

    let mut ssid_for_bss = None;
    match query(&client, &guid, wlan_intf_opcode_current_connection) {
        Ok(memory) => {
            // SAFETY: this opcode returns a WLAN_CONNECTION_ATTRIBUTES.
            let attrs = unsafe { &*(memory.0 as *const WLAN_CONNECTION_ATTRIBUTES) };
            let assoc = &attrs.wlanAssociationAttributes;
            let len = (assoc.dot11Ssid.uSSIDLength as usize).min(assoc.dot11Ssid.ucSSID.len());
            let ssid = assoc.dot11Ssid.ucSSID[..len].to_vec();
            if c.ssid.is_none() {
                c.ssid = Some(ssid);
            }
            ssid_for_bss = Some(assoc.dot11Ssid);
            c.bssid = Some(assoc.dot11Bssid);
            c.signal_quality_percent = Some(assoc.wlanSignalQuality);
            c.tx_rate_mbps = Some(f64::from(assoc.ulTxRate) / 1000.0); // kbit/s
            c.api_calls
                .push(ApiCall::ok("WlanQueryInterface(current_connection)"));
        }
        Err(code) => c.api_calls.push(ApiCall::failed(
            "WlanQueryInterface(current_connection)",
            win32_error(code),
        )),
    }
    match query(&client, &guid, wlan_intf_opcode_channel_number) {
        Ok(memory) => {
            // SAFETY: this opcode returns a ULONG.
            c.channel = Some(unsafe { *(memory.0 as *const u32) });
            c.api_calls
                .push(ApiCall::ok("WlanQueryInterface(channel_number)"));
        }
        Err(code) => c.api_calls.push(ApiCall::failed(
            "WlanQueryInterface(channel_number)",
            win32_error(code),
        )),
    }
    match query(&client, &guid, wlan_intf_opcode_rssi) {
        Ok(memory) => {
            // SAFETY: this opcode returns a LONG.
            c.rssi_dbm = Some(unsafe { *(memory.0 as *const i32) });
            c.api_calls.push(ApiCall::ok("WlanQueryInterface(rssi)"));
        }
        Err(code) => c.api_calls.push(ApiCall::failed(
            "WlanQueryInterface(rssi)",
            win32_error(code),
        )),
    }

    // Band comes only from the BSS entry's center frequency: channel numbers alone are ambiguous
    // between 2.4 and 6 GHz. The WLAN API has no noise value.
    if let (Some(ssid), Some(bssid)) = (ssid_for_bss, c.bssid) {
        let mut bss: *mut WLAN_BSS_LIST = ptr::null_mut();
        // SAFETY: valid handle, GUID and SSID; out-pointer points to a local.
        let rc = unsafe {
            WlanGetNetworkBssList(
                client.0,
                &guid,
                Some(&ssid),
                dot11_BSS_type_infrastructure,
                true,
                None,
                &mut bss,
            )
        };
        let _bss_memory = WlanMemory(bss.cast());
        if rc == 0 && !bss.is_null() {
            // SAFETY: the API returned a list with `dwNumberOfItems` entries laid out inline.
            let entries = unsafe {
                std::slice::from_raw_parts(
                    (*bss).wlanBssEntries.as_ptr(),
                    (*bss).dwNumberOfItems as usize,
                )
            };
            if let Some(entry) = entries.iter().find(|e| e.dot11Bssid == bssid) {
                c.band = Band::from_frequency_mhz(entry.ulChCenterFrequency / 1000);
            }
            c.api_calls.push(ApiCall::ok("WlanGetNetworkBssList"));
        } else {
            c.api_calls
                .push(ApiCall::failed("WlanGetNetworkBssList", win32_error(rc)));
        }
    }

    Ok(Some(c))
}
