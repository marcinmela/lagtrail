import {
  Alert,
  Button,
  Grid,
  Group,
  Loader,
  SegmentedControl,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { IconPlayerPause, IconPlayerPlay } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { errorText } from '../../api';
import { useT } from '../../i18n';
import { ChartsPanel } from './ChartsPanel';
import { gapText } from './format';
import { MonitorEditor } from './MonitorEditor';
import { MonitorList } from './MonitorList';
import { useMonitors, useMonitorsStatus, usePause } from './queries';
import { RANGES, type RangeId, useMonitorsStore } from './store';
import { TemplateModal } from './TemplateModal';
import type { MonitorView, TemplateId } from './types';

const MINUTE = 60_000;

/** "Now" to the next whole minute, moving on each minute (stable query keys meanwhile). */
function useMinute(): number {
  const [now, setNow] = useState(() => Math.ceil(Date.now() / MINUTE) * MINUTE);
  useEffect(() => {
    const id = setInterval(() => setNow(Math.ceil(Date.now() / MINUTE) * MINUTE), 5_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/**
 * The end of the shown time: now, or for a synthetic database (`--monitors-seed-week`) the
 * newest sample, so its week stays in view.
 */
export function anchorTime(now: number, monitors: readonly MonitorView[], synthetic: boolean) {
  if (!synthetic) return now;
  const newest = Math.max(0, ...monitors.map((m) => m.last?.t ?? 0));
  return newest > 0 ? Math.ceil(newest / MINUTE) * MINUTE : now;
}

/** The Monitors tab (mockup 03; DESIGN §10, §11.1; S16, ADR 020). */
export function MonitorsPage() {
  const t = useT();
  const monitors = useMonitors();
  const status = useMonitorsStatus();
  const pause = usePause();
  const range = useMonitorsStore((s) => s.range);
  const setRange = useMonitorsStore((s) => s.setRange);
  const selected = useMonitorsStore((s) => s.selected);
  const select = useMonitorsStore((s) => s.select);
  const [template, setTemplate] = useState<TemplateId | null>(null);
  const now = useMinute();
  const list = monitors.data ?? [];
  const synthetic = status.data?.synthetic ?? false;
  const anchor = anchorTime(now, list, synthetic);
  const paused = status.data?.scheduler.paused ?? null;
  const userPaused = paused === 'paused';

  // Select the first monitor once the list arrives (and again if the selected one is deleted).
  const first = list[0]?.id ?? null;
  const missing = selected !== null && !list.some((m) => m.id === selected);
  useEffect(() => {
    if (monitors.data && (selected === null || missing) && first !== null) select(first);
  }, [monitors.data, selected, missing, first, select]);

  return (
    <Stack gap="md">
      <Group justify="space-between" align="center">
        <Group gap="md" align="center">
          <Title order={2}>{t('monitors-tab')}</Title>
          <SegmentedControl
            size="xs"
            value={range}
            onChange={(v) => setRange(v as RangeId)}
            data={(Object.keys(RANGES) as RangeId[]).map((id) => ({
              value: id,
              label: rangeLabel(t, id),
            }))}
            aria-label={t('monitors-range')}
          />
          {(monitors.isFetching || status.isFetching) && <Loader size="xs" />}
        </Group>
        {!synthetic && list.length > 0 && (
          <Button
            size="xs"
            variant="default"
            leftSection={userPaused ? <IconPlayerPlay size={14} /> : <IconPlayerPause size={14} />}
            loading={pause.isPending}
            onClick={() => pause.mutate(!userPaused)}
          >
            {userPaused ? t('monitors-resume') : t('monitors-pause')}
          </Button>
        )}
      </Group>
      {synthetic && (
        <Alert color="violet" variant="light" p="xs">
          {t('monitors-synthetic')}
        </Alert>
      )}
      {paused && !synthetic && (
        <Text size="sm" c="dimmed">
          {t('monitors-paused', { reason: gapText(t, paused) })}
        </Text>
      )}
      {monitors.isError && (
        <Alert color="red" variant="light" p="xs">
          {errorText(t, monitors.error)}
        </Alert>
      )}
      <Grid gap="md">
        <Grid.Col span={{ base: 12, md: 6, xl: 5 }}>
          <MonitorList
            monitors={list}
            status={status.data}
            anchor={anchor}
            onTemplate={setTemplate}
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6, xl: 7 }}>
          <Stack gap="md">
            <ChartsPanel monitors={list} anchor={anchor} />
            <MonitorEditor monitors={list} />
          </Stack>
        </Grid.Col>
      </Grid>
      <TemplateModal id={template} onClose={() => setTemplate(null)} />
    </Stack>
  );
}

function rangeLabel(t: ReturnType<typeof useT>, id: RangeId): string {
  switch (id) {
    case '1h':
      return t('monitors-range-1h');
    case '6h':
      return t('monitors-range-6h');
    case '24h':
      return t('monitors-range-24h');
    case '7d':
      return t('monitors-range-7d');
  }
}
