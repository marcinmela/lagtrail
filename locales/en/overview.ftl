overview-tab = Overview
overview-description = Connection path with coloured segments, key indicators, the last 24 hours and recent events.

## Header (S12, mockup 01)

overview-refresh = Read again
# $name – the name the user gave the network
overview-network-named = Network: “{ $name }”
overview-network-unnamed = Network: unnamed
overview-network-none = No network
overview-status-no-scan = No scan yet
# $asn – AS number (digits only)
overview-as = AS{ $asn }
overview-no-scan-title = No scan yet
overview-no-scan-body = The path, key figures and chart are filled in by a scan. Run one with “Run diagnostics” below; it takes 1–3 minutes.
# $time – date and time of the scan
overview-source = From the last scan, { $time }
overview-name-network = Name this network
overview-other-network = The last scan was made on another network. Run a scan to see figures for this one.

## Values

overview-no-value = —
# $value – milliseconds
overview-ms = { NUMBER($value, maximumFractionDigits: 1) } ms
# $value – percent, 0 to 100
overview-percent = { NUMBER($value, maximumFractionDigits: 1) } %
overview-health-ok = OK
overview-health-warning = possible problem
overview-health-problem = problem
overview-health-unknown = not measured
overview-os-macos = macOS
overview-os-windows = Windows
overview-os-linux = Linux

## Connection path

overview-path-title = Connection path
overview-path-hint = from the last scan · click an item for details
overview-path-computer = Computer
overview-path-connection = Connection
overview-path-router = Router
overview-path-isp = ISP
overview-path-internet = Internet
overview-path-dns = DNS
overview-path-not-measured = not measured
overview-path-offline = Not connected
overview-path-no-gateway = No gateway
# $count – probes the measurement engine had to stop because the computer stalled
overview-path-stalls = { $count ->
    [0] no measurement stalls
    [one] { $count } measurement stall
   *[other] { $count } measurement stalls
}
# $count – receive and send errors of the interface
overview-path-errors = { $count ->
    [one] { $count } error
   *[other] { $count } errors
}
# $count – internet targets pinged
overview-path-targets = { $count ->
    [one] { $count } target
   *[other] { $count } targets
}
# $latency – median latency, $loss – packet loss (both already formatted)
overview-path-latency-loss = { $latency } · { $loss } loss
# $latency – median latency, $timeouts – share of queries that timed out (both formatted)
overview-path-latency-timeouts = { $latency } · { $timeouts } timeouts
overview-skip-no-gateway = no gateway
overview-skip-local-network-blocked = blocked by the Local Network permission
overview-skip-no-dns-servers = no DNS servers
overview-skip-not-reached = not measured

## Key figures

overview-kpi-latency = Internet latency
# $p95 – 95th percentile, formatted
overview-kpi-latency-note = median · p95 { $p95 }
overview-kpi-loss = Packet loss
# $lost, $sent – internet probes
overview-kpi-loss-note = { $lost } of { $sent } probes lost
overview-kpi-jitter = Jitter
overview-kpi-jitter-note = latency variation
overview-kpi-dns = DNS
# $timeouts – share of queries that timed out, formatted
overview-kpi-dns-note = median · timeouts { $timeouts }
overview-kpi-availability = Availability 24 h
overview-kpi-availability-note = needs continuous monitoring (coming later)

## Chart

overview-chart-title = Latency and loss
overview-chart-range = Time range
overview-range-scan = Last scan
overview-range-1h = 1 h
overview-range-6h = 6 h
overview-range-24h = 24 h
overview-range-7d = 7 days
overview-range-note = Longer ranges need continuous monitoring, which comes in a later version.
overview-chart-empty = The last scan measured no latency.
overview-chart-gateway = gateway
overview-chart-internet = internet (median of the targets)
overview-chart-dns = DNS
overview-chart-loss = loss
overview-chart-latency-axis = ms
overview-chart-loss-axis = loss %

## Events

overview-events-title = Events
overview-events-all = all scans →
overview-events-empty = No events yet.
# $result – the main finding of the scan, or how it ended
overview-event-scan = Quick scan: { $result }
overview-outcome-running = in progress
overview-outcome-completed = completed
overview-outcome-time-limit = stopped by the time limit
overview-outcome-invalidated = the network changed
overview-outcome-no-fingerprint = the network state could not be read
overview-outcome-cancelled = stopped
overview-outcome-interrupted = interrupted
overview-run-diagnostics = Run diagnostics
overview-scan-running = Scan in progress
