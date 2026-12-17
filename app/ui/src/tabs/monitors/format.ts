// Names and texts of the Monitors tab. Message ids are literals, so `cargo xtask i18n check`
// sees them (docs/CONTRIBUTING-TABS.md).
import type { useT } from '../../i18n';
import { recent, type Series } from './series';
import type {
  AlertMetric,
  AlertPhase,
  AlertRuleView,
  GapReason,
  MonitorConfig,
  MonitorKind,
  MonitorView,
  TemplateId,
} from './types';

type T = ReturnType<typeof useT>;

function hostOfUrl(url: string): string {
  try {
    const u = new URL(url);
    return u.pathname === '/' ? u.host : `${u.host}${u.pathname}`;
  } catch {
    return url;
  }
}

/**
 * The automatic name of an unnamed monitor (ADR 020): what it measures, in the UI's language.
 * The type column says how ("Gateway" + ICMP, "example.com:443" + TCP, "DNS 192.0.2.53" + DNS).
 */
export function autoName(t: T, config: MonitorConfig): string {
  const target = (value: string) => (value === 'gateway' ? t('monitors-name-gateway') : value);
  switch (config.kind) {
    case 'icmp':
    case 'mtr':
    case 'flowTest':
      return target(config.target);
    case 'tcp':
      return `${target(config.target)}:${config.port}`;
    case 'dns': {
      const name =
        config.server === 'system'
          ? t('monitors-name-dns-system')
          : config.server === 'gateway'
            ? t('monitors-name-dns-gateway')
            : t('monitors-name-dns', { server: config.server });
      return config.protocol && config.protocol !== 'udp'
        ? t('monitors-name-dns-protocol', { name, protocol: config.protocol.toUpperCase() })
        : name;
    }
    case 'http':
      return hostOfUrl(config.url);
    case 'publicIp':
      return t('monitors-name-public-ip');
    case 'ntp':
      return config.server;
    case 'wifi':
      return t('monitors-name-wifi');
    case 'speed':
      return t('monitors-name-speed');
    case 'bufferbloat':
      return t('monitors-name-bufferbloat');
  }
}

export function monitorName(t: T, monitor: Pick<MonitorView, 'name' | 'config'>): string {
  return monitor.name.trim() || autoName(t, monitor.config);
}

/** The type column. */
export function kindLabel(t: T, config: MonitorConfig): string {
  switch (config.kind) {
    case 'icmp':
      return t('monitors-kind-icmp');
    case 'tcp':
      return t('monitors-kind-tcp');
    case 'dns':
      return t('monitors-kind-dns');
    case 'http':
      return config.url.toLowerCase().startsWith('https:')
        ? t('monitors-kind-https')
        : t('monitors-kind-http');
    case 'mtr':
      return t('monitors-kind-mtr');
    case 'flowTest':
      return t('monitors-kind-flow-test');
    case 'publicIp':
      return t('monitors-kind-public-ip');
    case 'ntp':
      return t('monitors-kind-ntp');
    case 'wifi':
      return t('monitors-kind-wifi');
    case 'speed':
      return t('monitors-kind-speed');
    case 'bufferbloat':
      return t('monitors-kind-bufferbloat');
  }
}

/** The kind's name in the editor's type picker. */
export function kindOption(t: T, kind: MonitorKind): string {
  switch (kind) {
    case 'icmp':
      return t('monitors-type-icmp');
    case 'tcp':
      return t('monitors-type-tcp');
    case 'dns':
      return t('monitors-type-dns');
    case 'http':
      return t('monitors-type-http');
    case 'mtr':
      return t('monitors-type-mtr');
    case 'flowTest':
      return t('monitors-type-flow-test');
    case 'publicIp':
      return t('monitors-type-public-ip');
    case 'ntp':
      return t('monitors-type-ntp');
    case 'wifi':
      return t('monitors-type-wifi');
    case 'speed':
      return t('monitors-type-speed');
    case 'bufferbloat':
      return t('monitors-type-bufferbloat');
  }
}

