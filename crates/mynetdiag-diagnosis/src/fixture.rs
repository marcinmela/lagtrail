//! The hand-written fixture of the session MyNetDiag grew out of (DESIGN §2, §16; ADR 014).
//!
//! [`original_session`] builds the Quick scan report that session would have given, from a few
//! lines of description, with the real analysis functions of S07 (flow statistics, hop
//! classification, path comparison, the receive-counter verdict). The committed JSON in
//! `fixtures/` is its output; a test keeps the two equal, and S13 loads the JSON in demo mode.
//!
//! **No real data.** Every address is from a documentation range (RFC 5737), the LAN is the
//! synthetic placeholder `192.168.50.0/24`, the MAC is from RFC 7042, the AS is from the
//! documentation range (RFC 5398) and the ISP is "ExampleNet". Timestamps are fixed.
//!
//! What it reproduces:
//!
//! - about half of the flows dead, over UDP/53 (DNS), TCP/443 and ICMP echo; every flow either
//!   always or never works;
//! - DNS "losing" queries, as a symptom;
//! - ICMP to one address always lost, to the others always answered;
//! - the gateway not probed because of the macOS Local Network permission;
//! - alternating answers at the first hop (the router's ICMP rate limit) and a silent hop;
//! - the dead flow's packets getting no further than the router, and no replies reaching the
//!   network interface.

use std::net::{IpAddr, Ipv4Addr, SocketAddr};
use std::time::{Duration, SystemTime};

use mynetdiag_core::fingerprint::{
    AsOrigin, Dhcp, Fingerprint, LocalFingerprint, Lookup, PublicFingerprint, Vpn,
};
use mynetdiag_core::scan::{
    Multipath, ScanOutcome, ScanReport, Series, SeriesSummary, SkipReason, StepReport, StepResult,
    StepStatus,
};
use mynetdiag_core::suite::{Probe, QuickScanTargets, StepKind, Target, quick_scan_for};
use mynetdiag_platform::local::events::InterfaceRef;
use mynetdiag_platform::local::interfaces::InterfaceKind;
use mynetdiag_platform::permissions::PermissionState;
use mynetdiag_probe::direction::{
    CounterUnit, RxMeasurement, RxVerdict, RxWindow, WindowKind, analyze_rx, infer_direction,
};
use mynetdiag_probe::flow::{Attempt, FlowGroup, FlowTestReport};
use mynetdiag_probe::trace::{
    DeadFlowPath, HopAnswer, HopRecord, HopSample, PathTrace, analyze, compare_paths,
};
use mynetdiag_probe::{
    DnsAnswer, DnsRecordType, ProbeKind, ProbeResult, ProbeSpec, ProbeStatus, Reply,
};

/// The path of the fixture, hop by hop: the home router, two routers of the ISP, a silent hop,
/// a transit router, then the destination.
const HOPS: [Option<Ipv4Addr>; 5] = [
    Some(Ipv4Addr::new(192, 168, 50, 1)),
    Some(Ipv4Addr::new(198, 51, 100, 1)),
    Some(Ipv4Addr::new(198, 51, 100, 9)),
    None,
    Some(Ipv4Addr::new(203, 0, 113, 1)),
];

fn v4(a: u8, b: u8, c: u8, d: u8) -> IpAddr {
    IpAddr::V4(Ipv4Addr::new(a, b, c, d))
}

/// The scan's targets: three public resolvers, in the documentation range.
pub fn targets() -> QuickScanTargets {
    QuickScanTargets {
        primary: v4(192, 0, 2, 53),
        others: [v4(192, 0, 2, 54), v4(192, 0, 2, 55)],
        dns_name: "example.com".into(),
    }
}

/// 2026-12-01 09:00:00 UTC.
fn epoch() -> SystemTime {
    SystemTime::UNIX_EPOCH + Duration::from_secs(1_796_115_600)
}

fn ms(n: u64) -> Duration {
    Duration::from_millis(n)
}

