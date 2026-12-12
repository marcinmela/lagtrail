//! SPIKE (S04, risk R5): analysis of the timer harness log. Pure functions, unit-tested.
//!
//! Input is the CSV written by `timers.rs` (one row per tick, see [`HEADER`]). Output is a
//! Markdown summary per timer: lateness against the schedule, missed ticks, loopback probe
//! RTT, short-sleep overshoot and gaps where the wall clock ran ahead of the monotonic clock
//! (system sleep or a clock change).

use std::collections::BTreeMap;
use std::fmt::Write as _;

/// CSV header of the tick log.
pub const HEADER: &str = "timer_ms,seq,scheduled_us,actual_us,wall_ms,rtt_us,overshoot_us";

/// A wall-clock step this much larger than the monotonic step counts as a gap.
pub const GAP_THRESHOLD_MS: i64 = 2_000;

/// One tick of one timer.
#[derive(Debug, Clone, PartialEq)]
pub struct Tick {
    /// Nominal period of the timer.
    pub timer_ms: u64,
    /// Tick number of this timer, from 0.
    pub seq: u64,
    /// When tokio scheduled the tick, monotonic, µs since the harness started.
    pub scheduled_us: i64,
    /// When the task actually ran, monotonic, µs since the harness started.
    pub actual_us: i64,
    /// Wall clock (Unix epoch, ms) when the task ran.
    pub wall_ms: i64,
    /// Loopback UDP round trip measured right after the tick; `None` on timeout.
    pub rtt_us: Option<i64>,
    /// How much a 20 ms `tokio::time::sleep` overshot.
    pub overshoot_us: Option<i64>,
}

impl Tick {
    /// The CSV line for this tick, without a newline.
    pub fn to_csv(&self) -> String {
        let opt = |v: Option<i64>| v.map(|v| v.to_string()).unwrap_or_default();
        format!(
            "{},{},{},{},{},{},{}",
            self.timer_ms,
            self.seq,
            self.scheduled_us,
            self.actual_us,
            self.wall_ms,
            opt(self.rtt_us),
            opt(self.overshoot_us)
        )
    }

    fn lateness_us(&self) -> i64 {
        self.actual_us - self.scheduled_us
    }
}

/// Parses a tick log. Skips the header and blank lines; a truncated last line (the app was
/// killed mid-write) is ignored. Any other malformed line is an error.
pub fn parse_csv(text: &str) -> Result<Vec<Tick>, String> {
    let lines: Vec<&str> = text.lines().collect();
    let mut ticks = Vec::new();
    for (index, line) in lines.iter().enumerate() {
        let line = line.trim();
        if line.is_empty() || line == HEADER {
            continue;
        }
        match parse_line(line) {
            Ok(tick) => ticks.push(tick),
            Err(_) if index + 1 == lines.len() => {}
            Err(e) => return Err(format!("line {}: {e}", index + 1)),
        }
    }
    Ok(ticks)
}

fn parse_line(line: &str) -> Result<Tick, String> {
    let fields: Vec<&str> = line.split(',').collect();
    if fields.len() != 7 {
        return Err(format!("expected 7 fields, got {}", fields.len()));
    }
    let int = |i: usize| -> Result<i64, String> {
        fields[i]
            .parse::<i64>()
            .map_err(|e| format!("field {i}: {e}"))
    };
    let opt = |i: usize| -> Result<Option<i64>, String> {
        if fields[i].is_empty() {
            Ok(None)
        } else {
            int(i).map(Some)
        }
    };
    let unsigned = |i: usize| -> Result<u64, String> {
        u64::try_from(int(i)?).map_err(|e| format!("field {i}: {e}"))
    };
    Ok(Tick {
        timer_ms: unsigned(0)?,
        seq: unsigned(1)?,
        scheduled_us: int(2)?,
        actual_us: int(3)?,
        wall_ms: int(4)?,
        rtt_us: opt(5)?,
        overshoot_us: opt(6)?,
    })
}

/// Nearest-rank percentiles of a sample.
#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub struct Percentiles {
    pub n: usize,
    pub p50: i64,
    pub p90: i64,
    pub p99: i64,
    pub p999: i64,
    pub max: i64,
}

/// Nearest-rank percentile `p` (0–100) of an ascending slice. `None` for an empty slice.
pub fn percentile(sorted: &[i64], p: f64) -> Option<i64> {
    if sorted.is_empty() {
        return None;
    }
    let rank = ((p / 100.0) * sorted.len() as f64).ceil() as usize;
    Some(sorted[rank.clamp(1, sorted.len()) - 1])
}

