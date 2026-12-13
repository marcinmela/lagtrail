//! Continuous monitoring (DESIGN §10; S15, ADR 019).
//!
//! - [`config`]: the monitor types and their limits (intervals, packets per run, the monitors'
//!   20 packets/s budget).
//! - [`schedule`]: when each monitor runs: staggered grids, skip-not-burst, the packet bucket.
//! - [`scheduler`]: the loop on the engine thread: runs, pauses (sleep, network change,
//!   metered, offline, user), gaps, and what it writes.
//! - [`exec`]: the real executor on the app's prober.
//! - [`identity`]: the network key that gives samples their `network_id`.
//!
//! The loop is generic over its clock/network ([`scheduler::Environment`]), executor and sink, so
//! tests run it on `tokio`'s paused clock with a simulated wall clock: a day in a few seconds,
//! sleeps included.

pub mod config;
pub mod exec;
pub mod identity;
pub mod schedule;
pub mod scheduler;

#[cfg(test)]
mod tests;

pub use config::{BUDGET_PACKETS_PER_SECOND, ConfigError, MonitorConfig, Target};
pub use schedule::{Budget, Monitor, Schedule};
pub use scheduler::{
    Control, Counters, Environment, Executor, Measurement, NetworkContext, Record, SchedulerStatus,
    SharedStatus, Sink,
};
