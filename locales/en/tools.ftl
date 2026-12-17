tools-tab = Tools
tools-description = Manual tools: ping, traceroute, DNS query, TCP port, HTTP timing.

## Tool names

tools-ping = Ping
tools-trace = Traceroute / MTR
tools-dns = DNS query
tools-tcp = TCP port
tools-http = HTTP timing
tools-whoami = Who is answering me

tools-ping-help = Sends ICMP echo requests and measures the round-trip time, loss and jitter.
tools-trace-help = Shows the routers on the way to a host. One round is a traceroute; more rounds give MTR statistics per hop. A router that does not answer is not necessarily losing packets.
tools-dns-help = Asks one DNS server one question and shows every record of the answer.
tools-tcp-help = Opens a TCP connection to a port: open (it answers), closed (it refuses) or filtered (no answer).
tools-http-help = Requests one URL and splits the time into DNS, connection, TLS, waiting for the first byte and download. Redirects are not followed.
tools-whoami-help = Shows the public address the internet sees and the network (AS) it belongs to. Asks Cloudflare's resolver and Team Cymru over DNS.

## Form fields

tools-field-target = Host or address
tools-field-target-placeholder = example.com
tools-field-count = Count
tools-field-interval = Interval (ms)
tools-field-timeout = Timeout (ms)
tools-field-payload = Payload (bytes)
tools-field-protocol = Protocol
tools-field-tls-name = TLS name
tools-field-tls-name-help = The name the server's certificate must carry. Empty: the server's name or address.
tools-field-doh-path = Path
tools-field-port = Port
tools-field-max-hops = Max hops
tools-field-mode = Mode
tools-mode-traceroute = Traceroute
tools-mode-mtr = MTR
tools-field-rounds = Rounds
tools-field-server = DNS server
tools-field-server-placeholder = An address, optionally with :port
tools-server-system = System: { $address }
tools-field-name = Name
tools-field-name-placeholder = example.com, or an address for PTR
tools-field-record-type = Record type
tools-field-url = URL
tools-field-url-placeholder = https://example.com/
tools-field-method = Method

tools-protocol-icmp = ICMP
tools-protocol-udp = UDP
tools-protocol-tcp = TCP
tools-protocol-dot = DNS over TLS (DoT)
tools-protocol-doh = DNS over HTTPS (DoH)
tools-protocol-doq = DNS over QUIC (DoQ)

## Running

tools-start = Start
tools-stop = Stop
tools-copy = Copy results
tools-copied = Copied
tools-monitor = Turn into a monitor
# $id – the monitor's number
tools-monitor-saved = Saved as monitor { $id }, paused. It can be turned on once the Monitors tab is available.
tools-monitor-failed = The monitor could not be saved.
tools-monitor-dns-protocol = DNS monitors ask over UDP: switch the protocol to UDP to save this query as a monitor.
tools-monitor-dns-server = A DNS monitor asks an address on port 53: enter the server as an address without a port.
tools-monitor-http-method = HTTP monitors use GET: switch the method to GET to save this request as a monitor.
tools-monitor-trace-protocol = MTR monitors use ICMP: switch the protocol to ICMP to save this trace as a monitor.

tools-state-running = Running…
tools-state-completed = Completed
tools-state-stopped = Stopped
tools-state-time-limit = Stopped at the time limit
tools-state-failed = Failed
# $seconds – the run's time limit in seconds
tools-time-limit = Stops after { $seconds } s at the latest.

tools-failure-not-resolved = The name could not be resolved to an address.
tools-failure-ipv6 = This tool cannot measure IPv6 addresses with ICMP yet. Use an IPv4 address or another protocol.
tools-failure-interrupted = The run was interrupted.

tools-error-invalid = Check the field “{ $field }”.
tools-error-busy = Too many tools are running. Stop one and try again.

## Statuses of a probe

tools-status-ok = answered
tools-status-timeout = no answer
tools-status-late = late answer
tools-status-refused = connection refused
tools-status-port-unreachable = port unreachable
tools-status-host-unreachable = host unreachable
tools-status-network-unreachable = network unreachable
tools-status-prohibited = blocked by a router (administratively prohibited)
tools-status-network-down = network is down
tools-status-malformed = malformed answer
tools-status-certificate = certificate not accepted
tools-status-tls = encrypted connection failed
# $code – the HTTP status code
tools-status-http = the server answered HTTP { $code }
# $code – technical error code
tools-status-error = error ({ $code })
tools-status-cancelled = stopped
tools-status-unsupported = not supported on this system
tools-status-blocked = not allowed by the system

## Numbers

