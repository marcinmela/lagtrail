# Messages about missing OS permissions (DESIGN §6, ADR 005).
# Each message is a short title; .body explains it; .action is the button that fixes it.
# Drafted in S03; the "Permission status" screen in Settings and the Wi-Fi tab use them later.

permissions-location-not-determined-macos = Show the Wi-Fi network name?
    .body = macOS shows the network name (SSID) and the access point (BSSID) only to apps that have location access. { -app-name } does not use your location; it only needs this to read the Wi-Fi connection. After you click the button, macOS asks you once.
    .action = Continue

permissions-location-denied-macos = Wi-Fi network name is hidden
    .body = { -app-name } has no location access, so macOS hides the network name and the access point. Signal strength, noise and channel are still measured. To show them, turn on { -app-name } in System Settings → Privacy & Security → Location Services.
    .action = Open Location Services settings

permissions-location-services-off-macos = Location Services are turned off
    .body = Location Services are off for the whole Mac, so macOS hides the Wi-Fi network name and the access point from every app. Signal strength, noise and channel are still measured. To show them, turn on Location Services in System Settings → Privacy & Security, and allow { -app-name }.
    .action = Open Location Services settings

permissions-location-unavailable-cli = Network name not available in the command line
    .body = On macOS, a command-line tool cannot get location access of its own, so the Wi-Fi network name and the access point stay hidden. Signal, noise and channel are shown. Use the { -app-name } app to see the network name.

permissions-location-denied-windows = Wi-Fi details are hidden
    .body = Windows shares the Wi-Fi network name and the access point only with apps that have location access. { -app-name } does not use your location. To show them, turn on "Location services" and "Let desktop apps access your location" in Settings → Privacy & security → Location.
    .action = Open location settings

permissions-wifi-limited = Wi-Fi: limited mode
    .body = Without the network name and the access point, { -app-name } cannot tell networks apart or detect roaming between access points. Signal, noise and channel are measured as usual, and no test is reported as failed because of this.

permissions-local-network-blocked = Access to the local network is blocked by macOS
    .body = macOS is not letting { -app-name } send traffic to devices on your local network; this can include your router. A test that fails for this reason does not mean the device is down: other apps can still reach it. Such tests are marked as blocked until you allow access. Turn on { -app-name } in System Settings → Privacy & Security → Local Network.
    .action = Open Local Network settings

permissions-local-network-inconclusive = Local network access could not be checked
    .body = { -app-name } could not tell whether macOS allows it to reach the local network. Test results are shown as usual, but if tests of your router or other local devices fail, check that { -app-name } is turned on in System Settings → Privacy & Security → Local Network.
    .action = Open Local Network settings

permissions-test-blocked = Blocked by a system permission
    .body = This test did not run because the operating system blocked it. This is not a network fault.

## States on the Permission status screen (S11)

permissions-state-granted = Allowed
permissions-state-denied = Blocked
permissions-state-not-determined = Not decided yet
permissions-state-restricted = Restricted by a policy
permissions-state-service-disabled = Turned off for the whole system
permissions-state-not-required = Not needed on this system
permissions-state-unknown = Unknown

permissions-icmp-denied-linux = Ping needs a system setting
    .body = Linux lets only some user groups send ping without administrator rights (the net.ipv4.ping_group_range setting). Until it includes your group, { -app-name } measures with TCP and UDP instead.
