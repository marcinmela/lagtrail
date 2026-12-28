//! One speed test (DESIGN §7 F2–F4; ADR 027): find the server, measure latency idle, then
//! download and upload with latency probes running alongside.
//!
//! - Transfers run through [`Transfers`]; the app's [`ThreadTransfers`] puts each on a thread of
//!   its own with its own runtime, so the engine thread that times the latency probes is never
//!   busy moving data (a busy thread would add its own delay to every round trip).
//! - Latency probes go through the app's one prober ([`ProbeRunner`]): ICMP echo to the latency
//!   target, or TCP connects to its port 443 when ICMP gets no answer while idle. One every
//!   [`Plan::probe_every`]; each has its own timeout, so a full queue shows as late answers and,
//!   past the timeout, as loss.
//! - Beside them, TTL-limited echoes time the router and the next hop ([`PathLatency`],
//!   ADR 031), so the report can say on which side of the router the delay arises. At most one
//!   per hop every [`HOP_EVERY`]: routers limit how many of these they answer.
//! - The policy ([`super::policy::check`]) is the caller's: this function sends whatever it is
//!   asked to.

use std::future::Future;
use std::net::IpAddr;
use std::pin::pin;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use lagtrail_probe::speed::http::HttpServer;
use lagtrail_probe::speed::ndt7::{self, LocateError, Ndt7Server};
use lagtrail_probe::speed::{
    Direction, Progress, StopReason, TransferResult, TransferSpec, http as http_speed,
};
use lagtrail_probe::trace::MIN_HOP_INTERVAL;
use lagtrail_probe::{
    CancellationToken, ErrorCode, ProbeResult, ProbeRunner, ProbeSpec, ProbeStatus, Prober,
};
use serde::{Deserialize, Serialize};
use tokio::sync::mpsc;
use tokio::time::Instant;

use super::grade::{self, Grade, LatencyStats};
use super::policy::ServerChoice;

/// What to run.
#[derive(Debug, Clone, PartialEq)]
pub struct Plan {
    pub server: ServerChoice,
    pub directions: Vec<Direction>,
    /// Per direction.
    pub duration: Duration,
    /// Download and upload together.
    pub max_bytes: u64,
    pub latency_target: IpAddr,
    /// The router, to recognise its answers. `None`: the hops are not measured.
    pub router: Option<IpAddr>,
    pub probe_every: Duration,
    pub idle_probes: u32,
    pub probe_timeout: Duration,
    /// Sent to M-Lab as `client_version`.
    pub client_version: String,
}

/// Defaults of a test.
pub const DURATION: Duration = Duration::from_secs(10);
pub const PROBE_EVERY: Duration = Duration::from_millis(100);
pub const IDLE_PROBES: u32 = 20;
/// Long enough for a badly bloated queue (seconds), short enough to count real loss.
pub const PROBE_TIMEOUT: Duration = Duration::from_secs(3);
/// Between two probes of one hop.
pub const HOP_EVERY: Duration = MIN_HOP_INTERVAL;
/// How long a phase waits for hop probes still in flight once its other probes are done. Routers
/// leave many unanswered, so waiting out every timeout would only make the test longer.
pub const HOP_GRACE: Duration = Duration::from_secs(1);
/// The port for TCP latency probes when ICMP gets no answer.
pub const TCP_PROBE_PORT: u16 = 443;

impl Plan {
    pub fn new(server: ServerChoice, max_bytes: u64, latency_target: IpAddr) -> Plan {
        Plan {
            server,
            directions: vec![Direction::Download, Direction::Upload],
            duration: DURATION,
            max_bytes,
            latency_target,
            router: None,
            probe_every: PROBE_EVERY,
            idle_probes: IDLE_PROBES,
            probe_timeout: PROBE_TIMEOUT,
            client_version: env!("CARGO_PKG_VERSION").into(),
        }
    }
}

/// A server ready for transfers.
#[derive(Debug, Clone, PartialEq)]
pub enum Resolved {
    Ndt7(Ndt7Server),
    Http(HttpServer),
}

pub type ProgressFn = Box<dyn FnMut(Progress) + Send>;

