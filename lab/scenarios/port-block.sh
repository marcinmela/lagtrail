# shellcheck shell=bash
# port-block: the ISP drops chosen TCP and UDP ports to the web server, as hotel and company
# networks do (DESIGN §7 F6, F7: UDP 443 for QUIC, TCP 853 for DNS over TLS…). Sourced by lab.sh.

# shellcheck disable=SC2034 # read by lab.sh list
scenario_summary="the ISP drops chosen TCP and UDP ports to the web server"

scenario_usage() {
  cat <<'USAGE'
Usage: lab.sh apply port-block [--tcp LIST] [--udp LIST]

  --tcp LIST  comma-separated TCP ports to drop (default: none)
  --udp LIST  comma-separated UDP ports to drop (default: 443)

Dropped, not rejected. Counter: ports_blocked (on isp).
USAGE
}

scenario_apply() {
  local tcp="" udp=443
  while [[ $# -gt 0 ]]; do
    case $1 in
    --tcp)
      tcp=${2?--tcp needs a list}
      shift 2
      ;;
    --udp)
      udp=${2?--udp needs a list}
      shift 2
      ;;
    *) die "port-block: unknown option '$1'" ;;
    esac
  done
  local rules="" p list
  for proto in tcp udp; do
    local ports=$tcp
    [[ $proto == udp ]] && ports=$udp
    [[ -n $ports ]] || continue
    IFS=, read -r -a list <<<"$ports"
    for p in "${list[@]}"; do
      p=$(need_uint "$proto port" "$p" 1 65535)
      rules+="ip daddr $WEB4 $proto dport $p counter name ports_blocked drop"$'\n'
      rules+="ip6 daddr $WEB6 $proto dport $p counter name ports_blocked drop"$'\n'
    done
  done
  ns isp nft -f - <<NFT
table inet mnd_scen {
  counter ports_blocked { }
  chain forward {
    type filter hook forward priority filter; policy accept;
    $rules
  }
}
NFT
}