/** "5 s", "15 min", "1 h". */
export function intervalText(t: T, ms: number): string {
  if (ms % 3_600_000 === 0) return t('monitors-every-hours', { n: ms / 3_600_000 });
  if (ms % 60_000 === 0) return t('monitors-every-minutes', { n: ms / 60_000 });
  return t('monitors-every-seconds', { n: Math.round(ms / 100) / 10 });
}

/** Kinds that store a time series value (the others only succeed or fail). */
export function hasValue(kind: MonitorKind): boolean {
  return kind !== 'flowTest' && kind !== 'publicIp';
}

/** Samples one run writes (ICMP `count`), for choosing a resolution. */
export function samplesPerRun(config: MonitorConfig): number {
  return config.kind === 'icmp' ? (config.count ?? 1) : 1;
}

/** Title of the latency chart for a kind. */
export function chartTitle(t: T, kind: MonitorKind): string {
  switch (kind) {
    case 'icmp':
      return t('monitors-chart-icmp');
    case 'tcp':
      return t('monitors-chart-tcp');
    case 'dns':
      return t('monitors-chart-dns');
    case 'http':
      return t('monitors-chart-http');
    case 'mtr':
      return t('monitors-chart-mtr');
    case 'ntp':
      return t('monitors-chart-ntp');
    case 'wifi':
      return t('monitors-chart-wifi');
    case 'speed':
    case 'bufferbloat':
      return t('monitors-chart-load');
    case 'flowTest':
    case 'publicIp':
      return t('monitors-chart-runs');
  }
}

/** "per minute", "per 5 minutes", "per hour". */
export function bucketText(t: T, ms: number): string {
  if (ms >= 3_600_000) return t('monitors-per-hour');
  if (ms >= 300_000) return t('monitors-per-5-minutes');
  return t('monitors-per-minute');
}

export function gapText(t: T, reason: GapReason): string {
  switch (reason) {
    case 'sleep':
      return t('monitors-gap-sleep');
    case 'network-change':
      return t('monitors-gap-network-change');
    case 'metered':
      return t('monitors-gap-metered');
    case 'offline':
      return t('monitors-gap-offline');
    case 'paused':
      return t('monitors-gap-paused');
    case 'not-running':
      return t('monitors-gap-not-running');
    case 'load':
      return t('monitors-gap-load');
  }
}

export function templateName(t: T, id: TemplateId): string {
  switch (id) {
    case 'basic':
      return t('monitors-template-basic');
    case 'gaming':
      return t('monitors-template-gaming');
    case 'remoteWork':
      return t('monitors-template-remote-work');
    case 'ispComplaint':
      return t('monitors-template-isp-complaint');
    case 'dnsProtocols':
      return t('monitors-template-dns-protocols');
  }
}

export function templateDescription(t: T, id: TemplateId): string {
  switch (id) {
    case 'basic':
      return t('monitors-template-basic-description');
    case 'gaming':
      return t('monitors-template-gaming-description');
    case 'remoteWork':
      return t('monitors-template-remote-work-description');
    case 'ispComplaint':
      return t('monitors-template-isp-complaint-description');
    case 'dnsProtocols':
      return t('monitors-template-dns-protocols-description');
  }
}

export function missingText(t: T, missing: 'bufferbloat' | 'weeklyReport'): string {
  return missing === 'bufferbloat'
    ? t('monitors-template-missing-bufferbloat')
    : t('monitors-template-missing-weekly-report');
}

export type MonitorState = 'alert' | 'ok' | 'warn' | 'down' | 'off' | 'waiting';

/**
 * The list's state. An alert raised by one of the monitor's rules comes first (S17, ADR 022);
 * without one, S16's quick look at the last minutes (ADR 020): off when disabled; down
 * when the newest probe failed and so did half of the last 5 minutes; warn when at least two
 * probes and more than 2 % of the last 15 minutes failed (one lost probe of a slow monitor is not
 * a warning); waiting with nothing measured yet.
 */
