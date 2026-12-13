import type { OutcomeKind } from '../../api';
import type { useT } from '../../i18n';

type T = ReturnType<typeof useT>;

/** "42 s" or "2 min 14 s". */
export function formatDuration(t: T, ms: number): string {
  const total = Math.floor(ms / 1000);
  if (total < 60) return t('diagnostics-duration-seconds', { seconds: total });
  return t('diagnostics-duration-minutes', {
    minutes: Math.floor(total / 60),
    seconds: total % 60,
  });
}

/** How a run ended; `null` while it runs. */
export function outcomeText(t: T, outcome: OutcomeKind | null): string {
  switch (outcome) {
    case null:
      return t('diagnostics-outcome-running');
    case 'completed':
      return t('diagnostics-outcome-completed');
    case 'time_limit':
      return t('diagnostics-outcome-time-limit');
    case 'invalidated':
      return t('diagnostics-outcome-invalidated');
    case 'no_fingerprint':
      return t('diagnostics-outcome-no-fingerprint');
    case 'cancelled':
      return t('diagnostics-outcome-cancelled');
    case 'interrupted':
      return t('diagnostics-outcome-interrupted');
  }
}
