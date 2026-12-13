//! Harness for the fault lab (DESIGN §16, ADR 012).
//!
//! The lab is a set of Linux network namespaces modelling "computer – router – ISP –
//! internet", built by `lab/lab.sh`, with fault scenarios applied on top (`lab/README.md`).
//! This crate drives it from tests:
//!
//! - [`Lab::start`] builds a fresh lab and applies a [`Scenario`]; dropping the [`Lab`]
//!   removes it. Only one lab exists at a time: `start` waits until the previous one is
//!   dropped, so tests may run in parallel threads.
//! - [`Lab::probe`] runs `mynetdiag-probe` probes on the lab's computer, through the
//!   `lab-probe` binary of this crate ([`ProbeBatch`]).
//! - [`Lab::run_in_host`] runs any program on the computer as the calling user (an
//!   unprivileged app, ADR 004); [`Lab::exec`] runs one as root in any node.
//!
//! The lab needs Linux, passwordless `sudo` and the tools listed in `lab/README.md`. Tests
//! that use it are `#[ignore]`d, and the `Fault lab` workflow runs them with `--ignored`.
//! Every command the harness runs has a time limit.

use std::ffi::OsStr;
use std::fmt;
use std::io::Read;
use std::path::Path;
use std::process::{Child, Command, ExitStatus, Output, Stdio};
use std::sync::{Mutex, MutexGuard, PoisonError};
use std::thread;
use std::time::{Duration, Instant};

use mynetdiag_probe::{ProbeResult, ProbeSpec};
use serde::{Deserialize, Serialize};

pub mod addr;

/// `lab/lab.sh` in this repository.
pub const LAB_SCRIPT: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../../lab/lab.sh");

/// Set to keep the lab after a test (for `sudo lab/lab.sh status`).
pub const KEEP_ENV: &str = "MYNETDIAG_LAB_KEEP";

/// Time limit for `lab.sh` commands (building the lab takes about a second).
const CTL_TIMEOUT: Duration = Duration::from_secs(60);

/// A node of the lab.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Node {
    /// The computer the app runs on.
    Host,
    /// The home router (NAT).
    Router,
    /// The ISP's first router.
    Isp,
    /// The internet: web, echo and DNS servers.
    Inet,
}

impl Node {
    /// The node's name in `lab.sh`.
    pub fn name(self) -> &'static str {
        match self {
            Node::Host => "host",
            Node::Router => "router",
            Node::Isp => "isp",
            Node::Inet => "inet",
        }
    }
}

/// Which way a fault applies.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum Direction {
    /// Towards the internet.
    Up,
    /// Towards the computer (replies).
    Down,
    /// Both ways.
    Both,
}

impl Direction {
    fn arg(self) -> &'static str {
        match self {
            Direction::Up => "up",
            Direction::Down => "down",
            Direction::Both => "both",
        }
    }
}

/// A fault scenario (`lab.sh list`). Each maps to `lab.sh apply <name> [options]`.
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub enum Scenario {
    /// No fault.
    Baseline,
    /// Delay, jitter and random loss on the router–ISP link (`tc netem`).
    Netem {
        delay_ms: u32,
        jitter_ms: u32,
        loss_percent: u8,
        direction: Direction,
    },
    /// The ISP drops a stable subset of TCP/UDP flows, chosen by a hash of the 5-tuple.
    DeadFlows {
        percent: u8,
        seed: u32,
        direction: Direction,
    },
    /// The ISP drops all ICMP through, to and from itself.
    IcmpBlock,
    /// The ISP rate-limits the ICMP it sends itself.
    IcmpRateLimit { per_second: u32, burst: u32 },
    /// A smaller MTU on the router–ISP link; unless `allow_icmp`, "fragmentation needed" is
    /// dropped (a path MTU discovery black hole).
    MtuBlackhole { mtu: u16, allow_icmp: bool },
    /// The router answers every IPv4 DNS query from the LAN itself.
    DnsIntercept,
    /// A captive portal on the router until [`Lab::portal_login`].
    CaptivePortal,
}

impl Scenario {
    /// The arguments of `lab.sh apply`, or `None` for the baseline.
    pub fn apply_args(&self) -> Option<Vec<String>> {
        let args: Vec<String> = match *self {
            Scenario::Baseline => return None,
            Scenario::Netem {
                delay_ms,
                jitter_ms,
                loss_percent,
                direction,
            } => vec![
                "netem".into(),
                "--delay".into(),
                delay_ms.to_string(),
                "--jitter".into(),
                jitter_ms.to_string(),
                "--loss".into(),
                loss_percent.to_string(),
                "--direction".into(),
                direction.arg().into(),
            ],
            Scenario::DeadFlows {
                percent,
                seed,
                direction,
            } => vec![
                "dead-flows".into(),
                "--percent".into(),
                percent.to_string(),
                "--seed".into(),
                seed.to_string(),
                "--direction".into(),
                direction.arg().into(),
            ],
            Scenario::IcmpBlock => vec!["icmp-block".into()],
            Scenario::IcmpRateLimit { per_second, burst } => vec![
                "icmp-ratelimit".into(),
                "--rate".into(),
                per_second.to_string(),
                "--burst".into(),
                burst.to_string(),
            ],
            Scenario::MtuBlackhole { mtu, allow_icmp } => {
                let mut args = vec!["mtu-blackhole".into(), "--mtu".into(), mtu.to_string()];
                if allow_icmp {
                    args.push("--allow-icmp".into());
                }
                args
            }
            Scenario::DnsIntercept => vec!["dns-intercept".into()],
            Scenario::CaptivePortal => vec!["captive-portal".into()],
        };
        Some(args)
    }
}