/// Moves the data. The futures are `'static`: implementations may run them elsewhere.
pub trait Transfers: Clone + 'static {
    fn locate(
        &self,
        version: String,
        cancel: CancellationToken,
    ) -> impl Future<Output = Result<Vec<Ndt7Server>, LocateError>> + 'static;

    fn transfer(
        &self,
        server: Resolved,
        direction: Direction,
        spec: TransferSpec,
        cancel: CancellationToken,
        progress: ProgressFn,
    ) -> impl Future<Output = TransferResult> + 'static;
}

/// Runs transfers on threads of their own, with the prober's packet budget for the handshakes.
#[derive(Clone)]
pub struct ThreadTransfers {
    pub prober: Prober,
}

/// Runs `work` on a blocking thread with a runtime of its own.
async fn on_thread<T, F>(work: F) -> Option<T>
where
    T: Send + 'static,
    F: FnOnce(&tokio::runtime::Runtime) -> T + Send + 'static,
{
    tokio::task::spawn_blocking(move || {
        let runtime = tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .ok()?;
        let out = work(&runtime);
        // A stuck `getaddrinfo` is a blocking task of this runtime: leave it behind.
        runtime.shutdown_background();
        Some(out)
    })
    .await
    .ok()
    .flatten()
}

impl Transfers for ThreadTransfers {
    fn locate(
        &self,
        version: String,
        cancel: CancellationToken,
    ) -> impl Future<Output = Result<Vec<Ndt7Server>, LocateError>> + 'static {
        let prober = self.prober.clone();
        async move {
            on_thread(move |rt| {
                rt.block_on(ndt7::locate(
                    prober.limiter(),
                    ndt7::LOCATE_URL,
                    &version,
                    &cancel,
                ))
            })
            .await
            .unwrap_or(Err(LocateError::Format))
        }
    }

    fn transfer(
        &self,
        server: Resolved,
        direction: Direction,
        spec: TransferSpec,
        cancel: CancellationToken,
        mut progress: ProgressFn,
    ) -> impl Future<Output = TransferResult> + 'static {
        let prober = self.prober.clone();
        async move {
            let done = on_thread(move |rt| {
                let limiter = prober.limiter();
                let p = &mut *progress;
                rt.block_on(async {
                    match (&server, direction) {
                        (Resolved::Ndt7(s), Direction::Download) => {
                            ndt7::download(limiter, s, spec, &cancel, p).await
                        }
                        (Resolved::Ndt7(s), Direction::Upload) => {
                            ndt7::upload(limiter, s, spec, &cancel, p).await
                        }
                        (Resolved::Http(s), Direction::Download) => {
                            http_speed::download(limiter, s, spec, &cancel, p).await
                        }
                        (Resolved::Http(s), Direction::Upload) => {
                            http_speed::upload(limiter, s, spec, &cancel, p).await
                        }
                    }
                })
            })
            .await;
            done.unwrap_or_else(|| failed_transfer(direction))
        }
    }
}

fn failed_transfer(direction: Direction) -> TransferResult {
    TransferResult {
        direction,
        stop: StopReason::Failed,
        error: None,
        streams: 0,
        connect: None,
        elapsed: Duration::ZERO,
        bytes: 0,
        client_bps: None,
        server_bps: None,
        server_tcp: None,
        timeline: Vec::new(),
    }
}

/// The parts of a test.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Phase {
    Locate,
    Idle,
    Download,
    Upload,
}

impl From<Direction> for Phase {
    fn from(d: Direction) -> Phase {
        match d {
            Direction::Download => Phase::Download,
            Direction::Upload => Phase::Upload,
        }
    }
}

/// What a running test announces.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(
    tag = "type",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum SpeedEvent {
    Phase { phase: Phase },
    Progress { progress: Progress },
    Latency { sample: LatencySample },
}

/// One latency probe.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LatencySample {
    pub phase: Phase,
    /// Since the phase began.
    pub at_ms: u32,
    /// `None`: lost.
    pub rtt_ms: Option<f64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum LatencyProtocol {
    Icmp,
    Tcp,
}

/// Which server ran the test. The machine name of an M-Lab server encodes its site; it stays in
/// the local database and is not part of monitor samples or exports.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerReport {
    /// `mlab`, `ndt7` or `http`.
    pub kind: String,
    pub machine: Option<String>,
}

/// One direction.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PhaseReport {
    pub transfer: TransferResult,
    /// The rate reported (bits per second).
    pub bps: Option<f64>,
    pub latency: LatencyStats,
    pub increase_ms: Option<f64>,
    pub grade: Option<Grade>,
}

