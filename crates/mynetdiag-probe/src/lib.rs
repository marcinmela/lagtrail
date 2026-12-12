//! Network probes (DESIGN §5.2, §5.3; ADR 004 and ADR 009): ICMP echo, UDP, TCP connect and
//! DNS, each from a fixed source port if asked, with an optional TTL.
//!
//! - [`ProbeSpec`] says what to send; [`Prober::run`] sends it and returns a [`ProbeResult`]
//!   with one of the statuses `ok`, `timeout`, `error(code)`, `skipped(reason)` and
//!   `blocked(permission)`.
//! - Every probe has a hard timeout and a cancellation token, takes its packet from a global
//!   packets-per-second budget ([`PacketLimiter`]), and is tracked by a [`Watchdog`].
//! - Durations are measured on the monotonic clock; [`ProbeResult::started_at`] is the only
//!   wall-clock value.
//! - Answers after the timeout are told apart from missing ones ([`ProbeResult::late`]), and
//!   answers to earlier probes on the same flow are never taken for this probe's answer
//!   ([`ProbeResult::stale_replies`]).
//!
//! The crate has no user-visible text: statuses and codes are enums, translated by the UI and
//! the CLI.
//!
//! Traceroute sweeps, MTR and the flow test build on these probes in S07.

mod engine;
mod limiter;
mod net;
pub mod packet;
mod probes;
mod result;
mod spec;
mod sys;
mod watchdog;

pub use engine::{Prober, ProberConfig};
pub use limiter::PacketLimiter;
pub use result::{
    Attribution, DnsAnswer, ErrorCode, Feature, IcmpReport, Permission, ProbeResult, ProbeStatus,
    Reply, SkipReason, icmp_error_code,
};
pub use spec::{
    DEFAULT_ECHO_PAYLOAD, DEFAULT_TIMEOUT, DnsRecordType, MAX_ECHO_PAYLOAD, MAX_TIMEOUT, ProbeKind,
    ProbeSpec, Protocol, SpecError,
};
pub use tokio_util::sync::CancellationToken;
pub use watchdog::{Overdue, WatchGuard, Watchdog, WatchdogEvent};

#[cfg(test)]
mod tests;
