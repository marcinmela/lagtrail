import { Alert, Button, Group, Loader, SegmentedControl, Stack, Title } from '@mantine/core';
import { IconNotes } from '@tabler/icons-react';
import { useEffect, useMemo, useState } from 'react';
import { errorText } from '../../api';
import { ExportMenu, type ExportRequest } from '../../components/export/ExportMenu';
import { useT } from '../../i18n';
import { monitorName } from '../monitors/format';
import { AnnotationModal, type NoteTarget } from './AnnotationModal';
import { AvailabilityCalendar } from './AvailabilityCalendar';
import { useMonitorList, useMonitorsStatus, useTimeline } from './queries';
import { TimelineList } from './TimelineList';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** The ranges of the header. */
export const HISTORY_RANGES = { '24h': DAY, '7d': 7 * DAY, '30d': 30 * DAY } as const;
export type HistoryRange = keyof typeof HISTORY_RANGES;

/** "Now" to the next whole minute, moving on each minute. */
function useMinute(): number {
  const [now, setNow] = useState(() => Math.ceil(Date.now() / MINUTE) * MINUTE);
  useEffect(() => {
    const id = setInterval(() => setNow(Math.ceil(Date.now() / MINUTE) * MINUTE), 15_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** The History and events tab (DESIGN §11.1, §10.3, §12.1; S17, ADR 022). */
export function HistoryPage() {
  const t = useT();
  const [rangeId, setRangeId] = useState<HistoryRange>('7d');
  const [monitor, setMonitor] = useState<number | null>(null);
  const [note, setNote] = useState<NoteTarget | null>(null);
  const now = useMinute();
  const monitors = useMonitorList();
  const status = useMonitorsStatus();
  const list = useMemo(() => monitors.data ?? [], [monitors.data]);
  // A synthetic week (`--monitors-seed-week`) ends at its newest sample.
  const synthetic = status.data?.synthetic ?? false;
  const newest = Math.max(0, ...list.map((m) => m.last?.t ?? 0));
  const to = synthetic && newest > 0 ? Math.ceil(newest / MINUTE) * MINUTE : now;
  const from = to - HISTORY_RANGES[rangeId];
  const timeline = useTimeline(from, to);
  const names = useMemo(() => new Map(list.map((m) => [m.id, monitorName(t, m)])), [list, t]);
  const name = (id: number | null) => (id === null ? null : (names.get(id) ?? null));
  const allMonitors = list.map((m) => ({ id: m.id, name: monitorName(t, m) }));
  const request =
    (
      contents: ExportRequest['contents'],
      format: ExportRequest['format'],
      resolution?: ExportRequest['resolution'],
    ) =>
    (): ExportRequest => ({ contents, format, from, to, monitors: allMonitors, resolution });

  return (
    <Stack gap="md">
      <Group justify="space-between" align="center">
        <Group gap="md" align="center">
          <Title order={2}>{t('history-tab')}</Title>
          <SegmentedControl
            size="xs"
            value={rangeId}
            onChange={(v) => setRangeId(v as HistoryRange)}
            data={[
              { value: '24h', label: t('history-range-24h') },
              { value: '7d', label: t('history-range-7d') },
              { value: '30d', label: t('history-range-30d') },
            ]}
            aria-label={t('history-range')}
          />
          {timeline.isFetching && <Loader size="xs" />}
        </Group>
        <Group gap="xs">
          <Button
            size="xs"
            variant="default"
            leftSection={<IconNotes size={14} />}
            onClick={() => setNote({ mode: 'new', t: Date.now() })}
          >
            {t('history-note-add')}
          </Button>
          <ExportMenu
            name="history"
            label={t('history-export')}
            data={[
              { label: t('history-export-timeline-csv'), request: request('timeline', 'csv') },
              {
                label: t('history-export-timeline-ndjson'),
                request: request('timeline', 'ndjson'),
              },
              { label: t('history-export-runs-csv'), request: request('runs', 'csv') },
              { label: t('history-export-runs-ndjson'), request: request('runs', 'ndjson') },
              { label: t('history-export-runs-json'), request: request('runs', 'json') },
              {
                label: t('history-export-hours-csv'),
                request: request('monitorData', 'csv', '1h'),
              },
              {
                label: t('history-export-samples-csv'),
                request: request('monitorData', 'csv', 'raw'),
              },
              {
                label: t('history-export-samples-ndjson'),
                request: request('monitorData', 'ndjson', 'raw'),
              },
            ]}
          />
        </Group>
      </Group>
      {synthetic && (
        <Alert color="violet" variant="light" p="xs">
          {t('history-synthetic')}
        </Alert>
      )}
      {timeline.isError && (
        <Alert color="red" variant="light" p="xs">
          {errorText(t, timeline.error)}
        </Alert>
      )}
      <AvailabilityCalendar
        from={from}
        to={to}
        monitors={list}
        monitor={monitor}
        onMonitor={setMonitor}
      />
      <TimelineList
        entries={timeline.data?.entries ?? []}
        name={name}
        now={to}
        onEdit={(entry) => setNote({ mode: 'edit', entry })}
      />
      <AnnotationModal target={note} onClose={() => setNote(null)} />
    </Stack>
  );
}