/// Latency to one hop in one direction of the test.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HopPhase {
    pub latency: LatencyStats,
    pub increase_ms: Option<f64>,
}

/// Latency to one hop. Its `lost` counts are **not** loss: routers limit how many of these
/// probes they answer (DESIGN §8.4).
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HopLatency {
    pub idle: LatencyStats,
    pub download: Option<HopPhase>,
    pub upload: Option<HopPhase>,
}

impl HopLatency {
    pub fn phase(&self, d: Direction) -> Option<&HopPhase> {
        match d {
            Direction::Download => self.download.as_ref(),
            Direction::Upload => self.upload.as_ref(),
        }
    }
}

/// Latency to the first two hops of the path (ADR 031). The router's comes from the probes the
/// router itself answered; through a VPN, where the first hop is the VPN's, there is none.
/// The next hop is usually the provider's first; behind a second router it is that router.
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PathLatency {
    pub router: HopLatency,
    pub next_hop: HopLatency,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum Outcome {
    Completed,
    /// Stopped by the user; what was measured stands.
    Cancelled,
    Failed,
}

/// Why a test failed as a whole.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(
    tag = "kind",
    rename_all = "camelCase",
    rename_all_fields = "camelCase"
)]
pub enum Failure {
    /// No server was found.
    Locate { error: LocateError },
    /// No transfer moved any data.
    NoTransfer,
}

/// A whole test.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpeedReport {
    /// Unix milliseconds.
    pub started_at: i64,
    pub duration_ms: u64,
    pub server: ServerReport,
    pub latency_target: String,
    pub latency_protocol: LatencyProtocol,
    pub idle: LatencyStats,
    pub download: Option<PhaseReport>,
    pub upload: Option<PhaseReport>,
    /// The worse direction's.
    pub increase_ms: Option<f64>,
    pub grade: Option<Grade>,
    /// Round trips per minute of the latency probes under load. **Not** the IETF RPM that
    /// macOS's `networkQuality` reports (that one counts TCP, TLS and HTTP round trips and came
    /// out more than ten times lower on the same line): kept for the record, not shown (ADR 027 §6).
    pub rpm: Option<u32>,
    /// Data used, both directions.
    pub bytes: u64,
    pub outcome: Outcome,
    pub failure: Option<Failure>,
    pub samples: Vec<LatencySample>,
    /// `None`: not measured (no known router, no answer from it), or a test stored before
    /// ADR 031.
    #[serde(default)]
    pub path: Option<PathLatency>,
}

impl SpeedReport {
    /// The direction the test's grade and increase come from: the worse one.
    pub fn worst_direction(&self) -> Option<Direction> {
        [Direction::Download, Direction::Upload]
            .into_iter()
            .filter_map(|d| {
                let p = self.phase(d)?;
                Some((d, p.increase_ms?, p.grade?))
            })
            .max_by(|a, b| a.2.cmp(&b.2).then(a.1.total_cmp(&b.1)))
            .map(|(d, _, _)| d)
    }

    pub fn phase(&self, d: Direction) -> Option<&PhaseReport> {
        match d {
            Direction::Download => self.download.as_ref(),
            Direction::Upload => self.upload.as_ref(),
        }
    }

    /// Mbit/s of a direction.
    pub fn mbps(&self, d: Direction) -> Option<f64> {
        self.phase(d)?.bps.map(|b| b / 1e6)
    }
}

fn wall_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_millis() as i64)
}

fn ms(d: Duration) -> f64 {
    (d.as_secs_f64() * 10_000.0).round() / 10.0
}

