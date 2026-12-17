import { Alert, Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { IconListSearch, IconPlayerPlay, IconPlayerStop } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { errorText } from '../../api';
import { ScanProgress } from '../../components/ScanProgress';
import { useT } from '../../i18n';
import { useCancelScan, useStartScan } from '../../state/queries';
import { useScanStore } from '../../state/scanStore';
import { formatDuration } from './format';

/** Seconds since `startedAt`, updated every second while mounted. */
function useElapsed(startedAt: number | null): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startedAt === null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);
  return startedAt === null ? 0 : Math.max(0, now - startedAt);
}

export function ScanPanel() {
  const t = useT();
  const running = useScanStore((s) => s.running);
  const finished = useScanStore((s) => s.finished);
  const start = useStartScan();
  const cancel = useCancelScan();
  const elapsed = useElapsed(running?.progress.startedAt ?? null);

  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Title order={3} size="h4">
          {t('diagnostics-scan-title')}
        </Title>
        <Text size="sm" c="dimmed">
          {t('diagnostics-scan-help')}
        </Text>
        {running ? (
          <Stack gap="xs">
            <ScanProgress status={running} />
            <Group justify="space-between">
              <Text size="sm" c="dimmed">
                {formatDuration(t, elapsed)}
              </Text>
              <Button
                variant="default"
                leftSection={<IconPlayerStop size={16} />}
                loading={cancel.isPending}
                onClick={() => cancel.mutate()}
              >
                {t('diagnostics-scan-stop')}
              </Button>
            </Group>
          </Stack>
        ) : (
          <Stack gap={4}>
            <Group>
              <Button
                leftSection={<IconPlayerPlay size={16} />}
                loading={start.isPending && start.variables !== 'full_diagnostics'}
                disabled={start.isPending}
                onClick={() => start.mutate(undefined)}
              >
                {t('diagnostics-scan-start')}
              </Button>
              <Button
                variant="light"
                leftSection={<IconListSearch size={16} />}
                loading={start.isPending && start.variables === 'full_diagnostics'}
                disabled={start.isPending}
                onClick={() => start.mutate('full_diagnostics')}
              >
                {t('diagnostics-scan-start-full')}
              </Button>
            </Group>
            <Text size="xs" c="dimmed">
              {t('diagnostics-scan-full-help')}
            </Text>
          </Stack>
        )}
        {start.isError && !running && (
          <Alert color="red" role="alert">
            {errorText(t, start.error)}
          </Alert>
        )}
        {!running && finished && (
          <Alert color={finished.saved ? 'teal' : 'red'} role="status">
            {finished.saved
              ? t('diagnostics-scan-finished-saved')
              : t('diagnostics-scan-finished-not-saved')}
          </Alert>
        )}
      </Stack>
    </Paper>
  );
}
