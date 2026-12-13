import { errorText } from '../../api';
import type { useT } from '../../i18n';

/** A failed command of this tab: its own codes first, then the shared ones. */
export function comparisonsError(t: ReturnType<typeof useT>, error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : null;
  switch (code) {
    case 'comparisons-not-found':
      return t('comparisons-error-not-found');
    case 'comparisons-no-step':
      return t('comparisons-error-no-step');
    case 'comparisons-invalid-name':
      return t('comparisons-error-invalid-name');
    case 'comparisons-run-not-found':
      return t('comparisons-error-run-not-found');
    default:
      return errorText(t, error);
  }
}
