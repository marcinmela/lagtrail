reports-tab = Reports
reports-description = Report for your internet provider, evidence bundles and importing a bundle from someone else.

## The tab

# A button of other tabs (Diagnostics, Comparisons) that opens this one
reports-open = Report for the provider
reports-source = Report on
reports-source-none = Nothing to report yet
reports-source-experiments = Experiments
reports-source-runs = Single scans
reports-source-other = Example
# $name – the experiment's name; $date – when it was created
reports-source-experiment = { $name } · { $date }
# $date – when the scan ran; $finding – its main finding
reports-source-run = { $date } · { $finding }
reports-source-demo = Demo: example data
reports-language = Language of the report
reports-anonymize-title = Anonymise
reports-anonymize-local = Local addresses
reports-anonymize-mac = MAC addresses
reports-anonymize-ssid = Wi-Fi names (SSID)
reports-anonymize-public = Public address
reports-anonymize-hint = The provider needs your public address to find your line. Hide it only when you share the report with someone else.
reports-raw-data = Add the measured values (an appendix, and the raw data in the bundle)
reports-copy-text = Copy report text
reports-copied = Copied. Paste it into the support chat or the ticket form.
reports-copy-failed = Could not copy. Save the report as Markdown and copy from there.
reports-save-title = Save
reports-save-pdf = PDF
reports-save-html = HTML
reports-save-markdown = Markdown
reports-save-bundle = Export evidence (.zip)
reports-bundle-hint = The bundle holds the report in every format, a manifest and, if chosen, the raw data, anonymised the same way.
# $name – the file's name
reports-saved = Saved as { $name }.
reports-import = Open a bundle…
reports-imported-title = Bundle from someone else (read-only)
# $app, $version – what made it; $date – when
reports-imported-body = Made with { $app } { $version } on { $date }. It is shown as it is and is not added to your data.
# $classes – what was hidden, e.g. "Local addresses, MAC addresses"
reports-imported-anonymized = Anonymised: { $classes }.
reports-imported-not-anonymized = Not anonymised.
# $count – files in the zip the manifest does not list
reports-imported-ignored = { $count ->
    [one] One unexpected file in the bundle was ignored.
   *[other] { $count } unexpected files in the bundle were ignored.
}
reports-imported-close = Close the bundle
reports-empty-title = Nothing to report yet
reports-empty-body = Run a scan in Diagnostics or an experiment in Comparisons first. The demo shows a report of example data.
reports-demo-show = Show the demo
reports-loading = Building the report

## Errors of this tab

reports-error-not-found = The scan or experiment no longer exists.
reports-error-empty = The experiment has no runs yet.
reports-error-pdf-failed = The PDF could not be made. Save it as HTML instead.
reports-error-write-failed = The file could not be saved.
reports-error-read-failed = The file could not be read.
reports-error-bundle-invalid = This is not an evidence bundle of { -app-name }.
reports-error-bundle-newer = The bundle was made by a newer version of { -app-name }. Update the app to open it.
reports-error-bundle-corrupt = The bundle is damaged: a file is missing or was changed.
reports-error-bundle-too-large = The bundle is too large to open.

## The report document (DESIGN §13). It states observations and requests, never accusations.

