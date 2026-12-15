<h1 align="center">MyNetDiag</h1>

<p align="center">
  <strong>Your connection keeps dropping. MyNetDiag finds out why, and whose fault it is.</strong>
</p>

<p align="center">
  <a href="https://github.com/marcinmela/mynetdiag/actions/workflows/ci.yml"><img src="https://github.com/marcinmela/mynetdiag/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="#license"><img src="https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-blue" alt="License: MIT OR Apache-2.0"></a>
  <img src="https://img.shields.io/badge/platforms-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey" alt="Platforms: macOS, Windows, Linux">
  <img src="https://img.shields.io/badge/status-pre--alpha-orange" alt="Status: pre-alpha">
</p>

> [!WARNING]
> **Very early stage. Not even an alpha yet.** There is no release, and the app cannot diagnose
> anything today. What you see below is the design we are building towards. Features, screens and
> details will change. Watch the repository to follow along.

<p align="center">
  <img src="docs/mockups/01-overview.svg" alt="Overview screen: connection path from computer to internet with color-coded segments, key metrics and a 24-hour chart" width="900">
  <br>
  <sub>Design mockup</sub>
</p>

## The problem

Video calls freeze for a few seconds. Pages hang on "resolving host". Games lag, then everything is
fine again. The speed test says you have plenty of bandwidth, and support tells you to restart the
router.

**Is it your computer, your Wi-Fi, your router or your ISP?**

MyNetDiag is a desktop app that answers that question with evidence. It tests your connection
segment by segment, watches it over time, walks you through simple experiments and hands you a
report you can send straight to your ISP.

## What it does

### Guided diagnostics with evidence levels

A wizard checks every segment of the path: computer, Wi-Fi or cable, router, ISP, internet and
services such as DNS and HTTPS. Every finding comes with a confidence level (**certain**,
**strong**, **circumstantial**) and a "Why do we think so?" view that links to the raw
measurements. When something cannot be determined from your computer, MyNetDiag says so instead of
guessing.

It also avoids the classic false alarms: routers that rate-limit ICMP, operating-system permission
blocks that look like outages, a laptop going to sleep, or a network switch in the middle of a test.

<p align="center">
  <img src="docs/mockups/02-diagnostics.svg" alt="Diagnostics screen: path segments with evidence levels, a flow test heatmap and the main finding" width="900">
  <br>
  <sub>Design mockup</sub>
</p>

### Flow test: catch per-connection black holes

Some failures only hit _certain_ connections. A faulty load balancer or NAT table can silently drop
every packet of one address and port pair while the next one works perfectly. Pings look fine, the
speed test looks fine, yet half of your DNS queries and HTTPS connections disappear.

The flow test sends small probes over many source ports, repeats them, and shows the result as a
heatmap. Dead flows show up as clear stripes, and a statistical test tells them apart from random
loss. Then MyNetDiag traces the dead flow's own path to see how far its packets get.

### Live monitors and charts

Keep an eye on your connection in the background: DNS response time, packet loss, round-trip time,
ping, HTTP, Wi-Fi signal and more. You choose the targets and the intervals.

- Charts show latency with its spread (median and percentile band), plus timeouts per minute.
- Zoom in, compare with the previous period, and see events and your own notes on the timeline.
- Alerts such as "loss above 5% for 3 minutes" or "DNS p95 above 200 ms".
- Export to CSV or JSON. Save any chart as PNG or SVG, or copy it to the clipboard.

<p align="center">
  <img src="docs/mockups/03-monitors.svg" alt="Monitors screen: list of monitors with status, a DNS latency chart with a percentile band and a monitor editor" width="900">
  <br>
  <sub>Design mockup</sub>
</p>

### Comparison experiments

The fastest way to find a culprit is to change one thing and measure again. MyNetDiag guides you
through it: cable instead of Wi-Fi, a different network such as a phone hotspot, a different router,
or plugging straight into the modem. It runs the same test suite after each change and lines up
the results in a comparison matrix.

Every run carries a network fingerprint, so results from two different networks are never compared
by accident. Before anything that wipes the evidence, such as a router restart, it offers to save it
first.

<p align="center">
  <img src="docs/mockups/04-comparisons.svg" alt="Comparisons screen: a matrix of five test runs under different conditions with automatic conclusions" width="900">
  <br>
  <sub>Design mockup</sub>
</p>

### A report your ISP can act on

One click turns your results into a support ticket: a plain-language summary, a technical section
for the network team, the evidence, the key charts and a timeline. Export it as PDF, HTML or
Markdown, or copy a short version into the support chat. You choose what to hide (local addresses,
MAC addresses, Wi-Fi name, public IP).