/// A batch of probes for [`Lab::probe`]: rounds run one after another, the probes of a round
/// run at the same time, all under one packet budget.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ProbeBatch {
    /// The `Prober`'s budget (`ProberConfig::packets_per_second`).
    pub packets_per_second: u32,
    /// The `Prober`'s burst (`ProberConfig::burst`).
    pub burst: u32,
    pub rounds: Vec<Vec<ProbeSpec>>,
}

impl Default for ProbeBatch {
    /// The prober's default budget (100 packets per second, bursts of 10), no rounds.
    fn default() -> Self {
        Self {
            packets_per_second: 100,
            burst: 10,
            rounds: Vec::new(),
        }
    }
}

impl ProbeBatch {
    /// A batch with the default budget.
    pub fn new() -> Self {
        Self::default()
    }

    /// Sets the packet budget.
    pub fn budget(mut self, packets_per_second: u32, burst: u32) -> Self {
        self.packets_per_second = packets_per_second;
        self.burst = burst;
        self
    }

    /// Adds a round of probes that run at the same time.
    pub fn round(mut self, specs: impl IntoIterator<Item = ProbeSpec>) -> Self {
        self.rounds.push(specs.into_iter().collect());
        self
    }

    /// An upper bound for the whole batch: each round's longest probe (plus the watchdog's
    /// grace) after the time its packets wait for the budget, and 10 s for starting up.
    pub fn time_limit(&self) -> Duration {
        let pps = f64::from(self.packets_per_second.max(1));
        let rounds: Duration = self
            .rounds
            .iter()
            .map(|round| {
                let longest = round.iter().map(ProbeSpec::hard_limit).max();
                longest.unwrap_or_default()
                    + Duration::from_millis(500)
                    + Duration::from_secs_f64(round.len() as f64 / pps)
            })
            .sum();
        rounds + Duration::from_secs(10)
    }
}

/// Something went wrong driving the lab.
#[derive(Debug)]
pub struct LabError(String);

impl fmt::Display for LabError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.0)
    }
}

impl std::error::Error for LabError {}

impl LabError {
    fn new(message: impl Into<String>) -> Self {
        Self(message.into())
    }
}

static SERIAL: Mutex<()> = Mutex::new(());

/// A running lab with one scenario applied. Dropping it removes the lab (unless
/// `MYNETDIAG_LAB_KEEP` is set).
pub struct Lab {
    _serial: MutexGuard<'static, ()>,
}

impl Lab {
    /// Builds a fresh lab (removing any previous one) and applies `scenario`.
    pub fn start(scenario: &Scenario) -> Result<Self, LabError> {
        let serial = SERIAL.lock().unwrap_or_else(PoisonError::into_inner);
        let lab = Lab { _serial: serial };
        lab.ctl(["up"])?;
        if let Some(args) = scenario.apply_args() {
            lab.ctl(std::iter::once("apply".to_string()).chain(args))?;
        }
        Ok(lab)
    }

    /// Runs `sudo -n lab/lab.sh <args>` and returns its standard output.
    pub fn ctl<I, S>(&self, args: I) -> Result<String, LabError>
    where
        I: IntoIterator<Item = S>,
        S: AsRef<OsStr>,
    {
        let mut cmd = Command::new("sudo");
        cmd.arg("-n").arg(LAB_SCRIPT).args(args);
        let output = run(&mut cmd, CTL_TIMEOUT)?;
        checked(&cmd, output).map(|out| String::from_utf8_lossy(&out.stdout).into_owned())
    }

    /// Runs `program` on the lab's computer as the calling user, with a time limit. A
    /// non-zero exit status is not an error: the output is returned as it is.
    pub fn run_in_host<I, S>(
        &self,
        program: impl AsRef<OsStr>,
        args: I,
        timeout: Duration,
    ) -> Result<Output, LabError>
    where
        I: IntoIterator<Item = S>,
        S: AsRef<OsStr>,
    {
        let mut cmd = Command::new("sudo");
        cmd.arg("-n")
            .arg(LAB_SCRIPT)
            .arg("run-host")
            .arg("--")
            .arg(program)
            .args(args);
        run(&mut cmd, timeout)
    }

    /// Runs `program` as root in `node`, with a time limit. A non-zero exit status is not an
    /// error.
    pub fn exec<I, S>(
        &self,
        node: Node,
        program: impl AsRef<OsStr>,
        args: I,
        timeout: Duration,
    ) -> Result<Output, LabError>
    where
        I: IntoIterator<Item = S>,
        S: AsRef<OsStr>,
    {
        let mut cmd = Command::new("sudo");
        cmd.arg("-n")
            .arg(LAB_SCRIPT)
            .arg("exec")
            .arg(node.name())
            .arg(program)
            .args(args);
        run(&mut cmd, timeout)
    }

