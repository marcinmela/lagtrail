import { ActionIcon, Badge, Chip, Group, Paper, Stack, Text, Timeline, Title } from '@mantine/core';
import {
  IconAlertTriangle,
  IconNote,
  IconPencil,
  IconPlayerPause,
  IconStethoscope,
  IconTrash,
  IconWorld,
} from '@tabler/icons-react';
import { useMemo, useState } from 'react';
import { useFormatDateTime, useT } from '../../i18n';
import { useShellStore } from '../../state/shellStore';
import {
  alertText,
  closedText,
  durationText,
  gapText,
  KIND_COLORS,
  kindText,
  runStateText,
} from './format';
import { useDeleteAnnotation } from './queries';
import { ENTRY_KINDS, type EntryKind, type TimelineEntry } from './types';

const ICONS: Record<EntryKind, typeof IconNote> = {
  alert: IconAlertTriangle,
  annotation: IconNote,
  gap: IconPlayerPause,
  run: IconStethoscope,
  'public-ip': IconWorld,
};

/** Longest list drawn at once; the rest is counted. */
export const MAX_SHOWN = 300;

function Entry({
  entry,
  name,
  now,
  onEdit,
}: {
  entry: TimelineEntry;
  name: (id: number | null) => string | null;
  now: number;
  onEdit: (entry: TimelineEntry) => void;
}) {
  const t = useT();
  const formatTime = useFormatDateTime();
  const navigate = useShellStore((s) => s.navigate);
  const remove = useDeleteAnnotation();
  const d = entry.data;
  const when =
    entry.end !== null && entry.end > entry.start
      ? t('history-span', {
          start: formatTime(entry.start),
          end: formatTime(entry.end),
          duration: durationText(t, entry.end - entry.start),
        })
      : formatTime(entry.start);
  let title: string;
  let body: string | null = null;
  switch (entry.kind) {
    case 'alert':
      title = t('history-alert-title', { monitor: name(entry.monitorId) ?? '–' });
      body = alertText(t, entry);
      break;
    case 'annotation':
      title = d.text ?? '';
      break;
    case 'gap':
      title = gapText(t, d.reason);
      break;
    case 'run':
      title = t('history-run-title', { state: runStateText(t, d.state) });
      body = d.mainFinding?.titleId ? t(d.mainFinding.titleId) : null;
      break;
    case 'public-ip':
      title = t('history-public-ip-title', {
        previous: d.previous ?? '',
        address: d.address ?? '',
      });
      break;
  }
  const open = entry.kind === 'alert' && entry.end === null;
  const closed = entry.kind === 'alert' ? closedText(t, d.closedBy) : null;
  return (
    <Stack gap={2}>
      <Group gap="xs" justify="space-between" wrap="nowrap">
        <Group gap="xs" wrap="nowrap">
          <Text size="sm" fw={600}>
            {title}
          </Text>
          {open && (
            <Badge size="xs" color="red">
              {t('history-alert-open', { duration: durationText(t, now - entry.start) })}
            </Badge>
          )}
        </Group>
        {entry.kind === 'annotation' && d.id !== undefined && (
          <Group gap={2} wrap="nowrap">
            <ActionIcon
              size="sm"
              variant="subtle"
              aria-label={t('history-note-edit')}
              onClick={() => onEdit(entry)}
            >
              <IconPencil size={14} />
            </ActionIcon>
            <ActionIcon
              size="sm"
              variant="subtle"
              color="red"
              aria-label={t('history-note-delete')}
              loading={remove.isPending && remove.variables === d.id}
              onClick={() => remove.mutate(d.id!)}
            >
              <IconTrash size={14} />
            </ActionIcon>
          </Group>
        )}
      </Group>
      {body && <Text size="sm">{body}</Text>}
      <Text size="xs" c="dimmed">
        {when}
        {closed && ` · ${closed}`}
      </Text>
      {entry.kind === 'alert' && d.runId !== undefined && (
        <Text
          size="xs"
          c="violet"
          style={{ cursor: 'pointer' }}
          onClick={() => navigate('diagnostics')}
        >
          {t('history-alert-run', { id: d.runId })}
        </Text>
      )}
    </Stack>
  );
}

/** The timeline of outages, network changes, alerts and notes (DESIGN §11.1), newest first. */
export function TimelineList({
  entries,
  name,
  now,
  onEdit,
}: {
  entries: readonly TimelineEntry[];
  name: (id: number | null) => string | null;
  now: number;
  onEdit: (entry: TimelineEntry) => void;
}) {
  const t = useT();
  const [kinds, setKinds] = useState<string[]>(['alert', 'annotation', 'gap', 'run', 'public-ip']);
  const shown = useMemo(
    () => entries.filter((e) => kinds.includes(e.kind)).reverse(),
    [entries, kinds],
  );
  const counts = useMemo(() => {
    const c = new Map<EntryKind, number>();
    for (const e of entries) c.set(e.kind, (c.get(e.kind) ?? 0) + 1);
    return c;
  }, [entries]);
  return (
    <Paper withBorder radius="md" p="md">
      <Stack gap="sm">
        <Title order={4}>{t('history-timeline-title')}</Title>
        <Chip.Group multiple value={kinds} onChange={setKinds}>
          <Group gap={6}>
            {ENTRY_KINDS.map((k) => (
              <Chip key={k} value={k} size="xs" color={KIND_COLORS[k]}>
                {kindText(t, k)} ({counts.get(k) ?? 0})
              </Chip>
            ))}
          </Group>
        </Chip.Group>
        {shown.length === 0 ? (
          <Text size="sm" c="dimmed">
            {t('history-timeline-empty')}
          </Text>
        ) : (
          <Timeline bulletSize={22} lineWidth={2}>
            {shown.slice(0, MAX_SHOWN).map((e) => {
              const Icon = ICONS[e.kind];
              return (
                <Timeline.Item
                  key={`${e.kind}:${e.data.eventId ?? e.data.id ?? ''}:${e.start}`}
                  bullet={<Icon size={12} />}
                  color={KIND_COLORS[e.kind]}
                >
                  <Entry entry={e} name={name} now={now} onEdit={onEdit} />
                </Timeline.Item>
              );
            })}
          </Timeline>
        )}
        {shown.length > MAX_SHOWN && (
          <Text size="xs" c="dimmed">
            {t('history-timeline-more', { count: shown.length - MAX_SHOWN })}
          </Text>
        )}
      </Stack>
    </Paper>
  );
}