# $value – milliseconds
tools-ms = { NUMBER($value, maximumFractionDigits: 1) } ms
# $value – a share, 0–1
tools-percent = { NUMBER($value, style: "percent", maximumFractionDigits: 1) }
tools-none = —

## Ping and TCP

tools-summary-sent = Sent
tools-summary-answered = Answered
tools-summary-lost = Lost
tools-summary-late = Late
tools-summary-errors = Errors
tools-summary-not-measured = Not measured
tools-summary-min = Min
tools-summary-avg = Avg
tools-summary-max = Max
tools-summary-stdev = Std dev
tools-summary-jitter = Jitter
tools-col-seq = #
tools-col-from = From
tools-col-result = Result
# $shown – samples in the table, $total – all samples
tools-samples-recent = Last { $shown } of { $total }

tools-tcp-open = Open: the port accepts connections.
tools-tcp-closed = Closed: the host refuses connections on this port.
tools-tcp-filtered = Filtered: no answer, a firewall may drop the connection.
tools-tcp-mixed = Mixed results: see the attempts below.

## Traceroute / MTR

tools-col-ttl = Hop
tools-col-router = Router
tools-col-missing = No answer
tools-col-last = Last
tools-col-verdict = Assessment
# $rounds, $planned – rounds done and planned
tools-trace-rounds = Round { $rounds } of { $planned }
tools-trace-reached = Reached the destination at hop { $ttl }.
tools-trace-not-reached = The destination did not answer.
# $loss – the destination's loss (0–1)
tools-trace-loss = Loss at the destination: { NUMBER($loss, style: "percent", maximumFractionDigits: 1) }.
tools-trace-loss-from = The loss starts at hop { $ttl } or just before it.
tools-trace-silent = (no answer)
tools-verdict-responding = answers
tools-verdict-silent = does not answer (not loss)
tools-verdict-rate-limited = limits its answers (not loss)
tools-verdict-lossy = loss continues from here
tools-verdict-destination = destination
tools-verdict-inconclusive = unclear
tools-verdict-beyond-reach = beyond the last answer

## DNS

tools-dns-rcode = Response code
tools-dns-time = Time
tools-dns-connect = TCP connection
tools-dns-handshake = TLS/QUIC handshake
tools-dns-tls = Encryption
tools-dns-flags = Flags
tools-dns-size = Size
# $bytes – size in bytes
tools-bytes = { $bytes } B
tools-dns-answers = Answer
tools-dns-authority = Authority
tools-dns-additional = Additional
tools-dns-no-records = No records.
tools-dns-truncated = The answer was truncated: ask again over TCP to see all of it.
tools-dns-flag-aa = authoritative
tools-dns-flag-tc = truncated
tools-dns-flag-rd = recursion desired
tools-dns-flag-ra = recursion available
tools-dns-flag-ad = authenticated data
tools-dns-flag-cd = checking disabled
tools-col-name = Name
tools-col-ttl-seconds = TTL
tools-col-type = Type
tools-col-data = Data

## HTTP

tools-http-phase-dns = DNS
tools-http-phase-connect = TCP connection
tools-http-phase-tls = TLS handshake
tools-http-phase-wait = Waiting for the first byte
tools-http-phase-body = Download
tools-http-total = Total
tools-http-status = Status
tools-http-address = Address
tools-http-tls = TLS
tools-http-server = Server
tools-http-location = Redirects to
tools-http-content-type = Content type
tools-http-body = Body
# $bytes – bytes read
tools-http-body-truncated = { $bytes } B (stopped reading at the limit)
tools-http-url-phase = checking the URL
tools-http-request-phase = sending the request
tools-http-response-phase = reading the answer
tools-http-body-phase = reading the body
# $phase – where it stopped (a phase name), $reason – why
tools-http-failed = Failed during { $phase }: { $reason }.
tools-http-error-invalid-url = not an http:// or https:// URL
tools-http-error-timeout = the time limit ran out
tools-http-error-cancelled = stopped
tools-http-error-name = the name could not be resolved
tools-http-error-refused = the connection was refused
tools-http-error-unreachable = the host is unreachable
tools-http-error-reset = the connection was closed early
tools-http-error-certificate = the certificate was not accepted
tools-http-error-tls = the TLS handshake failed
tools-http-error-protocol = the answer is not valid HTTP
tools-http-error-blocked = not allowed by the system
tools-http-error-other = an unexpected error

## Who is answering me

tools-whoami-address = Public address
tools-whoami-asn = Network (AS)
tools-whoami-as-name = Operator
tools-whoami-prefix = Announced prefix
tools-whoami-country = Country
tools-whoami-registry = Registry
tools-whoami-not-found = Not found.
tools-whoami-failed = The lookup got no answer.
tools-whoami-skipped = Not looked up.
