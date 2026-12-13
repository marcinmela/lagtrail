comparisons-tab = Comparisons
comparisons-description = Experiment matrix and comparison of two periods.

## Header and experiments

# $name – the experiment's name; $runs – runs in it
comparisons-chip = Experiment: “{ $name }” · { $runs ->
    [one] { $runs } run
   *[other] { $runs } runs
}
comparisons-pick = Experiment
comparisons-new = New experiment
# $date – now, formatted
comparisons-new-default = Experiment of { $date }
comparisons-name-label = Name
comparisons-save = Save
comparisons-cancel = Cancel
comparisons-menu = Experiment actions
comparisons-rename = Rename
comparisons-delete = Delete experiment
# $name – the experiment's name
comparisons-delete-body = Delete “{ $name }”? Its runs stay in the list of scans.
comparisons-empty = An experiment runs the same tests after each change you make: a cable instead of Wi-Fi, another network, a router restart. The comparison shows where the problem is. The first run measures the state as it is now.
comparisons-demo-show = Show demo
comparisons-demo-close = Close demo
comparisons-demo-title = Demo: example data
comparisons-demo-body = The five runs of the session { -app-name } grew out of, with made-up addresses: cable, Wi-Fi, a different network by mistake, the router restart, cable again. Nothing is saved.

## Errors of this tab

comparisons-error-not-found = The experiment no longer exists.
comparisons-error-no-step = No experiment step is in progress.
comparisons-error-invalid-name = Enter a name.
comparisons-error-run-not-found = The scan no longer exists.

## Matrix (mockup 04)

comparisons-matrix-title = Comparison matrix
comparisons-matrix-subtitle = the same test suite in every run
comparisons-row-test = Test
comparisons-row-gateway = Gateway · interface
comparisons-row-first-hop = First ISP hop
comparisons-row-provider = Provider (AS)
comparisons-row-dns-flows = UDP/53 (DNS): good flows
comparisons-row-tcp-flows = TCP 443: good flows
comparisons-row-icmp-flows = Ping: good flows
comparisons-row-ping-targets = Ping: addresses answering
comparisons-row-system-dns = System DNS: queries answered
comparisons-row-dead-flows = Dead flows
comparisons-row-verdict = Verdict
# $dead – dead flows; $whole – flows with a verdict
comparisons-dead-flows-yes = yes ({ $dead } of { $whole })
comparisons-dead-flows-no = no
comparisons-not-measured = Not measured
comparisons-verdict-fault = Fault
comparisons-verdict-ok = OK
comparisons-verdict-not-usable = Not usable
comparisons-link-cable = Cable
comparisons-link-wifi = Wi-Fi
comparisons-link-cellular = Cellular
comparisons-link-other = Other connection
comparisons-column-other-network = Other network
comparisons-column-different = different network
comparisons-column-unknown = network unknown
comparisons-column-before-restart = before restart
comparisons-column-after-restart = after restart

## Automatic conclusions. $runs and $others are run letters ("A, B"); $change is a change's name.

comparisons-conclusions-title = Automatic conclusions
comparisons-conclusions-none = No conclusions yet.
comparisons-conclusion-link-ruled-out = Cable, port, dock and network card ruled out: the same fault over cable and Wi-Fi ({ $runs }).
comparisons-conclusion-only-wifi = The fault appears only over Wi-Fi ({ $runs }), not over the cable ({ $others }): the Wi-Fi link is the suspect.
comparisons-conclusion-only-cable = The fault appears only over the cable ({ $runs }), not over Wi-Fi ({ $others }): the cable, port, dock or network card is the suspect.
comparisons-conclusion-computer-ruled-out = This computer works on another network ({ $runs }), while yours shows the fault ({ $others }): the computer is fine.
comparisons-conclusion-fault-follows-computer = The fault appears on another network too ({ $runs }): this computer or its software is the suspect.
comparisons-conclusion-other-network = { $runs } has a different network fingerprint: it says nothing about your router.
comparisons-conclusion-cleared-by-change = The fault cleared after “{ $change }” ({ $runs }, against { $others }).
comparisons-conclusion-intermittent = The result changed without any change ({ $runs }): the fault comes and goes, so compare more than one run per setup.
comparisons-conclusion-cleared-by-restart = After the router restart the fault cleared ({ $runs }).
comparisons-conclusion-restart-did-not-help = The router restart did not help: the fault remains ({ $runs }).
comparisons-conclusion-router-is-cause = Without your router the fault is gone ({ $runs }): the router is the cause.
comparisons-conclusion-beyond-router = Without your router the fault remains ({ $runs }): the cause is beyond the router, at the provider.
comparisons-conclusion-router-or-isp-session = Cause: the router (NAT) or the provider's session. They cannot be told apart, because the restart changed both at once.
comparisons-conclusion-if-it-returns = If it returns: save the evidence first, then bypass the router.
comparisons-conclusion-not-usable = { $runs } could not be used (the network changed during the run, or it measured nothing).
comparisons-conclusion-need-more-runs = Run at least one experiment to compare with.
comparisons-conclusion-no-fault = No run shows a fault: there is nothing to compare.

