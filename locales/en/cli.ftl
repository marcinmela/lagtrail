# Command-line version (mynetdiag-cli).

cli-usage =
    Usage: mynetdiag <command> [options]

    Commands:
      local    Show the local connection: interfaces, routes, DNS, proxy, VPN, counters and permissions.

    Options for "local":
      --json           Print JSON instead of text.
      --watch          Keep running and report network changes as they happen. Ctrl+C stops.
      --no-lan-check   Skip the macOS Local Network permission check, which sends a few packets on the local network.
cli-error-unknown-command = Unknown command: { $command }
cli-error-unknown-option = Unknown option: { $option }

## Interface kinds

cli-kind-ethernet = Ethernet
cli-kind-wifi = Wi-Fi
cli-kind-cellular = cellular
cli-kind-tunnel = VPN or tunnel
cli-kind-ppp = PPP
cli-kind-bridge = bridge
cli-kind-loopback = loopback
cli-kind-peer-to-peer = peer-to-peer Wi-Fi
cli-kind-other = other
# An interface with its kind, e.g. "en0 (Wi-Fi)".
cli-interface = { $name } ({ $kind })

## Permission states

cli-permission-granted = allowed
cli-permission-denied = blocked
cli-permission-not-determined = not asked yet
cli-permission-restricted = blocked by a policy
cli-permission-service-disabled = Location Services are off
cli-permission-not-required = not needed on this system
cli-permission-unknown = could not be determined
cli-permission-not-checked = not checked

## "mynetdiag local"

cli-local-title = { -app-name }: local connection
cli-local-unsupported = not available on this system yet
cli-local-failed = could not be read ({ $error })
cli-local-none = none
cli-local-default-route = Default route: { $interface }, gateway { $gateway }
cli-local-default-route-no-gateway = Default route: { $interface }, no gateway
cli-local-no-default-route = No default route: the computer is not connected to a network.
cli-local-other-route = Also connected: { $interface }, gateway { $gateway }
cli-local-interfaces = Interfaces:
cli-local-interface-connected = { $interface }: connected
cli-local-interface-no-link = { $interface }: no link
# Link speed in megabits per second.
cli-local-link-speed = { $speed } Mb/s
cli-local-duplex-full = full duplex
cli-local-duplex-half = half duplex
cli-local-dns = DNS:
cli-local-dns-default = all names: { $servers }
cli-local-dns-domain = names under { $domain }: { $servers }
cli-local-dns-search = search domains: { $domains }
cli-local-proxy = Proxy:
cli-local-proxy-server = { $protocol } proxy: { $server }
cli-local-proxy-pac = automatic configuration file: { $url }
cli-local-proxy-wpad = automatic proxy discovery is on
cli-local-vpn = VPN:
cli-local-vpn-full = { $interface }: { $addresses }, carries all traffic
cli-local-vpn-split = { $interface }: { $addresses }, carries only part of the traffic
cli-local-vpn-service = configured VPN "{ $name }": { $status }
cli-local-routes = Routing table: { $count ->
    [one] one route
   *[other] { $count } routes
} (--json shows them).
cli-local-counters = Interface counters:
cli-local-counters-full = { $interface }: packets received { $rx_packets } (errors { $rx_errors }, dropped { $rx_drops }), packets sent { $tx_packets } (errors { $tx_errors }, dropped { $tx_drops }), collisions { $collisions }
cli-local-counters-bytes = { $interface }: bytes received { $rx_bytes }, bytes sent { $tx_bytes }
cli-local-stack = UDP and TCP since the system started:
cli-local-stack-udp = UDP: datagrams for a port with no socket (often late replies) { $no_socket }, dropped because a receive buffer was full { $full }
cli-local-stack-tcp = TCP: data segments sent { $sent }, retransmitted { $retransmitted }, retransmission timeouts { $timeouts }
cli-local-stack-tcp-hidden = TCP: macOS shows these counters only to administrators.
cli-local-permissions = Permissions:
cli-local-permission-location = Location (Wi-Fi network name): { $state }
cli-local-permission-local-network = Local network: { $state }
cli-local-permission-icmp = Ping without administrator rights: { $state }
cli-local-permission-cli = On macOS, the command-line tool gets these permissions from the app it runs in, such as the terminal, not from { -app-name }.

## "mynetdiag local --watch"

cli-watch-started = Watching for network changes ({ $source }). Press Ctrl+C to stop.
cli-watch-source-route-socket = notified by the system
cli-watch-source-polling = checked every 2 seconds
cli-event-primary-changed = The connection moved from { $from } to { $to }.
cli-event-primary-gained = Connected through { $to }.
cli-event-primary-lost = Disconnected: there is no default route.
cli-event-gateway = The gateway changed.
cli-event-interface-up = { $interface } connected.
cli-event-interface-down = { $interface } disconnected.
cli-event-addresses = { $interface }: addresses changed.
cli-event-dns = The DNS servers changed.
cli-event-local-network = Local network permission: { $state }
