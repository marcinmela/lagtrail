# ADR 019: Scheduler, monitors and storage

- **Status:** accepted (S15, 2026-12-13). The real 24-hour run with a sleep of the Mac is pending;
  see [Pending: the 24-hour soak run](#pending-the-24-hour-soak-run).
- **Relates to:** DESIGN §5.3, §5.5, §10.1, §10.2, §15; ADR 006 (charts and timer rules), ADR 009
  (probe engine), ADR 010 (network changes, App Nap), ADR 011 (flow test, MTR), ADR 013 (public
  address, network identity), ADR 015 (engine thread, store, single instance); PLAN.md S15

## Context

S15 turns the one-off scan into continuous monitoring. PLAN.md asks for a scheduler with staggered
starts and a global budget, pauses on sleep, network changes and metered connections, eight
monitor types, per-minute and per-hour aggregates with retention, and range queries that pick raw
data or aggregates. ADR 006 set the rules: skip missed ticks, store each tick's lateness, treat
sleep as a gap, and provide 5-minute aggregates next to the 1-minute and hourly ones. ADR 015 left
three things to S15: the scheduler on the shared engine thread, network identity (`network_id`),
and a guard against a second app on the same database.

Acceptance: 10 monitors for 24 hours stay below the assumed database size; intervals stay within
ADR 006's limits; sleep shows up as a gap, not as loss.

## Decisions

### 1. One scheduler loop on the engine thread

`mynetdiag_core::monitor::scheduler::run` is one task on the engine's `LocalSet` (ADR 015): it
sleeps until the next run is due, starts the due runs as local tasks on the app's one prober, and
hands their results to a sink. Commands talk to it through a channel (`Control`: upsert, remove,
pause, network changed, run now) and read a shared `SchedulerStatus`.

- **A grid per monitor, not a `tokio::time::interval` each.** A monitor runs at
  `phase + k × interval`. The decision logic (`schedule.rs`) is pure, so it is tested without a
  runtime, and one timer serves every monitor. It keeps ADR 006's semantics of
  `MissedTickBehavior::Skip`: a run that is due while the loop was late, paused or the previous
  run is still going is **skipped**, and the next run is the next grid point; missed runs are never
  fired at once. Unlike `Skip`, a run that starts late is followed by the first grid point at least
  half an interval later, so a stall never leaves two runs a few milliseconds apart.
- **Stagger:** a monitor's first run waits a fixed fraction of `min(interval, 10 s)`, the
  fraction taken from its id with golden-ratio spacing. Ten monitors started together are at
  least 300 ms apart and all start within 10 s.
- **Lateness** is how far behind its grid point a run started, measured once per run, and stored
  with every sample (`late_ms`). Above 100 ms the sample is "stalled": kept, but left out of the
  aggregates' percentiles (ADR 006, timer rule 3).
- **Hard limit per run:** twice the interval, between 1 and 15 minutes. Each probe has its own
  timeout (ADR 009); the limit only guards against a stuck run.
- _Rejected:_ a `tokio::time::interval` per monitor (N timers, and stagger, budget and pauses
  would need a shared coordinator anyway); a thread per monitor (ADR 015: one prober, one runtime).

### 2. The packet budget

DESIGN §10.2's **20 packets per second** is the monitors' budget; scans and tools keep the
prober's own 100 packets/s on top (ADR 015).

- **When a monitor is saved:** the average of all enabled monitors, `packets per run / interval`,
  must stay within 20/s, or the command fails with `monitor-over-budget`.
- **At run time:** a token bucket of 20 packets/s holding 10 seconds' worth (200), so a flow test
  fits in one go. A run that does not fit waits for its tokens (its lateness stays the timer's);
  one costing more than the bucket takes the whole bucket.
- Packets per run: ICMP `count`; TCP, DNS, NTP 1; HTTP(S) 20 (an estimate of the TCP and TLS
  handshakes, the request and the close); MTR `maxHops`; flow test `flows × repetitions`; public IP
  6 (ADR 013's lookups).

### 3. Monitor types, intervals and what a run stores

`MonitorConfig` is JSON tagged by `kind` (camelCase) in `monitor.config`; `monitor.kind` holds the
tag. A target is `gateway` (the current network's), `system` (the system resolver, DNS only), an
address or a host name (resolved by the system before each run).

| Kind                                     | Default                             | Shortest                    | Value           | `meta`                      |
| ---------------------------------------- | ----------------------------------- | --------------------------- | --------------- | --------------------------- |
| `icmp` (1–10 requests, 200 ms apart)     | 5 s                                 | 1 s (more with `count` > 1) | RTT per request | error code                  |
| `tcp`                                    | 10 s                                | 1 s                         | connect time    | error code                  |
| `dns` (UDP; optional random subdomain)   | 10 s                                | 1 s                         | answer time     | `rcode` unless NOERROR      |
| `http` (GET, HTTP/1.1)                   | 60 s                                | 10 s                        | total time      | status code, phases, error  |
| `mtr` (one ICMP round per run)           | 30 s                                | 10 s                        | destination RTT | answering hops              |
| `flowTest` (ICMP echo, or TCP to `port`) | 15 min                              | 5 min                       | —               | flows, dead, mixed, loss, p |
| `publicIp` (ADR 013)                     | 1 h, and after every network change | 10 min                      | —               | address, AS number          |
| `ntp` (SNTP)                             | 1 h                                 | 10 min                      | round trip      | offset, stratum             |

The longest interval is 24 hours. Wi-Fi (S20), bufferbloat and speed (S22) are not in S15.

- **HTTP(S)** uses S14's `mynetdiag_probe::http_timing` (ADR 018): one GET, redirects not
  followed (a 3xx is an answer), the body read up to 256 KiB, with the dns/connect/tls/first
  byte/body breakdown. It verifies certificates with the **system's trust store**
  (`rustls-platform-verifier`), so a network whose intercepting proxy the system trusts does not
  make the monitor fail while the browser works. As in the Tools tab, each request runs on a
  blocking thread with its own runtime (certificate verification can block on macOS), so the
  engine thread never stalls. A status counts as ok when it equals `expectStatus`, or is 2xx/3xx
  without one; a timeout is a timeout, a refused or failed request an error with its phase.
  - _Rejected:_ S15's own client (rustls with Mozilla's roots, written in parallel with S14's).
    Two HTTP clients with two trust stores would answer the same URL differently; the maintainer
    kept S14's.
- **NTP** is a new probe, `mynetdiag_probe::ntp`: one SNTP request whose answer must echo our
  transmit time; offset `((T2 − T1) + (T3 − T4)) / 2`, round trip on the monotonic clock minus the
  server's processing time. A kiss-o'-death answer is an error.
- NTP and HTTP use their own sockets and take one packet from the prober's budget, like every
  probe.

### 4. Pauses and gaps: "no measurement ≠ loss"

While measurements are paused, nothing is written per monitor; one row in `gap` records the time
(start, end, reason) for all monitors. The loop pauses for:

- **Sleep.** Detected after waking, as ADR 006 decided, from the wall clock moving more than 2 s
  further than the monotonic clock between two wake-ups of the loop (`Instant` stops during sleep
  on macOS and Linux), or from the loop's timer firing more than 5 s late (a monotonic clock that
  keeps counting). The loop wakes at least every 5 s, so the gap starts at most 5 s before the
  sleep. Measurements resume 10 s after waking, once the network has been identified again.
  **Runs in flight across the sleep are discarded**: their timeouts would be loss that never
  happened. No samples are written inside the gap, so no aggregate bucket exists there either: a
  chart shows a gap.
- **A network path change** (`Change::affects_path`, ADR 010): runs in flight are cancelled and
  discarded; measurements resume 5 s after the last change, once the network is identified again,
  with the new `network_id`. Public-IP monitors run again at once (DESIGN §10.1).
- **A metered connection** (`mynetdiag_platform::local::metered`): macOS Network.framework's path
  monitor (`nw_path_is_expensive` or `nw_path_is_constrained`, i.e. a phone hotspot or Low Data
  Mode); Windows' connection cost (fixed or variable, roaming, over the limit); Linux
  NetworkManager's `GENERAL.METERED`. Unknown counts as not metered. Checked with every
  identification: at start, after sleeps and changes, and every 5 minutes.
- **Offline** (no default route), looked at again every 30 s.
- **The user's pause** (`monitors_pause`).
- **The app not running:** the loop records that it is alive once a minute (`kv`); at the next
  start the time since then becomes a `not-running` gap, and gaps left open are closed.

A run cancelled by a pause or sleep is counted (`discardedPaused`, `discardedSleep`), not stored.

### 5. Storage (migration 0002)

- `sample` was created in 0001 but never written. 0002 recreates it **`WITHOUT ROWID`, keyed by
  `(monitor_id, t, seq)`**, which replaces the separate `(monitor_id, t)` index and halves the
  size of a row. New columns: `seq` (the requests of one ICMP cycle) and `late_ms`. Statuses are
  DESIGN §5.3's (`ok`, `timeout`, `error`, `skipped`, `blocked`).
- **Aggregates** `agg_1m` (0001), `agg_5m` and `agg_1h`, each computed from raw samples, since
  percentiles cannot be merged (ADR 006): `n` (ok, timeout, error), `lost` (timeouts), `errors`,
  p10/p50/p90 (linear interpolation) and max over ok values from ticks that were not stalled. A
  bucket with nothing measured is not stored, so it reads as a gap.
- **When:** once a minute the writer recomputes every level from 15 minutes before its watermark
  (`kv`) up to the last complete bucket, so samples stored late (a flow test is written when it
  ends) still land in their bucket.
- **Retention** (DESIGN §5.5): raw samples 14 days, 1-minute buckets 180 days, 5-minute buckets a
  year (DESIGN has no figure; ADR 006 needs them for week views), hourly buckets forever. Raw
  samples are deleted only once every level has been computed past them.
- **The writer** is its own thread (`monitors-db`): it takes the loop's records, writes them in
  batches under one lock per second at most, and runs aggregation and retention once a minute.
  SQLite never runs on the engine thread.
- **Assumed size:** DESIGN §5.5 estimates "a few MB of raw data per day" for 10 monitors every
  10 s. The acceptance limit is **10 MiB per 24 hours** for the soak set (decision 10). Measured
  on the simulated day (a real database file, realistic `meta`): **73 582 samples, 3.95 MiB**,
  aggregates included. With 14 days of raw samples that is about 55 MiB, plus the aggregates
  (about 0.4 MiB per day for every level together).

### 6. Range queries for charts

`Store::series(monitor, from, to, resolution)` and `choose_resolution`, ADR 006 decisions 1–3:
raw samples while the range holds at most 10 000 of them; otherwise the finest level with at most
3 000 buckets, preferring one with at least 30 samples per bucket; hourly beyond. A 10 s monitor:
raw up to a day, 5-minute buckets up to a week, hourly beyond; a 1 s monitor: raw up to about
3 hours, 1-minute buckets up to 2 days. The part of the range past a level's watermark is computed
from raw samples on the fly, so a live chart has no hole at its end.

`monitors_series` returns **raw binary** (ADR 006, decision 5): an 8-byte header (layout version,
resolution, columns, rows) and then `f64` columns, little-endian, so the UI takes each column as a
`Float64Array` view. The layout is in `app/src-tauri/src/monitors/series.rs`. Gaps come from
`monitors_gaps`.

### 7. Network identity

Samples carry the id of the network they were measured on. A network is recognized by
**comparing fingerprints with S12's rule** (ADR 016 §1), so a network the user named is the one
its samples point to:

- the gateway address must be the same; without a gateway there is no network;
- the interface does not count: cable and Wi-Fi to one router are one network (DESIGN §9.2);
- the gateway MAC, the DHCP server and the origin AS must agree when both sides know them; a value
  missing on one side (the macOS neighbor table often hides the MAC, ADR 005) neither confirms
  nor contradicts;
- DNS, proxy, VPN and the public address do not count.

At each identification (start, after a sleep or a path change, every 5 minutes) the stored
network with the most agreeing values is taken, the oldest on a tie; its fingerprint is merged
(values known before stay) and `last_seen` (0002) moves on. With no match a new row is written,
without a label. Fingerprints are stored as the `Fingerprint` JSON S12 uses, so either side reads
the other's rows. Nothing is sent to identify a network.

- _Rejected:_ an exact key (interface kind, gateway, MAC and DHCP server when known) in a unique
  column. The interface kind would split one router into a cable and a Wi-Fi network, and a MAC
  that comes and goes would flip the key and duplicate rows (S12's review).
- Limit: two homes with the same router address and nothing else known look the same. S20 adds
  the SSID and BSSID.
- The rule is S12's `mynetdiag_core::network` (`best_match`, `merge`); `monitor::identity`
  applies it to the stored rows. S12's `add_network` sets `last_seen` too.

### 8. App Nap

While at least one monitor is enabled, the engine thread holds
`mynetdiag_platform::activity::Activity` without `NSActivityLatencyCritical` (ADR 006, decision 4;
that option waits for the battery run).

### 9. Commands

`monitors_list`, `monitors_create`, `monitors_update`, `monitors_set_enabled`, `monitors_delete`,
`monitors_pause`, `monitors_run_now`, `monitors_status` (scheduler state, counters, the budget in
use, the database's size), `monitors_gaps` and `monitors_series`. SQLite work runs off Tauri's main
thread. New error codes: `monitor-invalid` (the detail names the field), `monitor-over-budget`,
`monitor-not-found`. No UI and no event yet: S16 builds the tab; events can follow when the tab
needs them (ADR 015: everything is readable through a command).

### 10. One app per database

ADR 015 deferred the single-instance guard; with monitors in the background a second process on the
same database would send every probe twice. At startup, before the database is opened, the app takes
an exclusive lock on `mynetdiag.lock` next to it (`File::try_lock`). A second process that finds it
held exits. The OS releases the lock when the process ends, even after a crash.

- The lock follows `MYNETDIAG_DATA_DIR`, so development builds of parallel sessions with their own
  folders do not block each other.
- The S04 spike modes (`--spike=…`) start several instances on purpose; they skip the lock and run
  no monitors.
- _Rejected for now:_ `tauri-plugin-single-instance`. It brings the first window forward, which a
  lock cannot, but it is keyed by the bundle id: every development build of every session would
  block the others. On macOS `open` already reaches the running app (`RunEvent::Reopen`). S25 can
  add the plugin for Windows and Linux, keyed by the data folder.

### 11. Soak mode

`--monitors-soak` creates ten monitors when the database has none (`monitor::soak_set`): ICMP to
the gateway, 1.1.1.1 and 9.9.9.9; TCP 1.1.1.1:443; DNS through the system resolver; HTTPS to
example.com; MTR to 1.1.1.1; a flow test to 1.1.1.1; public IP; NTP to time.cloudflare.com. About
2.2 packets per second on average. `tools/monitors-soak/check.py` reads the database read-only and
prints counts only (sizes, runs per monitor, statuses, gaps by reason), so its output can be
pasted into a pull request.

## Consequences

- **S16** builds the Monitors tab on these commands: the binary series, gaps as their own band,
  `stalled` samples marked, templates on top of `MonitorConfig`.
- **S14**'s "turn into a monitor" (`tools_save_monitor`) stores a paused monitor through
  `Store::create_monitor`; a test checks that every row it writes parses as a `MonitorConfig`
  within its interval limits.
- **S17** (alerts, history) reads samples, aggregates and gaps; a gap is never an outage.
- **S18** compares networks by `network_id`.
- **S12** names networks; its rows and the monitors' rows are the same table, matched by the same
  rule.
- **S20** adds SSID and BSSID to the fingerprint comparison and the Wi-Fi monitor.
- **S21** adds DNS over TCP/DoT/DoH to the DNS monitor.
- **S23/S24** check the metered state and sleep detection on Windows and Linux at run time.
- **S25** may add `tauri-plugin-single-instance` to bring the first window forward.

## Verification

Automated (all synthetic):

- `mynetdiag-store`: monitors, samples, gaps, networks; quantiles and buckets (stalled ticks out
  of the percentiles); aggregation of every level and late samples; retention that waits for the
  aggregates; the resolution rules of ADR 006; series with the live tail.
- `mynetdiag-core`: configuration parsing, limits and the budget; the schedule (stagger, skip,
  half-interval rule, budget deferral, extra runs); and the loop on `tokio`'s paused clock with a
  simulated wall clock:
  - **a simulated day** of the soak set on a real database file, with a two-hour sleep in the
    middle of a flow test and a network change: 3.95 MiB (acceptance 1); every interval between
    two runs is a whole number of intervals and never shorter, and missed runs lie in gaps
    (acceptance 2); the sleep is a gap starting at most 5 s before it and ending 10 s after
    waking, with no samples and no buckets inside, no timeout anywhere, and the run in flight
    discarded (acceptance 3); after the network change, samples carry the new network id and the
    public IP runs at once;
  - a 2.5 s stall: one run flagged as stalled, no burst, not taken for a sleep;
  - metered, offline and the user's pause as gaps, in order;
  - a monitor removed during a run writes nothing.
- `mynetdiag-probe`: NTP on loopback (offset, timeout). Core: an HTTP result maps to a sample
  (expected code, timeouts, errors with their phase).
- `mynetdiag-platform`: the metered reader answers on macOS within 2 s.
- App: commands' logic (defaults, refusals, the budget, enabling, deleting, the binary series,
  the soak set) and the instance lock.

Live, briefly (macOS 27, ad-hoc signed debug bundle, opened hidden with `open -n -g -j` on its
own data folder with `--monitors-soak`, about 5 minutes): the ten monitors were created and every
type measured on the real network: 169 samples, all `ok`, no stalled tick, every monitor exactly
on its interval, one network recognized. `check.py` (counts only): `PASS`. A second process
started on the same data folder printed "already running" and exited. Not verified live: a sleep,
a network change, a metered connection, App Nap over hours.

## Pending: the 24-hour soak run

The simulated day cannot show App Nap, real sleep and wake, or real network behaviour. This run
needs the user's Mac for a day; the PR does not wait for it.

**Build once** (repository root, macOS; until the PR is merged, on its branch):

```bash
npm ci
APPLE_SIGNING_IDENTITY=- npm run tauri -- build --debug --bundles app
rm -rf ~/MyNetDiag-soak.app && cp -R target/debug/bundle/macos/MyNetDiag.app ~/MyNetDiag-soak.app
```

**Start** (quit other MyNetDiag instances first; the soak run gets its own database folder):

```bash
open -n --env MYNETDIAG_DATA_DIR="$HOME/MyNetDiag-soak" ~/MyNetDiag-soak.app --args --monitors-soak
```

Leave it running for 24 hours on AC power, with the window closed (the app stays in the tray).
At least once, put the Mac to sleep (close the lid) for half an hour or more.

**Check** (any time; counts only, safe to paste):

```bash
python3 tools/monitors-soak/check.py "$HOME/MyNetDiag-soak"
```

Then quit the app from the tray. Expected: `PASS`, below 10 MiB per 24 h, a `sleep` gap per sleep,
no samples or buckets inside gaps, and few timeouts right after waking. Add the output to this ADR.