/// Runs a test. `events` sees phases, progress and every latency sample as they happen.
pub async fn run<R: ProbeRunner, T: Transfers>(
    runner: &R,
    transfers: &T,
    plan: &Plan,
    cancel: &CancellationToken,
    events: &mut dyn FnMut(SpeedEvent),
) -> SpeedReport {
    let started_at = wall_ms();
    let begun = Instant::now();
    let mut report = SpeedReport {
        started_at,
        duration_ms: 0,
        server: ServerReport {
            kind: match &plan.server {
                ServerChoice::Mlab => "mlab",
                ServerChoice::Cloudflare => "cloudflare",
                ServerChoice::Ndt7 { .. } => "ndt7",
                ServerChoice::Http { .. } => "http",
            }
            .into(),
            machine: None,
        },
        latency_target: plan.latency_target.to_string(),
        latency_protocol: LatencyProtocol::Icmp,
        idle: LatencyStats::default(),
        download: None,
        upload: None,
        increase_ms: None,
        grade: None,
        rpm: None,
        bytes: 0,
        outcome: Outcome::Completed,
        failure: None,
        samples: Vec::new(),
        path: None,
    };
    let finish = |mut report: SpeedReport| {
        report.duration_ms = begun.elapsed().as_millis() as u64;
        report
    };

    // The server.
    let server = match &plan.server {
        ServerChoice::Mlab => {
            events(SpeedEvent::Phase {
                phase: Phase::Locate,
            });
            match transfers
                .locate(plan.client_version.clone(), cancel.clone())
                .await
            {
                Ok(list) if !list.is_empty() => Resolved::Ndt7(list[0].clone()),
                Ok(_) => {
                    report.outcome = Outcome::Failed;
                    report.failure = Some(Failure::Locate {
                        error: LocateError::Format,
                    });
                    return finish(report);
                }
                Err(error) => {
                    report.outcome = if cancel.is_cancelled() {
                        Outcome::Cancelled
                    } else {
                        Outcome::Failed
                    };
                    report.failure = Some(Failure::Locate { error });
                    return finish(report);
                }
            }
        }
        ServerChoice::Cloudflare => Resolved::Http(HttpServer {
            download_url: super::policy::CLOUDFLARE_DOWNLOAD_URL.into(),
            upload_url: Some(super::policy::CLOUDFLARE_UPLOAD_URL.into()),
            streams: lagtrail_probe::speed::http::DEFAULT_STREAMS,
        }),
        ServerChoice::Ndt7 { url } => match Ndt7Server::custom(url) {
            Some(s) => Resolved::Ndt7(s),
            None => {
                report.outcome = Outcome::Failed;
                report.failure = Some(Failure::NoTransfer);
                return finish(report);
            }
        },
        ServerChoice::Http {
            download_url,
            upload_url,
            streams,
        } => Resolved::Http(HttpServer {
            download_url: download_url.clone(),
            upload_url: upload_url.clone(),
            streams: *streams,
        }),
    };
    report.server.machine = match &server {
        Resolved::Ndt7(s) => Some(s.machine.clone()),
        Resolved::Http(s) => {
            lagtrail_probe::http_timing::parse_url(&s.download_url).map(|t| t.host)
        }
    };

    // Idle latency: ICMP, or TCP when ICMP gets too few answers.
    events(SpeedEvent::Phase { phase: Phase::Idle });
    let idle_time = plan.probe_every * plan.idle_probes;
    let mut probe = ProbeSpec::icmp_echo(plan.latency_target).with_timeout(plan.probe_timeout);
    let (_, mut idle, mut idle_hops) = probes_while(
        runner,
        &probe,
        plan,
        Phase::Idle,
        tokio::time::sleep(idle_time),
        cancel,
        events,
    )
    .await;
    if answered(&idle) < grade::MIN_ANSWERED && !cancel.is_cancelled() {
        probe = ProbeSpec::tcp_connect(plan.latency_target, TCP_PROBE_PORT)
            .with_timeout(plan.probe_timeout);
        report.latency_protocol = LatencyProtocol::Tcp;
        let again = probes_while(
            runner,
            &probe,
            plan,
            Phase::Idle,
            tokio::time::sleep(idle_time),
            cancel,
            events,
        )
        .await;
        idle = again.1;
        for (all, more) in idle_hops.iter_mut().zip(again.2) {
            all.extend(more);
        }
    }
    report.idle = LatencyStats::from_samples(&rtts(&idle));
    report.samples.extend(idle);
    let mut hops = idle_hops.map(|rtts| HopLatency {
        idle: LatencyStats::from_samples(&rtts),
        ..HopLatency::default()
    });

    // Transfers.
    let mut loaded_all: Vec<Option<f64>> = Vec::new();
    for (i, &direction) in plan.directions.iter().enumerate() {
        if cancel.is_cancelled() {
            break;
        }
        // Each direction may use its share of what is left, so a fast download cannot take the
        // whole limit and leave nothing for the upload.
        let directions_left = (plan.directions.len() - i) as u64;
        let left = plan.max_bytes.saturating_sub(report.bytes) / directions_left;
        if left == 0 {
            break;
        }
        events(SpeedEvent::Phase {
            phase: direction.into(),
        });
        let (tx, mut rx) = mpsc::unbounded_channel::<Progress>();
        let progress: ProgressFn = Box::new(move |p| {
            let _ = tx.send(p);
        });
        let transfer = transfers.transfer(
            server.clone(),
            direction,
            TransferSpec::new(plan.duration, left),
            cancel.clone(),
            progress,
        );
        let (result, samples, loaded_hops) = probes_while_relaying(
            runner,
            &probe,
            plan,
            direction.into(),
            transfer,
            cancel,
            events,
            &mut |relay: &mut dyn FnMut(SpeedEvent)| {
                while let Ok(p) = rx.try_recv() {
                    relay(SpeedEvent::Progress { progress: p });
                }
            },
        )
        .await;
        report.bytes += result.bytes;
        for (hop, rtts) in hops.iter_mut().zip(loaded_hops) {
            let latency = LatencyStats::from_samples(&rtts);
            let phase = Some(HopPhase {
                latency,
                increase_ms: grade::hop_increase(&hop.idle, &latency),
            });
            match direction {
                Direction::Download => hop.download = phase,
                Direction::Upload => hop.upload = phase,
            }
        }
        let loaded = rtts(&samples);
        loaded_all.extend(loaded.iter().copied());
        let latency = LatencyStats::from_samples(&loaded);
        let increase = grade::increase(&report.idle, &latency);
        let phase = PhaseReport {
            bps: result.rate_bps(),
            grade: increase.map(|i| grade::grade(i, latency.loss())),
            transfer: result,
            latency,
            increase_ms: increase,
        };
        report.samples.extend(samples);
        match direction {
            Direction::Download => report.download = Some(phase),
            Direction::Upload => report.upload = Some(phase),
        }
    }

    // The verdict: the worse direction.
    let worst = report.worst_direction().and_then(|d| report.phase(d));
    (report.increase_ms, report.grade) = worst.map_or((None, None), |p| (p.increase_ms, p.grade));
    // Without an answer from the router itself, the hops say nothing about its two sides.
    let [router, next_hop] = hops;
    let answers = |s: &LatencyStats| s.sent - s.lost;
    if answers(&router.idle) > 0 {
        report.path = Some(PathLatency { router, next_hop });
    }
    let loaded = LatencyStats::from_samples(&loaded_all);
    if loaded.sent - loaded.lost >= grade::MIN_ANSWERED {
        report.rpm = loaded.p50_ms.and_then(grade::rpm);
    }
    let moved = [&report.download, &report.upload]
        .into_iter()
        .flatten()
        .any(|p| p.transfer.bytes > 0);
    report.outcome = if cancel.is_cancelled() {
        Outcome::Cancelled
    } else if !moved {
        report.failure = Some(Failure::NoTransfer);
        Outcome::Failed
    } else {
        Outcome::Completed
    };
    finish(report)
}

