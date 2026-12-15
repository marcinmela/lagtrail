import { errorText } from '../../api';
import type { useT } from '../../i18n';

/** A failed command of this tab: its own codes first, then the shared ones. */
export function reportsError(t: ReturnType<typeof useT>, error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : null;
  switch (code) {
    case 'reports-not-found':
      return t('reports-error-not-found');
    case 'reports-empty':
      return t('reports-error-empty');
    case 'reports-pdf-failed':
      return t('reports-error-pdf-failed');
    case 'reports-write-failed':
      return t('reports-error-write-failed');
    case 'reports-read-failed':
      return t('reports-error-read-failed');
    case 'reports-bundle-invalid':
      return t('reports-error-bundle-invalid');
    case 'reports-bundle-newer':
      return t('reports-error-bundle-newer');
    case 'reports-bundle-corrupt':
      return t('reports-error-bundle-corrupt');
    case 'reports-bundle-too-large':
      return t('reports-error-bundle-too-large');
    default:
      return errorText(t, error);
  }
}
