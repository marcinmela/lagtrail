//! SPIKE (S04, risks R5 and R6). Not product code: compiled only with `--features spikes`.
//! Findings and limits: `docs/adr/006-charts-and-timer-limits.md`.
//!
//! Command-line modes:
//!
//! - `--spike=timers [--app-nap=allow|prevent|prevent-latency] [--duration=30m]
//!   [--intervals=1000,10000] [--out=DIR]`: timer drift harness (`timers.rs`);
//! - `--spike=charts-bench [--out=DIR] [--timeout=20m] [--bench-params=only=a,b&repeats=1]`:
//!   ECharts benchmark window (`charts_bench.rs`); the parameters go to the page;
//! - `--spike-timer-report FILE.csv...`: prints a Markdown summary of harness logs and
//!   exits without opening a window.

pub mod app_nap;
pub mod charts_bench;
pub mod timer_stats;
pub mod timers;

use std::path::PathBuf;
use std::time::Duration;

use tauri::App;

use app_nap::Activity;
use charts_bench::BenchArgs;
use timers::TimerArgs;

/// What the command line asks for.
#[derive(Debug)]
pub enum Mode {
    /// Normal app start.
    App,
    Timers(TimerArgs),
    ChartsBench(BenchArgs),
    Report(Vec<PathBuf>),
}

/// Parses `30`, `90s`, `30m`, `24h` into a duration.
pub fn parse_duration(value: &str) -> Result<Duration, String> {
    let (number, unit) = match value.char_indices().last() {
        Some((i, c)) if c.is_ascii_alphabetic() => (&value[..i], c),
        _ => (value, 's'),
    };
    let n: u64 = number
        .parse()
        .map_err(|_| format!("invalid duration {value:?}"))?;
    let secs = match unit {
        's' => n,
        'm' => n * 60,
        'h' => n * 3_600,
        _ => return Err(format!("invalid duration unit in {value:?}")),
    };
    Ok(Duration::from_secs(secs))
}

/// Parses the process arguments (without the program name).
pub fn parse_args(args: &[String]) -> Result<Mode, String> {
    if let Some(pos) = args.iter().position(|a| a == "--spike-timer-report") {
        let files: Vec<PathBuf> = args[pos + 1..].iter().map(PathBuf::from).collect();
        if files.is_empty() {
            return Err("--spike-timer-report needs at least one CSV file".into());
        }
        return Ok(Mode::Report(files));
    }

    let mut spike = None;
    let mut activity = Activity::None;
    let mut duration = None;
    let mut intervals_ms = vec![1_000, 10_000];
    let mut out_dir = None;
    let mut timeout = Duration::from_secs(20 * 60);
    let mut params = String::new();
    for arg in args {
        let Some((key, value)) = arg.split_once('=') else {
            continue;
        };
        match key {
            "--spike" => spike = Some(value.to_owned()),
            "--app-nap" => activity = Activity::parse(value)?,
            "--duration" => duration = Some(parse_duration(value)?),
            "--timeout" => timeout = parse_duration(value)?,
            "--out" => out_dir = Some(PathBuf::from(value)),
            "--bench-params" => params = value.to_owned(),
            "--intervals" => {
                intervals_ms = value
                    .split(',')
                    .map(|v| v.trim().parse::<u64>().ok().filter(|&ms| ms > 0))
                    .collect::<Option<Vec<_>>>()
                    .ok_or_else(|| format!("invalid --intervals {value:?}"))?;
            }
            _ => {}
        }
    }
    match spike.as_deref() {
        None => Ok(Mode::App),
        Some("timers") => Ok(Mode::Timers(TimerArgs {
            activity,
            duration,
            intervals_ms,
            out_dir,
        })),
        Some("charts-bench") => Ok(Mode::ChartsBench(BenchArgs {
            out_dir,
            timeout,
            params,
        })),
        Some(other) => Err(format!("unknown --spike={other}")),
    }
}

/// Prints the Markdown summary of each log. Returns the process exit code.
pub fn report(files: &[PathBuf]) -> i32 {
    let mut code = 0;
    for file in files {
        let parsed = std::fs::read_to_string(file)
            .map_err(|e| e.to_string())
            .and_then(|text| timer_stats::parse_csv(&text));
        match parsed {
            Ok(ticks) => {
                let title = file
                    .file_name()
                    .map(|n| n.to_string_lossy().into_owned())
                    .unwrap_or_default();
                println!(
                    "{}",
                    timer_stats::render_markdown(&title, &timer_stats::summarize(&ticks))
                );
            }
            Err(e) => {
                eprintln!("{}: {e}", file.display());
                code = 1;
            }
        }
    }
    code
}

/// Starts the selected spike from the app's `setup` hook.
pub fn setup<R: tauri::Runtime>(app: &mut App<R>, mode: Mode) -> Result<(), String> {
    match mode {
        Mode::Timers(args) => {
            let path = timers::start(app.handle(), args)?;
            eprintln!("timer spike: logging to {}", path.display());
            Ok(())
        }
        Mode::ChartsBench(args) => charts_bench::open(app, args),
        Mode::App | Mode::Report(_) => Ok(()),
    }
}

/// The app's commands plus the spike commands.
pub fn handler() -> impl Fn(tauri::ipc::Invoke) -> bool + Send + Sync + 'static {
    tauri::generate_handler![
        crate::commands::i18n::i18n_catalog,
        charts_bench::spike_bench_write,
        charts_bench::spike_bench_exit,
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    fn args(list: &[&str]) -> Vec<String> {
        list.iter().map(|s| s.to_string()).collect()
    }

    #[test]
    fn durations() {
        assert_eq!(parse_duration("90").unwrap(), Duration::from_secs(90));
        assert_eq!(parse_duration("30m").unwrap(), Duration::from_secs(1_800));
        assert_eq!(parse_duration("24h").unwrap(), Duration::from_secs(86_400));
        assert!(parse_duration("1d").is_err());
        assert!(parse_duration("m").is_err());
    }

    #[test]
    fn modes() {
        assert!(matches!(parse_args(&[]).unwrap(), Mode::App));
        // macOS adds -psn_… when started from Finder; unknown arguments are ignored.
        assert!(matches!(
            parse_args(&args(&["-psn_0_123"])).unwrap(),
            Mode::App
        ));
        let Mode::Timers(t) = parse_args(&args(&[
            "--spike=timers",
            "--app-nap=prevent",
            "--duration=2h",
            "--intervals=1000,5000",
        ]))
        .unwrap() else {
            panic!("expected timers");
        };
        assert_eq!(t.activity, Activity::UserInitiated);
        assert_eq!(t.duration, Some(Duration::from_secs(7_200)));
        assert_eq!(t.intervals_ms, vec![1_000, 5_000]);
        assert!(matches!(
            parse_args(&args(&["--spike=charts-bench", "--out=/tmp/x"])).unwrap(),
            Mode::ChartsBench(_)
        ));
        assert!(matches!(
            parse_args(&args(&["--spike-timer-report", "a.csv", "b.csv"])).unwrap(),
            Mode::Report(files) if files.len() == 2
        ));
        assert!(parse_args(&args(&["--spike=nope"])).is_err());
        assert!(parse_args(&args(&["--spike=timers", "--intervals=0"])).is_err());
    }
}
