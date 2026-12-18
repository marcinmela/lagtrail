import type { useT } from '../i18n';
import type { CommandError } from './types';

function isCommandError(error: unknown): error is CommandError {
  return typeof error === 'object' && error !== null && 'code' in error;
}

/** A translated text for a failed command (`commands::CommandError` codes). */
export function errorText(t: ReturnType<typeof useT>, error: unknown): string {
  const code = isCommandError(error) ? error.code : null;
  switch (code) {
    case 'scan-already-running':
      return t('shell-error-scan-already-running');
    case 'storage-failed':
      return t('shell-error-storage-failed');
    case 'engine-stopped':
      return t('shell-error-engine-stopped');
    case 'not-supported':
      return t('shell-error-not-supported');
    case 'open-failed':
      return t('shell-error-open-failed');
    case 'check-failed':
      return t('shell-error-check-failed');
    case 'monitor-invalid':
      return t('shell-error-monitor-invalid');
    case 'monitor-over-budget':
      return t('shell-error-monitor-over-budget');
    case 'monitor-not-found':
      return t('shell-error-monitor-not-found');
    case 'alert-invalid':
      return t('shell-error-alert-invalid');
    case 'alert-not-found':
      return t('shell-error-alert-not-found');
    case 'annotation-invalid':
      return t('shell-error-annotation-invalid');
    case 'annotation-not-found':
      return t('shell-error-annotation-not-found');
    case 'export-failed':
      return t('shell-error-export-failed');
    case 'wifi-scan-failed':
      return t('shell-error-wifi-scan-failed');
    case 'speed-consent-required':
      return t('shell-error-speed-consent-required');
    case 'speed-metered':
      return t('shell-error-speed-metered');
    case 'speed-data-limit':
      return t('shell-error-speed-data-limit');
    case 'speed-mlab-limit':
      return t('shell-error-speed-mlab-limit');
    case 'settings-invalid':
      return t('shell-error-settings-invalid');
    case 'update-not-configured':
      return t('shell-error-update-not-configured');
    case 'update-check-failed':
      return t('shell-error-update-check-failed');
    case 'update-none-pending':
      return t('shell-error-update-none-pending');
    case 'update-install-failed':
      return t('shell-error-update-install-failed');
    default:
      return t('shell-error-unknown');
  }
}
