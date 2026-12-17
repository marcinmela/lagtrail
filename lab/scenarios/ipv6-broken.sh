# shellcheck shell=bash
# ipv6-broken: the computer has IPv6 addresses and a default route, but the ISP forwards no IPv6
# (DESIGN §7 D9: "IPv6 is there but does not work", which makes programs wait before they fall
# back to IPv4). IPv4 is untouched. Sourced by lab.sh.

# shellcheck disable=SC2034 # read by lab.sh list
scenario_summary="the ISP forwards no IPv6"

scenario_usage() {
  cat <<'USAGE'
Usage: lab.sh apply ipv6-broken

Counter: ipv6_dropped (on isp).
USAGE
}

scenario_apply() {
  (($# == 0)) || die "ipv6-broken: takes no options"
  ns isp nft -f - <<'NFT'
table ip6 mnd_scen6 {
  counter ipv6_dropped { }
  chain forward {
    type filter hook forward priority filter; policy accept;
    counter name ipv6_dropped drop
  }
}
NFT
}
