import { Progress, Stack, Text } from '@mantine/core';
import type { ScanStatus } from '../api';
import { useT } from '../i18n';
import { scanFraction } from '../state/scanStore';

/** What the running scan is doing, in words. */
export function scanPhaseText(t: ReturnType<typeof useT>, status: ScanStatus): string {
  const { phase, stage, stages } = status.progress;
  switch (phase) {
    case 'starting':
      return t('shell-scan-phase-starting');
    case 'fingerprint':
      return t('shell-scan-phase-fingerprint');
    case 'stage':
      return t('shell-scan-phase-stage', { stage: (stage ?? 0) + 1, stages });
    case 'final_check':
      return t('shell-scan-phase-final-check');
  }
}

/** The phase and a progress bar (sidebar, Diagnostics). */
export function ScanProgress({ status, size = 'sm' }: { status: ScanStatus; size?: 'xs' | 'sm' }) {
  const t = useT();
  const text = scanPhaseText(t, status);
  return (
    <Stack gap={4}>
      <Text size={size} aria-live="polite">
        {text}
      </Text>
      <Progress
        value={Math.round(scanFraction(status) * 100)}
        animated
        size={size}
        aria-label={text}
      />
    </Stack>
  );
}