fn result(
    spec: &ProbeSpec,
    status: ProbeStatus,
    rtt: Option<Duration>,
    reply: Option<Reply>,
    port: u16,
) -> ProbeResult {
    ProbeResult {
        protocol: spec.kind.protocol(),
        status,
        started_at: epoch(),
        queued: Duration::ZERO,
        rtt,
        elapsed: rtt.unwrap_or(spec.timeout),
        local_addr: Some(SocketAddr::new(v4(192, 168, 50, 23), port)),
        reply,
        icmp: None,
        late: None,
        stale_replies: 0,
        watchdog_fired: false,
    }
}

fn answered(spec: &ProbeSpec, rtt_ms: u64, port: u16) -> ProbeResult {
    let reply = match &spec.kind {
        ProbeKind::IcmpEcho { payload_len } => Reply::IcmpEcho {
            from: spec.target,
            bytes: usize::from(*payload_len) + 8,
        },
        ProbeKind::TcpConnect { .. } => Reply::TcpConnected,
        ProbeKind::Dns { .. } => Reply::Dns(DnsAnswer {
            rcode: 0,
            authoritative: false,
            truncated: false,
            recursion_available: true,
            answer_count: 1,
            addresses: vec![v4(192, 0, 2, 80)],
            txt: Vec::new(),
            bytes: 45,
        }),
        ProbeKind::Udp { .. } => Reply::Udp { bytes: 16 },
    };
    result(spec, ProbeStatus::Ok, Some(ms(rtt_ms)), Some(reply), port)
}

fn lost(spec: &ProbeSpec, port: u16) -> ProbeResult {
    result(spec, ProbeStatus::Timeout, None, None, port)
}

/// A series: `pattern[i]` says whether probe `i` was answered; each probe has its own source
/// port (or echo identifier), so the losses follow the flows.
fn series(target: IpAddr, probe: &Probe, pattern: &[bool], first_port: u16) -> Series {
    let spec = probe.spec(target, ms(1000), Duration::ZERO);
    let results: Vec<ProbeResult> = pattern
        .iter()
        .enumerate()
        .map(|(i, ok)| {
            let port = first_port + i as u16;
            if *ok {
                answered(&spec, 18 + (i as u64 % 4) * 3, port)
            } else {
                lost(&spec, port)
            }
        })
        .collect();
    Series {
        target,
        summary: SeriesSummary::from_results(&results),
        results,
    }
}

fn pattern(s: &str) -> Vec<bool> {
    s.chars().map(|c| c == 'o').collect()
}

/// The flow test: `dead[g]` lists the dead flows of group `g`; every flow is consistent.
fn flow_test(groups: &[FlowGroup], dead: &[&[usize]], repetitions: usize) -> FlowTestReport {
    let attempts = groups
        .iter()
        .zip(dead)
        .map(|(g, dead)| {
            (0..g.source_ports.len())
                .map(|i| {
                    let a = if dead.contains(&i) {
                        Attempt::Lost
                    } else {
                        Attempt::Answered
                    };
                    vec![a; repetitions]
                })
                .collect()
        })
        .collect();
    FlowTestReport::from_attempts(groups, attempts)
}

/// One sweep. `answers(ttl, round)` says whether the probe was answered; the destination sits
/// one hop past [`HOPS`].
fn sweep(
    flow: ProbeSpec,
    rounds: u16,
    reach: usize,
    answers: impl Fn(usize, u16) -> bool,
) -> PathTrace {
    let destination_ttl = HOPS.len() + 1;
    let last_ttl = if reach >= destination_ttl {
        destination_ttl
    } else {
        reach + 2
    };
    let hops: Vec<HopRecord> = (1..=last_ttl)
        .map(|ttl| {
            let samples = (0..rounds)
                .map(|round| {
                    let answer = if ttl > reach || !answers(ttl, round) {
                        HopAnswer::NoAnswer
                    } else if ttl == destination_ttl {
                        HopAnswer::Destination
                    } else {
                        match HOPS[ttl - 1] {
                            Some(router) => HopAnswer::Hop(Some(IpAddr::V4(router))),
                            None => HopAnswer::NoAnswer,
                        }
                    };
                    let rtt = answer
                        .answered()
                        .then(|| ms(2 + 4 * ttl as u64 + u64::from(round % 3)));
                    HopSample { round, answer, rtt }
                })
                .collect();
            HopRecord {
                ttl: ttl as u8,
                samples,
            }
        })
        .collect();
    let analysis = analyze(&hops);
    PathTrace {
        flow,
        hops,
        rounds,
        stopped: None,
        cancelled: false,
        analysis,
    }
}

