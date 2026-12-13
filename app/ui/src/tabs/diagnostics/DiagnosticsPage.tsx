import { Stack, Text, Title } from '@mantine/core';
import { useT } from '../../i18n';
import { RunList } from './RunList';
import { ScanPanel } from './ScanPanel';

/** S11: start a Quick scan, watch it, see the stored runs. The full tab is S13 (mockup 02). */
export function DiagnosticsPage() {
  const t = useT();
  return (
    <Stack gap="lg" maw={960}>
      <div>
        <Title order={2}>{t('diagnostics-tab')}</Title>
        <Text c="dimmed">{t('diagnostics-description')}</Text>
      </div>
      <ScanPanel />
      <RunList />
    </Stack>
  );
}