export function monitorState(
  monitor: MonitorView,
  spark: Series | undefined,
  now: number,
  rules: readonly AlertRuleView[] = [],
): MonitorState {
  if (!monitor.enabled) return 'off';
  if (rules.some((r) => r.monitorId === monitor.id && isActive(r.phase))) return 'alert';
  if (!monitor.last) return 'waiting';
  const last5 = recent(spark, now - 5 * 60_000);
  const lastFailed = monitor.last.status === 'timeout' || monitor.last.status === 'error';
  if (lastFailed && last5.measured > 0 && last5.failed / last5.measured >= 0.5) return 'down';
  const last15 = recent(spark, now - 15 * 60_000);
  if (last15.failed >= 2 && last15.failed / last15.measured > 0.02) return 'warn';
  if (lastFailed && last15.measured === 0) return 'down';
  return 'ok';
}

export function stateText(t: T, state: MonitorState): string {
  switch (state) {
    case 'alert':
      return t('monitors-state-alert');
    case 'ok':
      return t('monitors-state-ok');
    case 'warn':
      return t('monitors-state-warn');
    case 'down':
      return t('monitors-state-down');
    case 'off':
      return t('monitors-state-off');
    case 'waiting':
      return t('monitors-state-waiting');
  }
}

export const STATE_COLORS: Record<MonitorState, string> = {
  alert: 'red',
  ok: 'green',
  warn: 'yellow',
  down: 'red',
  off: 'gray',
  waiting: 'gray',
};

/** "38 MB". */
export function sizeText(t: T, bytes: number): string {
  if (bytes >= 1_000_000_000) return t('monitors-size-gb', { n: Math.round(bytes / 1e8) / 10 });
  if (bytes >= 1_000_000) return t('monitors-size-mb', { n: Math.round(bytes / 1e5) / 10 });
  return t('monitors-size-kb', { n: Math.max(1, Math.round(bytes / 1e3)) });
}

/** Raised, or raised and waiting for its clear minutes. */
export function isActive(phase: AlertPhase): boolean {
  return phase === 'raised' || phase === 'clearing';
}

export function metricText(t: T, metric: AlertMetric): string {
  switch (metric) {
    case 'failures':
      return t('monitors-alert-metric-failures');
    case 'latency-p50':
      return t('monitors-alert-metric-latency-p50');
    case 'latency-p95':
      return t('monitors-alert-metric-latency-p95');
    case 'signal-p50':
      return t('monitors-alert-metric-signal-p50');
  }
}

/** The unit of a metric's threshold. */
export function metricUnit(t: T, metric: AlertMetric): string {
  if (metric === 'signal-p50') return t('monitors-chart-dbm');
  return metric === 'failures' ? '%' : t('monitors-chart-ms');
}

/** The unit of a kind's chart value: dBm for the Wi-Fi signal, else milliseconds. */
export function valueUnit(t: T, kind: MonitorKind): string {
  return kind === 'wifi' ? t('monitors-chart-dbm') : t('monitors-chart-ms');
}

/** Mockup 03: "timeouts > 5 % for 3 min → system notification". */
export function ruleSummary(
  t: T,
  rule: Pick<
    AlertRuleView,
    'metric' | 'threshold' | 'triggerMin' | 'clearMin' | 'notify' | 'diagnose'
  >,
): string {
  const actions = [
    rule.notify ? t('monitors-alert-action-notify') : null,
    rule.diagnose ? t('monitors-alert-action-diagnose') : null,
  ].filter((a): a is string => a !== null);
  return t('monitors-alert-summary', {
    metric: metricText(t, rule.metric),
    threshold: rule.threshold,
    unit: metricUnit(t, rule.metric),
    trigger: rule.triggerMin,
    clear: rule.clearMin,
    actions: actions.length > 0 ? actions.join(', ') : t('monitors-alert-action-timeline'),
  });
}

export function phaseText(t: T, phase: AlertPhase): string {
  switch (phase) {
    case 'ok':
      return t('monitors-alert-phase-ok');
    case 'pending':
      return t('monitors-alert-phase-pending');
    case 'raised':
      return t('monitors-alert-phase-raised');
    case 'clearing':
      return t('monitors-alert-phase-clearing');
  }
}

export const PHASE_COLORS: Record<AlertPhase, string> = {
  ok: 'green',
  pending: 'yellow',
  raised: 'red',
  clearing: 'orange',
};
