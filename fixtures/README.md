# Fixtures

Hand-written results for rule tests. Only addresses from the documentation ranges (RFC 5737:
`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24`), the synthetic LAN `192.168.50.0/24`, MAC
addresses from RFC 7042 and AS numbers 64496–64511. Never a capture from a real network.

| File                    | What                                                                                                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `original-session.json` | The Quick scan report of the session MyNetDiag grew out of (DESIGN §2), as a `ScanReport`. The diagnosis must find "flow-dependent loss, certain, router or ISP" in it (ADR 014). S13 loads it in demo mode. |

`original-session.json` is generated, not edited by hand: its description is
`crates/mynetdiag-diagnosis/src/fixture.rs`, and a unit test fails when the two differ.

```sh
cargo run -p mynetdiag-diagnosis --example original_session > fixtures/original-session.json
```