/// The router answers every other probe (its ICMP rate limit); everything else answers.
fn rate_limited_router(ttl: usize, round: u16) -> bool {
    ttl != 1 || round.is_multiple_of(2)
}

/// The Quick scan report of the original session.
pub fn original_session() -> ScanReport {
    let targets = targets();
    let primary = targets.primary;
    let second = targets.others[0];
    // The session ran on macOS, so the ICMP flow group is there on every platform.
    let suite = quick_scan_for(&targets, true);
    let gateway = v4(192, 168, 50, 1);
    let dns_servers = [v4(192, 0, 2, 1), v4(192, 0, 2, 2)];
    let dns = Probe::Dns {
        name: targets.dns_name.clone(),
        record_type: DnsRecordType::A,
    };

    let fingerprint = Fingerprint {
        local: LocalFingerprint {
            interface: Some(InterfaceRef {
                name: "en0".into(),
                kind: InterfaceKind::WiFi,
            }),
            gateways: vec![gateway],
            gateway_mac: Some("00:00:5e:00:53:01".into()),
            dhcp: Dhcp::Server { address: gateway },
            dns_servers: dns_servers.iter().map(ToString::to_string).collect(),
            vpn: Some(Vpn {
                active: false,
                full_tunnel: false,
            }),
            proxy: Some(false),
            local_network: PermissionState::Denied,
        },
        public: PublicFingerprint {
            address: Lookup::Found {
                value: v4(203, 0, 113, 45),
            },
            origin: Lookup::Found {
                value: AsOrigin {
                    asn: 64500,
                    other_asns: Vec::new(),
                    prefix: "203.0.113.0/24".into(),
                    country: "ZZ".into(),
                    registry: "example".into(),
                    name: Some("ExampleNet".into()),
                },
            },
            first_public_hop: Some(v4(198, 51, 100, 1)),
        },
    };

    let mut steps: Vec<StepReport> = Vec::new();
    for step in suite.stages.iter().flat_map(|s| &s.steps) {
        let (status, result) = match &step.kind {
            StepKind::Series {
                target: Target::Gateway,
                ..
            } => (StepStatus::Skipped(SkipReason::LocalNetworkBlocked), None),
            StepKind::Series {
                target: Target::SystemDns,
                probe,
                ..
            } => {
                // DNS "loses" queries: each query has its own source port, about half are dead.
                let series = vec![
                    series(dns_servers[0], probe, &pattern("ooxox"), 50_101),
                    series(dns_servers[1], probe, &pattern("xoxxo"), 50_111),
                ];
                (StepStatus::Done, Some(StepResult::Series { series }))
            }
            StepKind::Series {
                target: Target::Address { address },
                probe,
                ..
            } => {
                let p = match (probe, *address) {
                    // ICMP: one echo identifier per address, so one address is always lost.
                    (Probe::IcmpEcho, a) if a == second => "xxxxxxxxxx",
                    (Probe::IcmpEcho, _) => "oooooooooo",
                    (Probe::TcpConnect { .. }, _) => "oxoox",
                    (Probe::Dns { .. }, a) if a == primary => "xooxo",
                    (Probe::Dns { .. }, _) => "oxxoo",
                };
                let series = vec![series(*address, probe, &pattern(p), 50_201)];
                (StepStatus::Done, Some(StepResult::Series { series }))
            }
            StepKind::FlowTest {
                groups,
                flows,
                repetitions,
                timeout,
                late_window,
            } => {
                let flow_groups: Vec<FlowGroup> = groups
                    .iter()
                    .enumerate()
                    .map(|(g, decl)| {
                        let first = 49_152 + 100 * g as u16;
                        FlowGroup {
                            template: decl.probe.spec(decl.targets[0], *timeout, *late_window),
                            source_ports: (first..first + *flows).collect(),
                            targets: if decl.targets.len() > 1 {
                                decl.targets.clone()
                            } else {
                                Vec::new()
                            },
                        }
                    })
                    .collect();
                // Five of ten DNS flows, four of ten TCP flows and five of ten ICMP flows dead.
                let dead: [&[usize]; 3] = [&[0, 2, 3, 6, 9], &[1, 4, 5, 8], &[1, 3, 4, 7, 9]];
                let report = flow_test(
                    &flow_groups,
                    &dead[..flow_groups.len()],
                    usize::from(*repetitions),
                );
                (StepStatus::Done, Some(StepResult::FlowTest { report }))
            }
            StepKind::Trace {
                target: Target::Address { address },
                probe,
                rounds,
                ..
            } => {
                // Over live flows: the ICMP flow 0 and the DNS flow 1 of the flow test.
                let port = match probe {
                    Probe::IcmpEcho => 49_352,
                    _ => 49_153,
                };
                let spec = probe
                    .spec(*address, ms(1000), ms(500))
                    .with_source_port(port);
                let trace = sweep(spec, *rounds, HOPS.len() + 1, rate_limited_router);
                (StepStatus::Done, Some(StepResult::Trace { trace }))
            }
            StepKind::Trace { .. } => unreachable!("the Quick scan traces fixed addresses"),
            StepKind::DeadFlowPath { .. } => {
                // The dead DNS flow 0 next to the live DNS flow 1: the dead one gets no answer
                // past the router.
                let dead = dns
                    .spec(primary, ms(1000), ms(500))
                    .with_source_port(49_152);
                let alive = dns
                    .spec(primary, ms(1000), ms(500))
                    .with_source_port(49_153);
                let dead = sweep(dead, 3, 1, rate_limited_router);
                let alive = sweep(alive, 3, HOPS.len() + 1, rate_limited_router);
                let comparison = compare_paths(&dead.analysis, &alive.analysis);
                let path = DeadFlowPath {
                    dead,
                    alive,
                    comparison,
                };
                (
                    StepStatus::Done,
                    Some(StepResult::DeadFlowPath { group: 0, path }),
                )
            }
            StepKind::LossDirection => {
                // Packets: about 20 per window of background traffic; live flows add one per
                // answer, dead flows nothing.
                let kinds = [WindowKind::Idle, WindowKind::Dead, WindowKind::Good];
                let background = [19, 22, 20, 21, 18, 23, 20, 19, 22];
                let windows: Vec<RxWindow> = background
                    .iter()
                    .enumerate()
                    .map(|(i, bg)| {
                        let kind = kinds[i % 3];
                        let (sent, answered) = match kind {
                            WindowKind::Idle => (0, 0),
                            WindowKind::Dead => (25, 0),
                            WindowKind::Good => (25, 25),
                        };
                        RxWindow {
                            kind,
                            growth: bg + u64::from(answered),
                            sent,
                            answered,
                            duration: ms(2000),
                        }
                    })
                    .collect();
                let analysis = analyze_rx(&windows, Some(CounterUnit::Packets));
                let comparison = steps.iter().find_map(|s| match &s.result {
                    Some(StepResult::DeadFlowPath { path, .. }) => Some(path.comparison.clone()),
                    _ => None,
                });
                let direction = infer_direction(analysis.verdict, comparison.as_ref());
                debug_assert_eq!(analysis.verdict, RxVerdict::NoRepliesReachInterface);
                let measurement = RxMeasurement { windows, analysis };
                (
                    StepStatus::Done,
                    Some(StepResult::LossDirection {
                        group: 0,
                        measurement,
                        direction,
                    }),
                )
            }
        };
        steps.push(StepReport {
            step: step.clone(),
            status,
            result,
        });
    }
    ScanReport {
        suite: suite.id,
        started_at: epoch(),
        duration: Duration::from_secs(97),
        outcome: ScanOutcome::Completed,
        fingerprint: Some(fingerprint),
        steps,
        multipath: vec![Multipath {
            destination: primary,
            sweeps: 4,
            ttls: Vec::new(),
        }],
        watchdog_overruns: Some(0),
    }
}
