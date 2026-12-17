# shellcheck shell=bash
# dns-fragments: the ISP drops IP fragments (DESIGN §7 E8), as some firewalls do. A DNS answer
# larger than the link's MTU (big.lab.example TXT, about 3.2 kB, with an EDNS buffer of 4096)
# never arrives over UDP; over TCP it does. Sourced by lab.sh.

# shellcheck disable=SC2034 # read by lab.sh list
scenario_summary="the ISP drops IP fragments (large UDP DNS answers are lost)"

scenario_usage() {
  cat <<'USAGE'
Usage: lab.sh apply dns-fragments

IPv4 fragments and IPv6 packets with a fragment header are dropped before reassembly, both
ways. Counter: fragments_dropped (on isp).
USAGE
}

scenario_apply() {
  (($# == 0)) || die "dns-fragments: takes no options"
  # Priority -450: before conntrack's reassembly (-400), so the fragments are still visible.
  ns isp nft -f - <<'NFT'
table inet mnd_scen {
  counter fragments_dropped { }
  chain prerouting {
    type filter hook prerouting priority -450; policy accept;
    ip frag-off & 0x3fff != 0 counter name fragments_dropped drop
    exthdr frag exists counter name fragments_dropped drop
  }
}
NFT
}
