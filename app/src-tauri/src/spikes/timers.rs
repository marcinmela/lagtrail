//! SPIKE (S04, risk R5): timer drift harness running inside the Tauri app.
//!
//! Started with `--spike=timers`. Hides the main window (so macOS may put the app into App
//! Nap), runs one `tokio` interval per period on Tauri's async runtime and appends one CSV
//! row per tick (see [`timer_stats::HEADER`]):
//!
//! - lateness: `Instant::now()` when the task runs minus the instant tokio scheduled;
//! - wall clock next to it, so system sleep (the monotonic clock stops, the wall clock does
//!   not) shows up as a gap instead of as lateness;
//! - a loopback UDP round trip and a 20 ms sleep right after the tick: what a real probe
//!   would see if the process is throttled while it waits for a reply.
//!
//! `MissedTickBehavior::Skip` is set on purpose: the default (`Burst`) fires all missed
//! ticks at once after a stall, which would send a burst of probes and distort the stats.

use std::fs::{self, File};
use std::io::{LineWriter, Write};
use std::net::SocketAddr;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use tauri::{AppHandle, Manager, Runtime};
use tokio::net::UdpSocket;
use tokio::time::{Instant, MissedTickBehavior};

use super::app_nap::{self, Activity};
use super::timer_stats::{HEADER, Tick};

/// Settings of one harness run.
#[derive(Debug, Clone)]
pub struct TimerArgs {
    pub activity: Activity,
    /// Stop (and quit the app) after this much wall-clock time; `None` runs until quit.
    pub duration: Option<Duration>,
    pub intervals_ms: Vec<u64>,
    /// Output folder; defaults to `<app data dir>/spikes`.
    pub out_dir: Option<PathBuf>,
}

const PROBE_TIMEOUT: Duration = Duration::from_secs(1);
const SLEEP_PROBE: Duration = Duration::from_millis(20);

fn wall_ms() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

/// Output of a short command, for metadata only (`pmset`, `sw_vers`).
fn command_output(program: &str, args: &[&str]) -> Option<String> {
    let output = std::process::Command::new(program)
        .args(args)
        .output()
        .ok()?;
    output
        .status
        .success()
        .then(|| String::from_utf8_lossy(&output.stdout).trim().to_owned())
}

fn power_source() -> Option<String> {
    if cfg!(target_os = "macos") {
        command_output("pmset", &["-g", "batt"])
    } else {
        None
    }
}

fn os_version() -> Option<String> {
    if cfg!(target_os = "macos") {
        command_output("sw_vers", &["-productVersion"])
    } else {
        None
    }
}

fn write_meta(path: &Path, meta: &serde_json::Value) -> Result<(), String> {
    let text = serde_json::to_string_pretty(meta).map_err(|e| e.to_string())?;
    fs::write(path, text).map_err(|e| format!("{}: {e}", path.display()))
}

