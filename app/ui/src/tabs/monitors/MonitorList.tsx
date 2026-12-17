import { Badge, Button, Group, Menu, Paper, Stack, Table, Text, Title } from '@mantine/core';
import { IconChevronDown, IconPlus } from '@tabler/icons-react';
import { useMemo } from 'react';
import { useT } from '../../i18n';
import {
  intervalText,
  kindLabel,
  monitorName,
  monitorState,
  sizeText,
  stateText,
  STATE_COLORS,
  templateName,
} from './format';
import { REFRESH_MS, useAlertRules, useSeries } from './queries';
import { Sparkline } from './Sparkline';
import { useMonitorsStore } from './store';
import type { MonitorsStatus, MonitorView, TemplateId } from './types';

const HOUR = 3_600_000;
const TEMPLATE_IDS: TemplateId[] = [
  'basic',
  'gaming',
  'remoteWork',
  'ispComplaint',
  'dnsProtocols',
];

/** The list of monitors with their state and the last hour (mockup 03, left). */
export function MonitorList({
  monitors,
  status,
  anchor,
  onTemplate,
}: {
  monitors: readonly MonitorView[];
  status: MonitorsStatus | undefined;
  /** "Now" (or the newest synthetic sample), rounded to the minute. */
  anchor: number;
  onTemplate: (id: TemplateId) => void;
}) {
  const t = useT();
  const selected = useMonitorsStore((s) => s.selected);
  const select = useMonitorsStore((s) => s.select);
  const edit = useMonitorsStore((s) => s.edit);
  const from = anchor - HOUR;
  const requests = useMemo(
    () => monitors.map((m) => ({ id: m.id, from, to: anchor, resolution: '1m' as const })),
    [monitors, from, anchor],
  );
  const sparks = useSeries(requests, REFRESH_MS);
  const rules = useAlertRules().data ?? [];

  return (
    <Paper withBorder radius="md" p="md">
      <Stack gap="sm">
        <Group justify="space-between">
          <Title order={4}>{t('monitors-list-title')}</Title>
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <Button
                size="xs"
                variant="subtle"
                leftSection={<IconPlus size={14} />}
                rightSection={<IconChevronDown size={14} />}
              >
                {t('monitors-add')}
              </Button>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Item onClick={() => edit({ mode: 'new' })}>{t('monitors-add-empty')}</Menu.Item>
              <Menu.Divider />
              <Menu.Label>{t('monitors-add-template')}</Menu.Label>
              {TEMPLATE_IDS.map((id) => (
                <Menu.Item key={id} onClick={() => onTemplate(id)}>
                  {templateName(t, id)}
                </Menu.Item>
              ))}
            </Menu.Dropdown>
          </Menu>
        </Group>
        {monitors.length === 0 ? (
          <Text c="dimmed" size="sm">
            {t('monitors-list-empty')}
          </Text>
        ) : (
          <Table.ScrollContainer minWidth={380} type="native">
            <Table highlightOnHover verticalSpacing={6} horizontalSpacing={6} fz="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t('monitors-column-name')}</Table.Th>
                  <Table.Th>{t('monitors-column-type')}</Table.Th>
                  <Table.Th>{t('monitors-column-every')}</Table.Th>
                  <Table.Th>{t('monitors-column-state')}</Table.Th>
                  <Table.Th style={{ whiteSpace: 'nowrap' }}>
                    {t('monitors-column-last-hour')}
                  </Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {monitors.map((m, i) => {
                  const own = sparks.data[i];
                  const spark = own?.id === m.id ? own.series : undefined;
                  const state = monitorState(m, spark, anchor, rules);
                  const name = monitorName(t, m);
                  const isSelected = m.id === selected;
                  return (
                    <Table.Tr
                      key={m.id}
                      onClick={() => select(m.id)}
                      aria-selected={isSelected}
                      style={{ cursor: 'pointer' }}
                      bg={isSelected ? 'var(--mantine-primary-color-light)' : undefined}
                    >
                      <Table.Td fw={isSelected ? 600 : undefined} maw={120} title={name}>
                        <Text inherit truncate="end">
                          {name}
                        </Text>
                      </Table.Td>
                      <Table.Td c="dimmed" style={{ whiteSpace: 'nowrap' }}>
                        {kindLabel(t, m.config)}
                      </Table.Td>
                      <Table.Td c="dimmed" style={{ whiteSpace: 'nowrap' }}>
                        {intervalText(t, m.intervalMs)}
                      </Table.Td>
                      <Table.Td>
                        <Badge
                          color={STATE_COLORS[state]}
                          variant="light"
                          size="sm"
                          styles={{ label: { overflow: 'visible' } }}
                        >
                          {stateText(t, state)}
                        </Badge>
                      </Table.Td>
                      <Table.Td>
                        {m.enabled && (
                          <Sparkline
                            series={spark}
                            from={from}
                            to={anchor}
                            tone={
                              state === 'warn'
                                ? 'warn'
                                : state === 'down' || state === 'alert'
                                  ? 'down'
                                  : 'ok'
                            }
                            label={t('monitors-sparkline', { name })}
                            width={60}
                          />
                        )}
                      </Table.Td>
                    </Table.Tr>
                  );
                })}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        )}
        {status && (
          <Stack gap={2} mt="xs">
            <Text size="xs" c="dimmed">
              {t('monitors-budget', {
                used: Math.round(status.packetsPerSecond * 10) / 10,
                limit: status.budgetPacketsPerSecond,
              })}
            </Text>
            <Text size="xs" c="dimmed">
              {t('monitors-database', { size: sizeText(t, status.storage.bytes) })}
            </Text>
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}