For a friend or an IT person, save an **evidence bundle**: one `.zip` file with the data, charts and
report, which opens back in MyNetDiag.

## Why MyNetDiag

- **No root or admin rights.** Every core test runs as a normal user. Advanced extras are optional.
- **Cross-platform.** macOS first, then Windows and Linux.
- **Private by design.** No telemetry. Your measurements stay in a local database on your computer
  and leave it only when you export or send a report. Every external service the app talks to is
  listed and can be turned off.
- **Honest.** Findings come with evidence and a confidence level, and "can't tell from here" is a
  valid answer.
- **Good network citizen.** A global packet budget keeps the probes light, and nothing scans other
  people's networks.
- **Open source** under MIT or Apache-2.0, at your option.
- **Your language.** English and Polish from day one, and a new translation needs no code
  ([how to translate](docs/TRANSLATING.md)).

## How it works

MyNetDiag splits the path into segments and collects evidence for or against each one:

```mermaid
flowchart LR
  C[Computer] --> L[Wi-Fi or cable] --> R[Router] --> I[ISP] --> N[Internet] --> S[Services<br/>DNS, HTTPS]
```

A measurement core written in Rust sends the probes (ICMP, UDP, TCP, DNS, HTTP, limited-TTL traces)
with strict timeouts. A rule-based engine turns the results into findings. Monitors store samples in
a local SQLite database, and the interface draws them with Apache ECharts. The full design is in
[docs/DESIGN.md](docs/DESIGN.md).

## Platforms and status

| Platform | Plan                                                       |
| -------- | ---------------------------------------------------------- |
| macOS    | First target                                               |
| Windows  | Builds and runs tests in CI today; full support before 1.0 |
| Linux    | Builds and runs tests in CI today; full support before 1.0 |

Today the repository holds the application skeleton and the results of the first technical spikes
(see [docs/adr/](docs/adr/)). Next comes the measurement core with a command-line version, then the
diagnostics screens, monitoring, experiments and the ISP report. The roadmap with milestones is in
[docs/PLAN.md](docs/PLAN.md).

## Tech stack

[Tauri 2](https://tauri.app/) · Rust (`tokio`) · React + TypeScript + [Mantine](https://mantine.dev/)
· [Apache ECharts](https://echarts.apache.org/) · SQLite · [Fluent](https://projectfluent.org/)
translations

## Building from source

You need:

- **Rust** stable with `rustfmt` and `clippy` (the repository's `rust-toolchain.toml` selects them
  when you use `rustup`);
- **Node.js** 22 or newer, with npm;
- **macOS:** Xcode Command Line Tools;
- **Windows:** the MSVC build tools and WebView2 (included in Windows 10 and 11);
- **Linux:** the WebKitGTK development packages listed in [CI](.github/workflows/ci.yml).

Then:

```bash
npm ci                    # UI dependencies and the Tauri CLI
npm run tauri dev         # run the app in development mode
npm run tauri build       # build an installer package
npm test                  # UI tests
cargo test --workspace    # Rust tests
```

To measure test coverage ([ADR 024](docs/adr/024-test-coverage.md)):

```bash
npm run test:coverage                        # UI, report in target/coverage/ui
rustup component add llvm-tools             # once
cargo install cargo-llvm-cov --locked        # once
cargo llvm-cov --workspace --html            # Rust, report in target/llvm-cov/html
```

At this stage the app opens with its navigation, themes and language switch, but the tabs are
still empty.

## Contributing

Ideas, issues and pull requests are welcome. Before you start:

- read the design ([docs/DESIGN.md](docs/DESIGN.md)) and the roadmap ([docs/PLAN.md](docs/PLAN.md));
  decisions are recorded in [docs/adr/](docs/adr/);
- enable the privacy check once per clone with `git config core.hooksPath .githooks`
  ([ADR 007](docs/adr/007-privacy-guard.md));
- use only documentation addresses in examples and test data (`192.0.2.0/24`, `198.51.100.0/24`,
  `203.0.113.0/24`, `2001:db8::/32`, AS 64496–64511), never data from a real network.

To report a security problem, follow [SECURITY.md](SECURITY.md) instead of opening an issue.

**Translations** are a great first contribution. `cargo xtask i18n new <language>` creates the
files, and [docs/TRANSLATING.md](docs/TRANSLATING.md) explains the rest.

## License

Licensed under either of [MIT](LICENSE-MIT) or [Apache License 2.0](LICENSE-APACHE), at your option.
