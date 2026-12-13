# shellcheck shell=bash
# netem: latency, jitter and random loss on the access link (router <-> ISP), with tc netem.
# Sourced by lab.sh.

# shellcheck disable=SC2034 # read by lab.sh list
scenario_summary="latency, jitter and random loss on the router-ISP link (tc netem)"

scenario_usage() {
  cat <<'EOF'
Usage: lab.sh apply netem [--delay MS] [--jitter MS] [--loss PERCENT] [--direction up|down|both]

  --delay MS        one-way delay added in each chosen direction (default 0)
  --jitter MS       random variation of that delay, uniform within +/- MS (default 0;
                    at most the delay)
  --loss PERCENT    random loss in each chosen direction, 0-100, decimals allowed (default 0)
  --direction DIR   up: towards the internet (router wan0 egress); down: towards the
                    computer (ISP cpe0 egress); both (default). With both, the round trip
                    gets twice the delay, and a probe and its answer each risk the loss.
EOF
}

scenario_apply() {
  local delay=0 jitter=0 loss=0 direction=both
  while (($#)); do
    case $1 in
      --delay) delay=$(need_uint "$1" "${2-}" 0 10000) ;;
      --jitter) jitter=$(need_uint "$1" "${2-}" 0 10000) ;;
      --loss) loss=$(need_percent "$1" "${2-}") ;;
      --direction) direction=$(need_direction "$1" "${2-}") ;;
      *) die "netem: unknown option '$1' (lab.sh usage netem)" ;;
    esac
    shift 2
  done
  ((jitter <= delay)) || die "netem: --jitter must not exceed --delay"
  local netem=(delay "${delay}ms")
  ((jitter > 0)) && netem+=("${jitter}ms")
  netem+=(loss "${loss}%")
  if [[ $direction != down ]]; then
    ns router tc qdisc replace dev wan0 root netem "${netem[@]}"
  fi
  if [[ $direction != up ]]; then
    ns isp tc qdisc replace dev cpe0 root netem "${netem[@]}"
  fi
}