/// Starts the harness. Returns the path of the CSV log.
pub fn start<R: Runtime>(app: &AppHandle<R>, args: TimerArgs) -> Result<PathBuf, String> {
    let out_dir = match &args.out_dir {
        Some(dir) => dir.clone(),
        None => app
            .path()
            .app_data_dir()
            .map_err(|e| e.to_string())?
            .join("spikes"),
    };
    fs::create_dir_all(&out_dir).map_err(|e| format!("{}: {e}", out_dir.display()))?;

    let started_wall = wall_ms();
    let stem = format!(
        "timers-{}-{}-{}",
        args.activity.label(),
        started_wall / 1_000,
        std::process::id()
    );
    let csv_path = out_dir.join(format!("{stem}.csv"));
    let meta_path = out_dir.join(format!("{stem}.meta.json"));

    let activity_held = app_nap::hold(args.activity);
    let mut meta = serde_json::json!({
        "spike": "S04 timers",
        "schema": 1,
        "app_nap": args.activity.label(),
        "activity_held": activity_held,
        "os": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
        "os_version": os_version(),
        "pid": std::process::id(),
        "intervals_ms": args.intervals_ms,
        "duration_s": args.duration.map(|d| d.as_secs()),
        "started_wall_ms": started_wall,
        "power_at_start": power_source(),
        "missed_tick_behavior": "Skip",
        "probe": "loopback UDP 127.0.0.1 echo, timeout 1 s; then tokio::time::sleep(20 ms)",
    });
    write_meta(&meta_path, &meta)?;

    let mut file = File::create(&csv_path).map_err(|e| format!("{}: {e}", csv_path.display()))?;
    writeln!(file, "{HEADER}").map_err(|e| e.to_string())?;
    let log = Arc::new(Mutex::new(LineWriter::new(file)));

    // Hidden window: the app is not visible, so macOS may nap it.
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
    }

    let origin = Instant::now();
    for &period_ms in &args.intervals_ms {
        let log = Arc::clone(&log);
        tauri::async_runtime::spawn(async move {
            if let Err(e) = run_timer(period_ms, origin, log).await {
                eprintln!("timer {period_ms} ms stopped: {e}");
            }
        });
    }

    if let Some(duration) = args.duration {
        let app = app.clone();
        tauri::async_runtime::spawn(async move {
            // Wall clock, so a run of "24 h" also counts time the Mac spent asleep.
            let mut check = tokio::time::interval(Duration::from_secs(5));
            check.set_missed_tick_behavior(MissedTickBehavior::Skip);
            loop {
                check.tick().await;
                if wall_ms() - started_wall >= duration.as_millis() as i64 {
                    break;
                }
            }
            meta["ended_wall_ms"] = wall_ms().into();
            meta["power_at_end"] = power_source().into();
            let _ = write_meta(&meta_path, &meta);
            app.exit(0);
        });
    }

    Ok(csv_path)
}

async fn echo_server() -> std::io::Result<SocketAddr> {
    let socket = UdpSocket::bind("127.0.0.1:0").await?;
    let addr = socket.local_addr()?;
    tauri::async_runtime::spawn(async move {
        let mut buf = [0u8; 64];
        while let Ok((len, peer)) = socket.recv_from(&mut buf).await {
            let _ = socket.send_to(&buf[..len], peer).await;
        }
    });
    Ok(addr)
}

/// One loopback round trip; `None` on timeout or error.
async fn probe(socket: &UdpSocket, seq: u64) -> Option<i64> {
    let payload = seq.to_be_bytes();
    let sent = Instant::now();
    socket.send(&payload).await.ok()?;
    let mut buf = [0u8; 64];
    let reply = tokio::time::timeout(PROBE_TIMEOUT, async {
        loop {
            // A late reply to an earlier probe is skipped.
            let len = socket.recv(&mut buf).await.ok()?;
            if buf[..len] == payload {
                return Some(());
            }
        }
    })
    .await;
    match reply {
        Ok(Some(())) => Some(sent.elapsed().as_micros() as i64),
        _ => None,
    }
}

async fn run_timer(
    period_ms: u64,
    origin: Instant,
    log: Arc<Mutex<LineWriter<File>>>,
) -> std::io::Result<()> {
    let echo = echo_server().await?;
    let socket = UdpSocket::bind("127.0.0.1:0").await?;
    socket.connect(echo).await?;

    let mut interval = tokio::time::interval(Duration::from_millis(period_ms));
    interval.set_missed_tick_behavior(MissedTickBehavior::Skip);
    let micros = |at: Instant| at.duration_since(origin).as_micros() as i64;

    for seq in 0.. {
        let scheduled = interval.tick().await;
        let actual = Instant::now();
        let wall = wall_ms();

        let rtt_us = probe(&socket, seq).await;
        let before_sleep = Instant::now();
        tokio::time::sleep(SLEEP_PROBE).await;
        let overshoot = before_sleep.elapsed().saturating_sub(SLEEP_PROBE);

        let tick = Tick {
            timer_ms: period_ms,
            seq,
            scheduled_us: micros(scheduled),
            actual_us: micros(actual),
            wall_ms: wall,
            rtt_us,
            overshoot_us: Some(overshoot.as_micros() as i64),
        };
        let mut log = log.lock().unwrap_or_else(|e| e.into_inner());
        writeln!(log, "{}", tick.to_csv())?;
    }
    Ok(())
}
