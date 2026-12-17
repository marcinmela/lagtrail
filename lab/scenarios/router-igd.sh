# shellcheck shell=bash
# router-igd: the home router answers UPnP (SSDP, its description, SOAP), NAT-PMP and PCP, as an
# ExampleNet EX-1000 (a model that does not exist), and reports --wan as its WAN address
# (DESIGN §7 C5, C6). A WAN address in 100.64.0.0/10 is carrier-grade NAT; a private one is a
# second NAT before the provider. Sourced by lab.sh.

# shellcheck disable=SC2034 # read by lab.sh list
scenario_summary="the router answers UPnP, NAT-PMP and PCP with a chosen WAN address"

scenario_usage() {
  cat <<'USAGE'
Usage: lab.sh apply router-igd [--wan A]

  --wan A  the IPv4 WAN address the router reports (default: its real one, 198.51.100.2)

SSDP on UDP 1900, the description and control on TCP 5000, NAT-PMP and PCP on UDP 5351.
USAGE
}

scenario_apply() {
  local wan=$ROUTER_WAN4
  while [[ $# -gt 0 ]]; do
    case $1 in
    --wan)
      wan=${2:?--wan needs an IPv4 address}
      [[ $wan =~ ^[0-9]+(\.[0-9]+){3}$ ]] || die "--wan needs an IPv4 address"
      shift 2
      ;;
    *) die "router-igd: unknown option '$1'" ;;
    esac
  done
  start_server router scenario-igd igd --listen "$ROUTER_LAN4" --wan "$wan"
}
