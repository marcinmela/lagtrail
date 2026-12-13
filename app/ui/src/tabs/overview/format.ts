import { useMemo } from 'react';
import type { OutcomeKind } from '../../api';
import { useI18n, type useT } from '../../i18n';
import type { FindingKind, Health, SeriesStats, SkipReason } from './types';

type T = ReturnType<typeof useT>;

/** "5.2 ms"; "—" without a value. */
export function msText(t: T, ms: number | null | undefined): string {
  return ms === null || ms === undefined ? t('overview-no-value') : t('overview-ms', { value: ms });
}

/** "4.8 %" of a fraction 0..1; "—" without a value. */
export function percentText(t: T, fraction: number | null): string {
  return fraction === null
    ? t('overview-no-value')
    : t('overview-percent', { value: fraction * 100 });
}

/** Lost probes per probe sent (answered late is not loss); `null` when none was sent. */
export function lossFraction(stats: SeriesStats | null): number | null {
  return stats && stats.sent > 0 ? stats.lost / stats.sent : null;
}

/** Timeouts (lost or late) per query sent; `null` when none was sent. */
export function timeoutFraction(stats: SeriesStats | null): number | null {
  return stats && stats.sent > 0 ? (stats.lost + stats.late) / stats.sent : null;
}

export const HEALTH_COLORS: Record<Health, string> = {
  ok: 'teal',
  warning: 'orange',
  problem: 'red',
  unknown: 'gray',
};

export function healthText(t: T, health: Health): string {
  switch (health) {
    case 'ok':
      return t('overview-health-ok');
    case 'warning':
      return t('overview-health-warning');
    case 'problem':
      return t('overview-health-problem');
    case 'unknown':
      return t('overview-health-unknown');
  }
}

/** The colour of a finding (status chip, event dot). */
export function findingColor(kind: FindingKind | null): string {
  switch (kind) {
    case 'healthy':
      return 'teal';
    case 'problem':
      return 'red';
    case 'location':
    case 'warning':
      return 'orange';
    case 'note':
    case null:
      return 'gray';
  }
}

export function osText(t: T, os: string): string {
  switch (os) {
    case 'macos':
      return t('overview-os-macos');
    case 'windows':
      return t('overview-os-windows');
    case 'linux':
      return t('overview-os-linux');
    default:
      return os;
  }
}

export function skipText(t: T, reason: SkipReason): string {
  switch (reason) {
    case 'no_gateway':
      return t('overview-skip-no-gateway');
    case 'local_network_blocked':
      return t('overview-skip-local-network-blocked');
    case 'no_dns_servers':
      return t('overview-skip-no-dns-servers');
    case 'no_dead_flows':
    case 'not_reached':
      return t('overview-skip-not-reached');
  }
}

/** How a scan ended; `null` while it runs. */
export function outcomeText(t: T, outcome: OutcomeKind | null): string {
  switch (outcome) {
    case null:
      return t('overview-outcome-running');
    case 'completed':
      return t('overview-outcome-completed');
    case 'time_limit':
      return t('overview-outcome-time-limit');
    case 'invalidated':
      return t('overview-outcome-invalidated');
    case 'no_fingerprint':
      return t('overview-outcome-no-fingerprint');
    case 'cancelled':
      return t('overview-outcome-cancelled');
    case 'interrupted':
      return t('overview-outcome-interrupted');
  }
}

/** Formats a time of today as "18:41", an older one with its date. */
export function useFormatEventTime(): (ms: number) => string {
  const { language } = useI18n();
  return useMemo(() => {
    const time = new Intl.DateTimeFormat(language, { timeStyle: 'short' });
    const dated = new Intl.DateTimeFormat(language, { dateStyle: 'short', timeStyle: 'short' });
    return (ms: number) =>
      new Date(ms).toDateString() === new Date().toDateString()
        ? time.format(ms)
        : dated.format(ms);
  }, [language]);
}
