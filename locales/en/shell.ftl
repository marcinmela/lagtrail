# Application shell: sidebar, common texts.

-app-name = MyNetDiag

shell-app-name = { -app-name }
shell-navigation = Main navigation
shell-empty-tab = This tab is empty for now. Its content arrives in a later version.

## System tray (ADR 015)

shell-tray-open = Open { -app-name }
shell-tray-scan = Run quick scan
shell-tray-quit = Quit { -app-name }
shell-tray-tooltip = { -app-name }
shell-tray-tooltip-scanning = { -app-name }: scan in progress

## Scan progress, shown in the sidebar and in the Diagnostics tab

shell-scan-running = Scan in progress
shell-scan-phase-starting = Starting…
shell-scan-phase-fingerprint = Reading the network fingerprint
# $stage – number of the running stage, from 1; $stages – number of stages
shell-scan-phase-stage = Stage { $stage } of { $stages }
shell-scan-phase-final-check = Checking that the network did not change

## Storage problems (a banner above every tab)

shell-storage-newer-schema = Results are not being saved
    .body = The database was created by a newer version of { -app-name }. Update the app. Until then, results are kept only until { -app-name } quits.
shell-storage-open-failed = Results are not being saved
    .body = The database could not be opened. Results are kept only until { -app-name } quits.

## Errors of commands

shell-error-scan-already-running = A scan is already running.
shell-error-storage-failed = The database could not be read or written.
shell-error-engine-stopped = The measurement engine has stopped. Restart { -app-name }.
shell-error-not-supported = This is not available on this system.
shell-error-open-failed = The system settings could not be opened.
shell-error-check-failed = The check could not be run.
shell-error-monitor-invalid = The monitor's settings are not valid.
shell-error-monitor-over-budget = The monitors would send more than 20 packets per second. Lengthen an interval or turn a monitor off.
shell-error-monitor-not-found = This monitor no longer exists.
shell-error-unknown = Something went wrong.