fn rtts(samples: &[LatencySample]) -> Vec<Option<f64>> {
    samples.iter().map(|s| s.rtt_ms).collect()
}

fn answered(samples: &[LatencySample]) -> u32 {
    samples.iter().filter(|s| s.rtt_ms.is_some()).count() as u32
}

/// Round trips to the router and to the next hop, in the order they came back; `None` is an
/// unanswered probe.
type HopRtts = [Vec<Option<f64>>; 2];

/// What the probe of hop `index` (0: the router) says: a round trip, no answer, or `None` when it
/// does not count. The first hop counts only when the router itself answered.
fn hop_rtt(index: usize, result: &ProbeResult, router: IpAddr) -> Option<Option<f64>> {
    match result.status {
        ProbeStatus::Timeout => Some(None),
        ProbeStatus::Error(ErrorCode::TimeExceeded) => {
            let from = result.icmp.as_ref().and_then(|i| i.from);
            if index == 0 && from != Some(router) {
                return None;
            }
            Some(Some(ms(result.rtt?)))
        }
        _ => None,
    }
}

/// Probes every [`Plan::probe_every`] until `until` finishes, then waits for the probes in
/// flight. Probes that could not be sent (blocked, skipped) are not samples.
async fn probes_while<R: ProbeRunner, F: Future>(
    runner: &R,
    spec: &ProbeSpec,
    plan: &Plan,
    phase: Phase,
    until: F,
    cancel: &CancellationToken,
    events: &mut dyn FnMut(SpeedEvent),
) -> (F::Output, Vec<LatencySample>, HopRtts) {
    let mut relay = |e: SpeedEvent| events(e);
    probes_while_relaying(
        runner,
        spec,
        plan,
        phase,
        until,
        cancel,
        &mut relay,
        &mut |_| {},
    )
    .await
}