/// Percentiles of an unsorted sample.
pub fn percentiles(mut values: Vec<i64>) -> Percentiles {
    values.sort_unstable();
    let p = |q| percentile(&values, q).unwrap_or(0);
    Percentiles {
        n: values.len(),
        p50: p(50.0),
        p90: p(90.0),
        p99: p(99.0),
        p999: p(99.9),
        max: values.last().copied().unwrap_or(0),
    }
}

/// Summary of one timer in one log.
#[derive(Debug, Clone, PartialEq)]
pub struct TimerSummary {
    pub timer_ms: u64,
    pub ticks: usize,
    /// Monotonic time covered by the ticks, seconds.
    pub span_s: f64,
    /// Ticks tokio skipped (`MissedTickBehavior::Skip`): gaps in the scheduled grid.
    pub skipped: u64,
    /// Lateness of the task against the scheduled instant, µs.
    pub lateness: Percentiles,
    /// Ticks later than 10 ms, 100 ms and 1 s.
    pub late_10ms: usize,
    pub late_100ms: usize,
    pub late_1s: usize,
    /// Loopback UDP RTT, µs (only answered probes).
    pub rtt: Percentiles,
    pub rtt_timeouts: usize,
    /// Overshoot of a 20 ms sleep, µs.
    pub overshoot: Percentiles,
    /// Wall-clock gaps not covered by the monotonic clock (sleep or clock change).
    pub gaps: usize,
    pub gap_total_s: f64,
}

/// Groups the ticks per timer and summarizes each group.
pub fn summarize(ticks: &[Tick]) -> Vec<TimerSummary> {
    let mut groups: BTreeMap<u64, Vec<&Tick>> = BTreeMap::new();
    for tick in ticks {
        groups.entry(tick.timer_ms).or_default().push(tick);
    }
    groups
        .into_iter()
        .map(|(timer_ms, mut group)| {
            group.sort_by_key(|t| t.seq);
            summarize_timer(timer_ms, &group)
        })
        .collect()
}

fn summarize_timer(timer_ms: u64, ticks: &[&Tick]) -> TimerSummary {
    let period_us = (timer_ms * 1_000) as i64;
    let lateness: Vec<i64> = ticks.iter().map(|t| t.lateness_us()).collect();
    let count_over = |limit_us: i64| lateness.iter().filter(|&&l| l > limit_us).count();

    let mut skipped = 0;
    let mut gaps = 0;
    let mut gap_total_ms = 0;
    for pair in ticks.windows(2) {
        let (a, b) = (pair[0], pair[1]);
        let mono_step = b.scheduled_us - a.scheduled_us;
        if period_us > 0 && mono_step > period_us {
            skipped += ((mono_step - period_us) / period_us) as u64;
        }
        let wall_ahead_ms = (b.wall_ms - a.wall_ms) - (b.actual_us - a.actual_us) / 1_000;
        if wall_ahead_ms > GAP_THRESHOLD_MS {
            gaps += 1;
            gap_total_ms += wall_ahead_ms;
        }
    }

    let span_s = match (ticks.first(), ticks.last()) {
        (Some(first), Some(last)) => (last.actual_us - first.actual_us) as f64 / 1e6,
        _ => 0.0,
    };

    TimerSummary {
        timer_ms,
        ticks: ticks.len(),
        span_s,
        skipped,
        late_10ms: count_over(10_000),
        late_100ms: count_over(100_000),
        late_1s: count_over(1_000_000),
        lateness: percentiles(lateness),
        rtt: percentiles(ticks.iter().filter_map(|t| t.rtt_us).collect()),
        rtt_timeouts: ticks.iter().filter(|t| t.rtt_us.is_none()).count(),
        overshoot: percentiles(ticks.iter().filter_map(|t| t.overshoot_us).collect()),
        gaps,
        gap_total_s: gap_total_ms as f64 / 1e3,
    }
}

fn ms(us: i64) -> String {
    format!("{:.2}", us as f64 / 1e3)
}