    /// The packets counted by a scenario's named nftables counter in `node`.
    pub fn counter(&self, node: Node, name: &str) -> Result<u64, LabError> {
        let out = self.ctl(["counter", node.name(), name])?;
        out.trim()
            .parse()
            .map_err(|_| LabError::new(format!("counter {name}: unexpected output {out:?}")))
    }

    /// Lets the computer through the captive portal ([`Scenario::CaptivePortal`]).
    pub fn portal_login(&self) -> Result<(), LabError> {
        self.ctl(["portal-login"]).map(drop)
    }

    /// Runs `batch` on the computer with the `lab-probe` binary at `probe_bin` (in this
    /// crate's tests: `env!("CARGO_BIN_EXE_lab-probe")`) and returns the results, one
    /// vector per round, in the order of the specs.
    pub fn probe(
        &self,
        probe_bin: impl AsRef<Path>,
        batch: &ProbeBatch,
    ) -> Result<Vec<Vec<ProbeResult>>, LabError> {
        let json = serde_json::to_string(batch).map_err(|e| LabError::new(e.to_string()))?;
        let output = self.run_in_host(probe_bin.as_ref(), [json], batch.time_limit())?;
        if !output.status.success() {
            return Err(LabError::new(format!(
                "lab-probe failed ({}): {}",
                output.status,
                String::from_utf8_lossy(&output.stderr)
            )));
        }
        let results: Vec<Vec<ProbeResult>> = serde_json::from_slice(&output.stdout)
            .map_err(|e| LabError::new(format!("lab-probe output: {e}")))?;
        let shape_ok = results.len() == batch.rounds.len()
            && results
                .iter()
                .zip(&batch.rounds)
                .all(|(got, sent)| got.len() == sent.len());
        if !shape_ok {
            return Err(LabError::new(
                "lab-probe returned a different number of results",
            ));
        }
        Ok(results)
    }
}

impl Drop for Lab {
    fn drop(&mut self) {
        if std::env::var_os(KEEP_ENV).is_none()
            && let Err(e) = self.ctl(["down"])
        {
            eprintln!("could not remove the lab: {e}");
        }
    }
}

fn describe(cmd: &Command) -> String {
    let mut text = cmd.get_program().to_string_lossy().into_owned();
    for arg in cmd.get_args() {
        let arg = arg.to_string_lossy();
        text.push(' ');
        text.extend(arg.chars().take(80));
        if arg.chars().nth(80).is_some() {
            text.push('…');
        }
    }
    text
}

fn checked(cmd: &Command, output: Output) -> Result<Output, LabError> {
    if output.status.success() {
        Ok(output)
    } else {
        Err(LabError::new(format!(
            "`{}` failed ({}): {}{}",
            describe(cmd),
            output.status,
            String::from_utf8_lossy(&output.stdout),
            String::from_utf8_lossy(&output.stderr)
        )))
    }
}

/// Runs `cmd` with a time limit and collects its output. On timeout the command gets SIGTERM
/// (which `sudo` passes on), then SIGKILL.
fn run(cmd: &mut Command, timeout: Duration) -> Result<Output, LabError> {
    cmd.stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    let mut child = cmd
        .spawn()
        .map_err(|e| LabError::new(format!("cannot start `{}`: {e}", describe(cmd))))?;
    let stdout = reader(child.stdout.take());
    let stderr = reader(child.stderr.take());
    let status = match wait(&mut child, timeout)? {
        Some(status) => status,
        None => {
            terminate(&mut child);
            return Err(LabError::new(format!(
                "`{}` did not finish within {timeout:?}",
                describe(cmd)
            )));
        }
    };
    Ok(Output {
        status,
        stdout: stdout.join().unwrap_or_default(),
        stderr: stderr.join().unwrap_or_default(),
    })
}

fn reader(pipe: Option<impl Read + Send + 'static>) -> thread::JoinHandle<Vec<u8>> {
    thread::spawn(move || {
        let mut buf = Vec::new();
        if let Some(mut pipe) = pipe {
            let _ = pipe.read_to_end(&mut buf);
        }
        buf
    })
}

fn wait(child: &mut Child, timeout: Duration) -> Result<Option<ExitStatus>, LabError> {
    let deadline = Instant::now() + timeout;
    loop {
        if let Some(status) = child.try_wait().map_err(|e| LabError::new(e.to_string()))? {
            return Ok(Some(status));
        }
        if Instant::now() >= deadline {
            return Ok(None);
        }
        thread::sleep(Duration::from_millis(10));
    }
}

fn terminate(child: &mut Child) {
    let _ = Command::new("kill")
        .arg("-TERM")
        .arg(child.id().to_string())
        .status();
    if !matches!(wait(child, Duration::from_secs(3)), Ok(Some(_))) {
        let _ = child.kill();
        let _ = child.wait();
    }
}

#[cfg(test)]
mod tests;
