// Texts of the History tab. Message ids are literals, so `cargo xtask i18n check` sees them
// (docs/CONTRIBUTING-TABS.md); finding titles come from Rust as message ids.
import type { useT } from '../../i18n';
import type { EntryKind, TimelineEntry } from './types';

type T = ReturnType<typeof useT>;

export function kindText(t: T, kind: EntryKind): string {
  switch (kind) {
    case 'alert':
      return t('history-kind-alert');
    case 'annotation':
      return t('history-kind-annotation');
    case 'gap':
      return t('history-kind-gap');
    case 'run':
      return t('history-kind-run');
    case 'public-ip':
      return t('history-kind-public-ip');
  }
}

export const KIND_COLORS: Record<EntryKind, string> = {
  alert: 'red',
  annotation: 'blue',
  gap: 'gray',
  run: 'violet',
  'public-ip': 'teal',
};

export function gapText(t: T, reason: string | undefined): string {
  switch (reason) {
    case 'sleep':
      return t('history-gap-sleep');
    case 'network-change':
      return t('history-gap-network-change');
    case 'metered':
      return t('history-gap-metered');
    case 'paused':
      return t('history-gap-paused');
    case 'offline':
      return t('history-gap-offline');
    case 'load':
      return t('history-gap-load');
    default:
      return t('history-gap-not-running');
  }
}

/** "1 h 10 min", "45 min", "< 1 min". */
export function durationText(t: T, ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 1) return t('history-duration-under-minute');
  if (minutes < 60) return t('history-duration-minutes', { minutes });
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0
    ? t('history-duration-hours', { hours })
    : t('history-duration-hours-minutes', { hours, minutes: rest });
}

/** What an alert's rule watched, with its worst value: "Timeouts and errors > 5 % (worst 47 %)". */
export function alertText(t: T, entry: TimelineEntry): string {
  const d = entry.data;
  const peak = d.peak === undefined ? null : Math.round(d.peak * 10) / 10;
  const threshold = d.threshold ?? 0;
  switch (d.metric) {
    case 'latency-p50':
      return t('history-alert-latency-p50', { threshold, peak: peak ?? '–' });
    case 'latency-p95':
      return t('history-alert-latency-p95', { threshold, peak: peak ?? '–' });
    case 'signal-p50':
      return t('history-alert-signal-p50', { threshold, peak: peak ?? '–' });
    default:
      return t('history-alert-failures', { threshold, peak: peak ?? '–' });
  }
}

/** Why an alert ended other than by its clear minutes. */
export function closedText(t: T, closedBy: string | undefined): string | null {
  switch (closedBy) {
    case 'rule-changed':
      return t('history-alert-closed-rule');
    case 'disabled':
      return t('history-alert-closed-disabled');
    default:
      return null;
  }
}

export function runStateText(t: T, state: string | undefined): string {
  switch (state) {
    case 'running':
      return t('history-run-running');
    case 'interrupted':
      return t('history-run-interrupted');
    default:
      return t('history-run-finished');
  }
}