/// A Markdown section for one log: a table per measured quantity, one row per timer.
pub fn render_markdown(title: &str, summaries: &[TimerSummary]) -> String {
    let mut out = String::new();
    let _ = writeln!(out, "### {title}\n");
    let _ = writeln!(
        out,
        "| Timer | Ticks | Span | Skipped | Late p50 | p90 | p99 | p99.9 | max | >10 ms | >100 ms | >1 s | Wall gaps |"
    );
    let _ = writeln!(out, "|---|---|---|---|---|---|---|---|---|---|---|---|---|");
    for s in summaries {
        let l = &s.lateness;
        let _ = writeln!(
            out,
            "| {} ms | {} | {:.0} s | {} | {} | {} | {} | {} | {} | {} | {} | {} | {} ({:.0} s) |",
            s.timer_ms,
            s.ticks,
            s.span_s,
            s.skipped,
            ms(l.p50),
            ms(l.p90),
            ms(l.p99),
            ms(l.p999),
            ms(l.max),
            s.late_10ms,
            s.late_100ms,
            s.late_1s,
            s.gaps,
            s.gap_total_s
        );
    }
    let _ = writeln!(
        out,
        "\nLateness in ms. Loopback UDP RTT and 20 ms sleep overshoot (ms):\n"
    );
    let _ = writeln!(
        out,
        "| Timer | RTT p50 | RTT p99 | RTT p99.9 | RTT max | Timeouts | Overshoot p50 | p99 | max |"
    );
    let _ = writeln!(out, "|---|---|---|---|---|---|---|---|---|");
    for s in summaries {
        let _ = writeln!(
            out,
            "| {} ms | {} | {} | {} | {} | {} | {} | {} | {} |",
            s.timer_ms,
            ms(s.rtt.p50),
            ms(s.rtt.p99),
            ms(s.rtt.p999),
            ms(s.rtt.max),
            s.rtt_timeouts,
            ms(s.overshoot.p50),
            ms(s.overshoot.p99),
            ms(s.overshoot.max)
        );
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tick(timer_ms: u64, seq: u64, scheduled_ms: i64, late_us: i64, wall_ms: i64) -> Tick {
        Tick {
            timer_ms,
            seq,
            scheduled_us: scheduled_ms * 1_000,
            actual_us: scheduled_ms * 1_000 + late_us,
            wall_ms,
            rtt_us: Some(100),
            overshoot_us: Some(1_000),
        }
    }

    #[test]
    fn nearest_rank_percentiles() {
        let v: Vec<i64> = (1..=100).collect();
        assert_eq!(percentile(&v, 50.0), Some(50));
        assert_eq!(percentile(&v, 99.0), Some(99));
        assert_eq!(percentile(&v, 99.9), Some(100));
        assert_eq!(percentile(&v, 0.0), Some(1));
        assert_eq!(percentile(&[], 50.0), None);
        let p = percentiles(vec![5, 1, 3]);
        assert_eq!((p.n, p.p50, p.max), (3, 3, 5));
    }

    #[test]
    fn csv_round_trip_and_truncated_last_line() {
        let mut t = tick(1_000, 7, 7_000, 250, 1_700_000_000_000);
        t.rtt_us = None;
        let text = format!("{HEADER}\n{}\n1000,8,8000", t.to_csv());
        assert_eq!(parse_csv(&text).unwrap(), vec![t]);
        assert!(parse_csv("1000,1,x,0,0,,\n1000,2,0,0,0,,\n").is_err());
    }

    #[test]
    fn lateness_skips_and_gaps() {
        // 1 s timer: ticks 0..=4 on time, then 3 skipped, then a 30 s wall gap with no
        // monotonic progress (macOS sleep), then one tick 150 ms late.
        let base = 1_700_000_000_000;
        let mut ticks: Vec<Tick> = (0..5)
            .map(|i| tick(1_000, i, i as i64 * 1_000, 500, base + i as i64 * 1_000))
            .collect();
        ticks.push(tick(1_000, 5, 8_000, 500, base + 8_000));
        ticks.push(tick(1_000, 6, 9_000, 150_000, base + 9_150 + 30_000));
        ticks.push(tick(10_000, 0, 0, 20, base));

        let summaries = summarize(&ticks);
        assert_eq!(summaries.len(), 2);
        let s = &summaries[0];
        assert_eq!(s.timer_ms, 1_000);
        assert_eq!(s.ticks, 7);
        assert_eq!(s.skipped, 3);
        assert_eq!((s.late_10ms, s.late_100ms, s.late_1s), (1, 1, 0));
        assert_eq!(s.lateness.p50, 500);
        assert_eq!(s.lateness.max, 150_000);
        assert_eq!(s.gaps, 1);
        assert!((s.gap_total_s - 30.0).abs() < 0.01);
        assert_eq!(s.rtt_timeouts, 0);
        assert_eq!(summaries[1].ticks, 1);

        let md = render_markdown("test", &summaries);
        assert!(md.contains("| 1000 ms | 7 |"));
        assert!(md.contains("150.00"));
    }
}
