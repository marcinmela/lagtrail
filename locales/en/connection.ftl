connection-tab = Connection
connection-description = Everything about the local connection: interfaces, addresses, DNS, routes, VPN and proxy, router, public IP and permissions.

## Page (S12)

# $time – date and time of the reading
connection-read-at = Read { $time }. Reading it sends nothing over the network.
connection-refresh = Read again
connection-value-none = none
connection-value-unknown = unknown
connection-offline = not connected
connection-section-unsupported = Not available on this system yet.
connection-section-failed = Could not be read.

## Interface kinds and link

connection-kind-ethernet = Cable
connection-kind-wifi = Wi-Fi
connection-kind-cellular = Cellular
connection-kind-tunnel = VPN or tunnel
connection-kind-ppp = PPP
connection-kind-bridge = Bridge
connection-kind-loopback = Loopback
connection-kind-peer-to-peer = Peer-to-peer Wi-Fi
connection-kind-other = Other
connection-duplex-full = full duplex
connection-duplex-half = half duplex
# $value – link speed in gigabits per second
connection-speed-gbps = { NUMBER($value, maximumFractionDigits: 1) } Gb/s
# $value – link speed in megabits per second
connection-speed-mbps = { NUMBER($value, maximumFractionDigits: 0) } Mb/s

## This network: name and fingerprint (DESIGN §9.1)

connection-network-title = This network
# $name – the name the user gave the network
connection-network-title-named = This network: “{ $name }”
connection-name-label = Name
connection-name-help = Give the network a name, such as Home or Office. { -app-name } recognizes it the next time, also when you switch between cable and Wi-Fi.
connection-name-placeholder = Home
connection-name-save = Save
connection-name-unavailable = This network has no gateway, so it cannot be recognized or named.
connection-fingerprint-title = Network fingerprint
connection-fp-interface = Interface
connection-fp-gateway = Gateway
connection-fp-gateway-mac = Gateway MAC
connection-fp-gateway-mac-hidden = not visible (macOS often hides it)
connection-fp-dhcp = DHCP server
connection-dhcp-no-lease = no DHCP lease
connection-fp-dns = DNS servers
connection-fp-vpn = VPN
connection-vpn-off = off
connection-vpn-full = on, carries all traffic
connection-vpn-split = on, carries part of the traffic
connection-fp-proxy = Proxy
connection-proxy-on = configured
connection-proxy-off = none
connection-fp-local-network = Local Network permission
connection-fp-public-address = Public address
connection-fp-origin = Provider (AS)
# $asn – AS number (digits only)
connection-as = AS{ $asn }
connection-fp-first-hop = First public hop
connection-lookup-not-found = not found
connection-lookup-failed = the lookup got no answer
connection-lookup-skipped = not looked up
connection-lookup-disabled = lookups turned off
# $time – date and time of the scan
connection-public-source = Public address, provider and first hop from the scan of { $time }.
connection-public-none = There is no scan of this network yet. A quick scan (Diagnostics) looks up the public address and the provider, and finds the first public hop.

## Permissions

connection-permissions-title = Permissions
connection-permission-local-network = Local Network
connection-permission-location = Location (Wi-Fi network name)
connection-permission-icmp = Ping without administrator rights
# $state – the permission state; $time – when it was checked
connection-permission-checked = { $state } (checked { $time })
connection-permission-not-checked = not checked yet in this session
connection-permission-granted = allowed
connection-permission-denied = blocked
connection-permission-not-determined = not decided yet
connection-permission-restricted = restricted
connection-permission-service-disabled = turned off in the system
connection-permission-not-required = not needed on this system
connection-permission-unknown = unknown
connection-permissions-settings = Permission status in Settings →

## Known networks

connection-networks-title = Named networks
connection-networks-empty = No network has a name yet.
connection-networks-name = Name
connection-networks-unnamed = no name
connection-networks-first-seen = Named first
connection-networks-current = current
connection-networks-rename = Rename
connection-networks-cancel = Cancel

## Interfaces

connection-interfaces-title = Interfaces
# $count – all interfaces of the system
connection-interfaces-all = Show all { $count } interfaces
connection-interface-name = Interface
connection-interface-kind = Type
connection-interface-state = State
connection-interface-addresses = Addresses
connection-interface-mac = MAC
connection-interface-link = Link
connection-interface-mtu = MTU
connection-interface-primary = primary
connection-interface-connected = connected
connection-interface-no-link = no link

## Default route

connection-route-title = Default route
connection-route-none = No default route: the computer is not connected to a network.
connection-route-interface = Interface
connection-route-gateway = Gateway
connection-route-no-gateway = none (the route has no next hop)
connection-route-others = Also connected
# $interface – interface name; $gateway – its gateway
connection-route-other = { $interface }, gateway { $gateway }
connection-route-on-link = on the link

## DNS

connection-dns-title = DNS
connection-dns-scope = Resolver
connection-dns-scope-default = default
connection-dns-scope-supplemental = for some names
connection-dns-scope-scoped = for one interface
connection-dns-names = Names
connection-dns-all-names = all names
connection-dns-servers = Servers
connection-dns-search = Search domains
connection-dns-interface = Interface

## VPN and proxy

connection-vpn-proxy-title = VPN and proxy
connection-vpn-title = VPN
connection-vpn-none = No VPN tunnel is up.
# $interface – tunnel interface; $addresses – its addresses
connection-vpn-tunnel-full = { $interface }: { $addresses }, carries all traffic
connection-vpn-tunnel-split = { $interface }: { $addresses }, carries only part of the traffic
# $name – VPN configuration name; $status – its state as the system reports it
connection-vpn-service = Configured VPN “{ $name }”: { $status }
connection-proxy-title = Proxy
connection-proxy-none = No proxy is configured.
# $protocol – HTTP, HTTPS or SOCKS; $server – host and port
connection-proxy-server = { $protocol } proxy: { $server }
# $url – address of the configuration file
connection-proxy-pac = Automatic configuration file: { $url }
connection-proxy-wpad = Automatic proxy discovery is on.

## Routing table

connection-routes-title = Routing table
# $count – number of routes
connection-routes-title-count = { $count ->
    [one] Routing table: { $count } route
   *[other] Routing table: { $count } routes
}
connection-routes-destination = Destination
connection-routes-next-hop = Next hop
connection-routes-interface = Interface
connection-routes-flags = Flags
connection-routes-default = default
connection-routes-scoped = scoped
connection-routes-static = static
connection-routes-dynamic = dynamic
connection-routes-reject = reject

## Counters

connection-counters-title = Interface counters and UDP/TCP statistics
connection-counters-received = Received
connection-counters-sent = Sent
connection-counters-errors = Errors (in / out)
connection-counters-drops = Dropped (in / out)
connection-counters-collisions = Collisions
# $bytes – a byte count, already formatted
connection-counters-bytes = { $bytes } bytes
connection-counters-note = Packets since the system started.
connection-stack-title = UDP and TCP since the system started
# $noSocket – datagrams for a port with no socket; $full – dropped because a buffer was full
connection-stack-udp = UDP: datagrams for a port with no socket (often late replies) { $noSocket }, dropped because a receive buffer was full { $full }
# $sent, $retransmitted, $timeouts – TCP counters
connection-stack-tcp = TCP: data segments sent { $sent }, retransmitted { $retransmitted }, retransmission timeouts { $timeouts }
connection-stack-tcp-hidden = TCP: macOS shows these counters only to administrators.
