# shellcheck shell=bash
# dns-block: the ISP filters DNS by transport (DESIGN §7 E2): plain DNS on port 53 to any
# address, or the encrypted transports to the public resolver (the web server). The classic
# case is "UDP blocked while DoH works". Sourced by lab.sh.

# shellcheck disable=SC2034 # read by lab.sh list
scenario_summary="the ISP drops DNS on chosen transports (udp, tcp, dot, doh, doq)"

scenario_usage() {
  cat <<'USAGE'
Usage: lab.sh apply dns-block [--protocols LIST]

  --protocols LIST  comma-separated: udp and tcp (port 53, any address), dot (TCP 853),
                    doh (TCP 443) and doq (UDP 853) to the web server (default: udp,tcp)

Dropped, not rejected. Counter: dns_blocked (on isp).
USAGE
}

scenario_apply() {
  local protocols=udp,tcp
  while [[ $# -gt 0 ]]; do
    case $1 in
    --protocols)
      protocols=${2:?--protocols needs a list}
      shift 2
      ;;
    *) die "dns-block: unknown option '$1'" ;;
    esac
  done
  local rules="" p list
  IFS=, read -r -a list <<<"$protocols"
  for p in "${list[@]}"; do
    case $p in
    udp) rules+="udp dport 53 counter name dns_blocked drop"$'\n' ;;
    tcp) rules+="tcp dport 53 counter name dns_blocked drop"$'\n' ;;
    dot) rules+="ip daddr $WEB4 tcp dport 853 counter name dns_blocked drop"$'\n'
      rules+="ip6 daddr $WEB6 tcp dport 853 counter name dns_blocked drop"$'\n' ;;
    doh) rules+="ip daddr $WEB4 tcp dport 443 counter name dns_blocked drop"$'\n'
      rules+="ip6 daddr $WEB6 tcp dport 443 counter name dns_blocked drop"$'\n' ;;
    doq) rules+="ip daddr $WEB4 udp dport 853 counter name dns_blocked drop"$'\n'
      rules+="ip6 daddr $WEB6 udp dport 853 counter name dns_blocked drop"$'\n' ;;
    *) die "dns-block: unknown protocol '$p' (udp, tcp, dot, doh, doq)" ;;
    esac
  done
  ns isp nft -f - <<NFT
table inet mnd_scen {
  counter dns_blocked { }
  chain forward {
    type filter hook forward priority filter; policy accept;
    $rules
  }
}
NFT
}
