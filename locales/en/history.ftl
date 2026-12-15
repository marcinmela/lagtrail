history-tab = History and events
history-description = Timeline of outages, network changes, alerts and notes, with an availability calendar.

## Descriptions in exported files (made in Rust)

history-export-alert-failures = Timeouts and errors above { $threshold } % for { $minutes } min (worst minute: { $peak } %)
history-export-alert-latency-p50 = Median latency above { $threshold } ms for { $minutes } min (worst minute: { $peak } ms)
history-export-alert-latency-p95 = 95th percentile of latency above { $threshold } ms for { $minutes } min (worst minute: { $peak } ms)
history-export-gap-sleep = The computer was asleep
history-export-gap-network-change = The network changed
history-export-gap-metered = Paused on a metered connection
history-export-gap-paused = Monitoring paused
history-export-gap-offline = No network
history-export-gap-not-running = { -app-name } was not running
history-export-run = Diagnostics ({ $state }): { $finding }
history-export-public-ip = Public address changed: { $previous } → { $address }