## Changes (DESIGN §9.2): the title, .how (instructions) and .tests (what it rules out)

comparisons-change-baseline = Current state
    .how = Change nothing: { -app-name } measures the connection as it is now.
    .tests = The reference for every other run.
comparisons-change-repeat = Again, without a change
    .how = Change nothing: { -app-name } runs the same tests again.
    .tests = Shows whether the fault is steady or comes and goes.
comparisons-change-to-cable = Cable instead of Wi-Fi
    .how = Connect the computer to the same router with a cable, then turn Wi-Fi off. { -app-name } notices the change.
    .tests = Rules out or confirms the Wi-Fi link.
comparisons-change-to-wifi = Wi-Fi instead of cable
    .how = Unplug the cable and connect to the same router over Wi-Fi. { -app-name } notices the change.
    .tests = Rules out or confirms the cable, port, docking station and network card.
comparisons-change-wifi-band = Another Wi-Fi channel or band
    .how = In the router's settings, move the Wi-Fi to another channel or band (2.4 / 5 GHz), then reconnect.
    .tests = Rules out or confirms radio interference.
comparisons-change-software-off = Without VPN, antivirus or filter
    .how = Turn off the VPN, antivirus, firewall or content filter on this computer for a moment, then click Done.
    .tests = Rules out or confirms software on this computer.
comparisons-change-other-dns = Another DNS server
    .how = Set another DNS server on this computer (for example a public resolver), then click Done.
    .tests = Rules out or confirms the DNS server, against the connection.
comparisons-change-router-restart = Router restart
    .how = Restart the router (power off, wait 30 seconds, power on) and wait until it is back. Stay on the same network.
    .tests = Clears the router's state and the session at the provider, both at once: it cannot tell them apart.
comparisons-change-bypass-router = Without the router
    .how = Connect the computer straight to the modem or ONT with a cable. { -app-name } expects a different network here.
    .tests = Tells the router apart from the provider. Not possible when the router is built into the modem.
comparisons-change-other-router = Another router
    .how = Put another router in place of yours, then connect to it. { -app-name } expects a different network here.
    .tests = Tells the router apart from the provider.
comparisons-change-other-network = Another network
    .how = Connect to another network, for example a phone hotspot. { -app-name } expects a different network here.
    .tests = Tells this computer apart from your home connection.

## Save evidence before a restart

comparisons-evidence-title = Save the evidence first
comparisons-evidence-body = A restart wipes the state that shows the fault. Keep a run made right before it: it stays stored as evidence for the provider.
# $run – a run letter
comparisons-evidence-saved = Run { $run } shows the fault and is recent: it is the evidence.
comparisons-evidence-stale = Run { $run } shows the fault, but it is more than 30 minutes old. Run the tests once more before the restart.
comparisons-evidence-none = The newest run on your network shows no fault: there is nothing to save.
comparisons-evidence-run-now = Run the tests now

## The step in progress

comparisons-step-title = Experiment step
comparisons-step-cancel = Cancel step
comparisons-step-waiting = Waiting for the network to change…
comparisons-step-waiting-manual = Click Done when the change is made.
comparisons-step-no-network = No network yet. Waiting for a connection…
comparisons-step-done = Done
comparisons-step-settling = The network changed. Waiting for it to settle…
comparisons-step-starting = Starting the tests…
comparisons-step-run = Run the tests
comparisons-step-running = The tests are running.
comparisons-step-elsewhere = A step of another experiment is in progress.
comparisons-step-open = Open it
# $run – the letter of the first run on your network
comparisons-check-same = Same network as run { $run }.
# $gateway – the gateway's address
comparisons-check-different = A different network (gateway { $gateway }).
comparisons-check-unknown = The network cannot be recognized yet.
# $link – the connection kind; $name – the interface
comparisons-check-interface = Connected by { $link } ({ $name }).
comparisons-check-mismatch-title = Not what this step expects
comparisons-check-no-network = There is no network connection.
comparisons-check-expected-same = Expected the same network, but you are on a different one. A run here is marked and kept apart from your network.
comparisons-check-expected-different = Expected a different network, but you are still on yours.
comparisons-check-expected-interface = Expected a connection by { $link }.
comparisons-check-run-anyway = Run anyway
comparisons-check-again = Check again

## Next experiments

comparisons-next-title = Next experiment
comparisons-next-order = most information for the least effort first
comparisons-next-baseline = Measure the current state first: it is the reference for every comparison.
comparisons-next-baseline-start = Measure now
comparisons-next-suggested = suggested
comparisons-next-other-network = different network
comparisons-next-start = Start