/// Called at every probe tick and at the end, with the event sink (to relay progress).
type OnTick<'a> = dyn FnMut(&mut dyn FnMut(SpeedEvent)) + 'a;

#[allow(clippy::too_many_arguments)]
async fn probes_while_relaying<R: ProbeRunner, F: Future>(
    runner: &R,
    spec: &ProbeSpec,
    plan: &Plan,
    phase: Phase,
    until: F,
    cancel: &CancellationToken,
    events: &mut dyn FnMut(SpeedEvent),
    on_tick: &mut OnTick<'_>,
) -> (F::Output, Vec<LatencySample>, HopRtts) {
    let begun = Instant::now();
    let mut inflight = tokio::task::JoinSet::new();
    // The hops, unless the target is the router itself.
    let router = plan.router.filter(|r| *r != plan.latency_target);
    let hop_probe = ProbeSpec::icmp_echo(plan.latency_target).with_timeout(plan.probe_timeout);
    let hop_cancel = cancel.child_token();
    let mut hops_inflight = tokio::task::JoinSet::new();
    let mut hops = HopRtts::default();
    let mut hop_ticker = tokio::time::interval(HOP_EVERY);
    hop_ticker.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
    let take_hop = |r: Result<(usize, ProbeResult), tokio::task::JoinError>, hops: &mut HopRtts| {
        if let (Ok((index, result)), Some(router)) = (r, router)
            && let Some(rtt) = hop_rtt(index, &result, router)
        {
            hops[index].push(rtt);
        }
    };
    let mut samples = Vec::new();
    let mut ticker = tokio::time::interval(plan.probe_every);
    ticker.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
    let mut until = pin!(until);
    let take = |r: Result<(u32, ProbeResult), tokio::task::JoinError>,
                samples: &mut Vec<LatencySample>,
                events: &mut dyn FnMut(SpeedEvent)| {
        let Ok((at_ms, result)) = r else { return };
        let rtt_ms = match result.status {
            ProbeStatus::Ok => result.rtt.map(ms),
            ProbeStatus::Timeout => None,
            // The network answered with an error, or nothing was sent: not latency.
            _ => return,
        };
        if result.status == ProbeStatus::Ok && rtt_ms.is_none() {
            return;
        }
        let sample = LatencySample {
            phase,
            at_ms,
            rtt_ms,
        };
        samples.push(sample);
        events(SpeedEvent::Latency { sample });
    };
    let output = loop {
        tokio::select! {
            biased;
            out = &mut until => break out,
            _ = ticker.tick(), if !cancel.is_cancelled() => {
                let (runner, spec, cancel) = (runner.clone(), spec.clone(), cancel.clone());
                let at_ms = begun.elapsed().as_millis() as u32;
                inflight.spawn(async move { (at_ms, runner.run(&spec, &cancel).await) });
                on_tick(events);
            }
            _ = hop_ticker.tick(), if router.is_some() && !cancel.is_cancelled() => {
                for index in 0..hops.len() {
                    let (runner, cancel) = (runner.clone(), hop_cancel.clone());
                    let spec = hop_probe.clone().with_ttl(index as u8 + 1);
                    hops_inflight.spawn(async move { (index, runner.run(&spec, &cancel).await) });
                }
            }
            Some(r) = inflight.join_next() => take(r, &mut samples, events),
            Some(r) = hops_inflight.join_next() => take_hop(r, &mut hops),
        }
    };
    on_tick(events);
    // Probes still in flight have their own timeouts.
    while let Some(r) = inflight.join_next().await {
        take(r, &mut samples, events);
    }
    // The hop probes get a short grace; the ones stopped after it are not samples.
    let stop = tokio::time::sleep(HOP_GRACE);
    let mut stop = pin!(stop);
    loop {
        tokio::select! {
            r = hops_inflight.join_next() => match r {
                Some(r) => take_hop(r, &mut hops),
                None => break,
            },
            () = &mut stop, if !hop_cancel.is_cancelled() => hop_cancel.cancel(),
        }
    }
    samples.sort_by_key(|s| s.at_ms);
    (output, samples, hops)
}
