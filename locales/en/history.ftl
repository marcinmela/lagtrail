history-tab = History and events
history-description = Timeline of outages, network changes, alerts and notes, with an availability calendar.

## Page (S17, ADR 022)

history-range = Time range
history-range-24h = 24 h
history-range-7d = 7 days
history-range-30d = 30 days
history-synthetic = This is the synthetic week of a developer database: generated values, no measurements.
history-export = Export history

## Availability calendar

history-calendar-title = Availability
history-calendar-monitor = Monitors in the calendar
history-calendar-all-monitors = All monitors
history-calendar-summary = { $percent } % of probes answered over { $hours } measured hours.
history-calendar-worst = Worst day: { $day }, { $percent } %.
history-calendar-empty = Nothing measured in this range.
history-calendar-no-data = No measurements (the computer slept or { -app-name } was not running)
history-calendar-tooltip = { $time }: { $percent } % answered ({ $failed } of { $measured } probes failed)
history-calendar-hint = Each cell is one hour; grey hours have no measurements, which is not an outage.

## Timeline

history-timeline-title = Events
history-timeline-empty = Nothing happened in this range.
history-timeline-more = { $count } older entries are not shown; choose a shorter range or export the timeline.
history-kind-alert = Alerts
history-kind-annotation = Notes
history-kind-gap = Gaps
history-kind-run = Diagnostics
history-kind-public-ip = Public address
history-span = { $start } – { $end } ({ $duration })
history-duration-under-minute = under a minute
history-duration-minutes = { $minutes } min
history-duration-hours = { $hours } h
history-duration-hours-minutes = { $hours } h { $minutes } min
history-alert-title = Alert: { $monitor }
history-alert-failures = Timeouts and errors above { $threshold } % (worst minute: { $peak } %)
history-alert-latency-p50 = Median latency above { $threshold } ms (worst minute: { $peak } ms)
history-alert-latency-p95 = 95th percentile of latency above { $threshold } ms (worst minute: { $peak } ms)
history-alert-signal-p50 = Wi-Fi signal below { $threshold } dBm (worst minute: { $peak } dBm)
history-alert-open = ongoing for { $duration }
history-alert-closed-rule = ended when its rule changed
history-alert-closed-disabled = ended when the monitor was turned off
history-alert-run = Diagnostics run #{ $id } captured the problem
history-gap-sleep = The computer was asleep
history-gap-network-change = The network changed
history-gap-metered = Paused on a metered connection
history-gap-paused = Monitoring paused
history-gap-offline = No network
history-gap-load = A speed test was running
history-gap-not-running = { -app-name } was not running
history-run-title = Full diagnostics ({ $state })
history-run-running = running
history-run-finished = finished
history-run-interrupted = interrupted
history-public-ip-title = Public address changed: { $previous } → { $address }

## Notes

history-note-add = Add note
history-note-title = Note on the timeline
history-note-text = Note
history-note-placeholder = For example: router restarted, technician visited
history-note-start = When
history-note-end = Until
history-note-end-hint = Optional, for something that lasted.
history-note-end-invalid = The end cannot be before the start.
history-note-save = Save note
history-note-cancel = Cancel
history-note-edit = Change note
history-note-delete = Delete note

## Export menu

history-export-timeline-csv = Events (CSV)
history-export-timeline-ndjson = Events (NDJSON)
history-export-runs-csv = Diagnostic runs, list (CSV)
history-export-runs-ndjson = Diagnostic runs with results (NDJSON)
history-export-runs-json = Diagnostic runs with results (JSON)
history-export-hours-csv = Hourly aggregates of all monitors (CSV)
history-export-samples-csv = Samples of all monitors (CSV)
history-export-samples-ndjson = Samples of all monitors (NDJSON)

## Descriptions in exported files (made in Rust)

history-export-alert-failures = Timeouts and errors above { $threshold } % for { $minutes } min (worst minute: { $peak } %)
history-export-alert-latency-p50 = Median latency above { $threshold } ms for { $minutes } min (worst minute: { $peak } ms)
history-export-alert-latency-p95 = 95th percentile of latency above { $threshold } ms for { $minutes } min (worst minute: { $peak } ms)
history-export-alert-signal-p50 = Wi-Fi signal below { $threshold } dBm for { $minutes } min (worst minute: { $peak } dBm)
history-export-gap-sleep = The computer was asleep
history-export-gap-network-change = The network changed
history-export-gap-metered = Paused on a metered connection
history-export-gap-paused = Monitoring paused
history-export-gap-offline = No network
history-export-gap-not-running = { -app-name } was not running
history-export-run = Diagnostics ({ $state }): { $finding }
history-export-public-ip = Public address changed: { $previous } → { $address }