reports-doc-title = Internet connection report
# $name – the experiment's name; $date – the first run's date; $offset – the time zone of all times
reports-doc-subtitle = Experiment “{ $name }” · { $date } · times in { $offset }
reports-doc-subtitle-run = One test run · { $date } · times in { $offset }
reports-doc-anonymized = Values in brackets, such as [local-1] or [mac-1], replace addresses and names that identify this network. The same value has the same replacement throughout the report.
# $version – the app's version; $date – when the report was made
reports-doc-footer = Made with { -app-name } { $version } on { $date }.
reports-doc-section-summary = Summary
reports-doc-section-technical = Technical summary
reports-doc-section-environment = Environment
reports-doc-section-evidence = Evidence
reports-doc-section-experiment = Experiments
reports-doc-section-timeline = Timeline
reports-doc-section-requests = Requests
reports-doc-section-appendix = Appendix: measured values
# $count – runs; $from, $to – the first and the last run
reports-doc-summary-runs = { $count ->
    [one] { -app-name } tested this internet connection once, on { $from }.
   *[other] { -app-name } tested this internet connection { $count } times, between { $from } and { $to }.
}
# $finding – the main finding; $level – its evidence level; $faults – runs with the fault; $count – runs
reports-doc-summary-fault = The main problem found: { $finding } (evidence level: { $level }). { $count ->
    [one] The run shows it.
   *[other] { $faults } of { $count } runs show it.
}
reports-doc-summary-no-fault = No run found a problem with the connection.
reports-doc-summary-experiments = One thing was changed at a time to narrow the cause down:
# $run – a run letter; $date – when it ran
reports-doc-summary-cleared = In the newest run on this network ({ $run }, { $date }) the problem was gone.
reports-doc-field-suite = Test suite
reports-doc-suite-quick-scan = Quick scan (the same tests in every run)
reports-doc-field-run = Run analysed
reports-doc-field-main-finding = Main finding
reports-doc-field-suspects = Possible locations
reports-doc-field-cleared = Ruled out
reports-doc-technical-location = Where the problem sits:
reports-doc-technical-why = Why we think so:
reports-doc-field-connection = How the computer is connected
reports-doc-field-wifi-network = Wi-Fi network
reports-doc-field-provider = Provider (AS)
reports-doc-field-public-address = Public address
reports-doc-field-gateway = Router (gateway)
reports-doc-field-first-hop = First hop at the provider
reports-doc-field-dns = DNS servers
reports-doc-field-vpn = VPN
reports-doc-vpn-full = on, carrying all traffic
reports-doc-vpn-split = on, for some traffic only
reports-doc-vpn-none = off
reports-doc-vpn-unknown = not known
reports-doc-field-period = Problem observed
# $from, $to – the first and the last run with the problem; $runs – their letters
reports-doc-period = from { $from } to { $to } (runs { $runs })
reports-doc-period-none = not observed
# $run – the run letter; $date – when it ran
reports-doc-evidence-intro = The findings of run { $run } ({ $date }), each with its evidence level: certain, strong, circumstantial, or cannot be determined from this computer.
reports-doc-evidence-none = No run produced usable measurements.
reports-doc-evidence-notes = Observed, but not faults:
# $name – the experiment's name; $count – runs
reports-doc-experiment-intro = The same test suite ran { $count } times, each after one change.
reports-doc-row-change = Change made before the run
reports-doc-row-network = Network
reports-doc-network-home = this network
reports-doc-matrix-note = — means not measured.
reports-doc-col-run = Run
reports-doc-col-time = Time
reports-doc-col-change = Change made before it
reports-doc-col-network = Network
reports-doc-col-result = Result
reports-doc-timeline-tried = Already tried:
reports-doc-requests-intro = These are observations from the customer's side. We cannot see inside your network, so we ask you to check:
reports-request-flow-dependent-loss = the aggregated links (LAG, ECMP) and load-balanced paths towards this customer: some connections, told apart by their addresses and ports, are always dropped while the others always work.
reports-request-router-or-isp = the customer's session, the NAT or CGNAT and the access path: the loss starts after the customer's computer and before the wider internet.
reports-request-random-loss = the quality of the access line: packets are lost at random, on every kind of connection.
reports-request-loss-at-hop = the router where the loss starts, at the hop named above.
reports-request-internet-unreachable = the customer's connection: the router answers, but the internet does not.
reports-request-traffic-restricted = whether traffic to some ports or protocols is filtered for this customer.
reports-request-dns = the DNS servers given to this customer: queries to them fail or are answered by something else.
reports-request-generic = the connection of this customer at the times listed above.
reports-request-local = nothing for now: the evidence points to the customer's side of the router. This report is for your records.
reports-request-no-fault = nothing for now: the tests found no fault. This report is for your records.
reports-request-session = your logs for the customer's session and NAT before the router restart: the restart renewed the session with you, and the fault cleared at the same time.
reports-doc-appendix-intro = Every value measured, per run. The raw measurements are in the evidence bundle (data/runs.ndjson).
reports-doc-appendix-no-data = The run did not finish: nothing was measured.

## "Copy report text": the short version for a support chat

reports-ticket-title = Internet connection problem
# $finding, $level, $faults, $count as in reports-doc-summary-fault; $from, $to – the first and the last run
reports-ticket-problem = Problem: { $finding } (evidence level: { $level }). { $count ->
    [one] Seen in the test on { $from }.
   *[other] Seen in { $faults } of { $count } tests between { $from } and { $to }.
}
reports-ticket-no-problem = { $count ->
    [one] The test on { $from } found no fault.
   *[other] { $count } tests between { $from } and { $to } found no fault.
}
reports-ticket-evidence = Evidence:
# $provider – AS number and name; $address – the public address (or its replacement)
reports-ticket-connection = Connection: { $provider }, public address { $address }.
reports-ticket-tried = Already tried:
reports-ticket-request = Please check:
reports-ticket-footer = The full report with the measurements is attached. { -app-name } { $version }, { $date }.
