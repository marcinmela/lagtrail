//! [`ProbeRunner`]: what the S07 measurements (flow test, traceroute, loss direction) need from
//! the engine. [`Prober`] implements it; the unit tests use a simulated network instead, so the
//! sweeps and statistics are tested without sending a packet.

use std::future::Future;

use tokio_util::sync::CancellationToken;

use crate::engine::Prober;
use crate::result::ProbeResult;
use crate::spec::ProbeSpec;

/// Runs one probe. Implementations keep the guarantees of [`Prober::run`]: a hard timeout, the
/// packet budget, and `skipped(cancelled)` as soon as `cancel` fires.
pub trait ProbeRunner: Clone + Send + Sync + 'static {
    fn run(
        &self,
        spec: &ProbeSpec,
        cancel: &CancellationToken,
    ) -> impl Future<Output = ProbeResult> + Send;
}

impl ProbeRunner for Prober {
    fn run(
        &self,
        spec: &ProbeSpec,
        cancel: &CancellationToken,
    ) -> impl Future<Output = ProbeResult> + Send {
        Prober::run(self, spec, cancel)
    }
}

/// Sleeps until `deadline` unless `cancel` fires first; `false` if cancelled.
pub(crate) async fn sleep_until(
    deadline: tokio::time::Instant,
    cancel: &CancellationToken,
) -> bool {
    tokio::select! {
        biased;
        () = cancel.cancelled() => false,
        () = tokio::time::sleep_until(deadline) => true,
    }
}
