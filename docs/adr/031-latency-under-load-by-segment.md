# ADR 031: Where the latency under load arises

- **Status:** accepted (2026-12-27)
- **Relates to:** ADR 005 (Local Network permission), ADR 014 (rules), ADR 015 (packet limits),
  ADR 027 (speed test, bufferbloat)

## Context

The speed test (ADR 027) measured latency to one target. A bufferbloat finding therefore always
suspected the router's WAN side and the ISP, also when the queue was on a weak Wi-Fi link. The
advice (smart queue management on the router) does not help there. DESIGN §3 asks the opposite
question first: "is it on my side or the ISP's?"

## Options

1. **Ping the gateway's address.** Simple, but macOS blocks it without the Local Network
   permission (ADR 005), some routers do not answer pings, and it covers the router only.
2. **A traceroute during the test.** Covers the whole path, but at one probe per hop per second
   a 10 s direction gives too few answers for a median, and most hops are of no use here.
3. **TTL-limited echoes to the latency target, for the first two hops.** Sends nothing to a
   local address and follows the path of the measured packets.

## Decision

Option 3.

- **Probes:** ICMP echo with TTL 1 and TTL 2 towards the latency target, one per hop every 250 ms
  (the trace engine's limit), while idle and in each direction. After a phase the test waits at
  most 1 s for the ones in flight.
- **They are not samples.** The grade, the increase, the loss and RPM come from the same probes
  as before. Unanswered hop probes are never loss: routers limit these answers (DESIGN §8.4).
- **The router is the user's own or nothing.** The hops are measured only when the default route
  goes over a cable or Wi-Fi to a private IPv4 gateway, with no VPN that carries all traffic, and
  hop 1 counts only when that gateway answers. A VPN's server or a provider's gateway (the
  computer plugged straight into the modem, when the gateway has a public or carrier-grade NAT
  address) would otherwise pass for the router. The second hop is
  called "the next hop after the router", not "the ISP": behind a second router it is that router.
- **The report** gets `path` (`router`, `nextHop`: idle and per direction). It holds no
  addresses. Reports stored earlier parse without it. An increase needs 3 idle answers and 5
  loaded ones.
- **Placing the delay**, per direction, from 30 ms added:
  - before the router, when the router's answers and the next hop's show at least half of the
    added latency each. A router whose late answers are not passed on is only slow to answer. A
    silent next hop cannot confirm it: the finding is circumstantial;
  - behind the router, when the router's answers show at most a quarter;
  - otherwise not placed.
- **One answer per test.** The worse direction counts, and the other one too when it has a problem
  of its own (60 ms added or 5 % lost). When they differ, nothing is placed.

| Delay             | Finding            | Suspects          | Cleared    |
| ----------------- | ------------------ | ----------------- | ---------- |
| before the router | `LocalBufferbloat` | local link        |            |
| behind the router | `Bufferbloat`      | router's WAN, ISP | local link |
| not placed        | `Bufferbloat`      | router's WAN, ISP |            |

- The levels follow the thresholds of `Bufferbloat`. With the delay before the router,
  `LossUnderLoad` suspects the local link and is circumstantial at most.
- **The next hop is evidence, not a verdict.** It does not narrow the suspects to the ISP: behind
  a second router it stays quick while the user's own line is full, and smart queue management on
  the user's router would still help.
- **Tools tab:** a table with the router, the next hop and the whole path: idle, during the
  download, during the upload.

## Consequences

- A test sends about 8 more small packets a second. The monitors' packet budget counts them.
- The shares (half, a quarter) are chosen, not calibrated: they leave a wide "not placed" band.
- Many routers answer only about one such probe a second. On the maintainer's line both hops did,
  after a burst of about seven: a 10 s direction gave 12 answers of 35 to 39. That is enough for a
  median, but a short test (the 5 s monitors, or a fast line stopped by the data limit) may get
  too few, and then nothing is placed.
- When the directions differ, `Bufferbloat` keeps the suspects of ADR 027 and the local delay is
  visible only in the evidence and in the table.
- A provider's gateway with a private address passes for the user's router.
- Hop 2 cannot tell the router's WAN queue from the ISP's: both delay its answers.
- IPv6 targets have no hop data: the probe engine has no ICMPv6 echo yet.
- The rules are tested on synthetic reports and a fake network in paused time. One test ran on a
  real Wi-Fi connection (macOS, 2026-12-27): both hops were measured and the delay was placed
  behind the router. A delay before the router, Linux and Windows have not been seen live.
