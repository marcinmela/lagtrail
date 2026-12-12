//! Platform adapters for macOS / Windows / Linux (DESIGN §6). Implemented from S06.
//!
//! Crate created in S01 as an empty skeleton (docs/PLAN.md, section 3).
//!
//! The [`wifi`] and [`permissions`] modules come from the S03 spike (ADR 005): read paths for
//! the Wi-Fi connection and checks for the OS permissions that hide data or block LAN traffic.
//! They are not wired into the UI yet; `examples/wifi_spike.rs` and the `wifi-spike` feature of
//! the app run them.

pub mod permissions;
pub mod report;
pub mod wifi;
