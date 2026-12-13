import { Badge, Box, Paper, Stack, Table, Text, Title, Tooltip } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import { useT } from '../../i18n';
import {
  columnSubtitle,
  columnTitle,
  ofWhole,
  percent,
  verdictColor,
  verdictLabel,
} from './labels';
import type { Column, ComparisonsView, Part } from './types';

type T = ReturnType<typeof useT>;

/** A row of the matrix: its label and the cell of one column (`null`: not measured). */
interface Row {
  labelId: string;
  cell: (t: T, c: Column) => ReactNode | null;
}

const part = (p: Part | null, f: (p: Part) => string) => (p ? f(p) : null);

const ROWS: Row[] = [
  {
    labelId: 'comparisons-row-gateway',
    cell: (_, c) =>
      c.measures.gateway
        ? [c.measures.gateway, c.measures.interface].filter(Boolean).join(' · ')
        : null,
  },
  { labelId: 'comparisons-row-first-hop', cell: (_, c) => c.measures.firstPublicHop },
  {
    labelId: 'comparisons-row-provider',
    cell: (_, c) =>
      c.measures.asn === null
        ? null
        : [`AS${c.measures.asn}`, c.measures.asName].filter(Boolean).join(' '),
  },
  { labelId: 'comparisons-row-dns-flows', cell: (_, c) => part(c.measures.dnsFlows, percent) },
  { labelId: 'comparisons-row-tcp-flows', cell: (_, c) => part(c.measures.tcpFlows, percent) },
  { labelId: 'comparisons-row-icmp-flows', cell: (_, c) => part(c.measures.icmpFlows, percent) },
  {
    labelId: 'comparisons-row-ping-targets',
    cell: (_, c) => part(c.measures.pingTargets, ofWhole),
  },
  { labelId: 'comparisons-row-system-dns', cell: (_, c) => part(c.measures.systemDns, percent) },
  {
    labelId: 'comparisons-row-dead-flows',
    cell: (t, c) => {
      const d = c.measures.deadFlows;
      if (!d) return null;
      return d.part > 0
        ? t('comparisons-dead-flows-yes', { dead: d.part, whole: d.whole })
        : t('comparisons-dead-flows-no');
    },
  },
];

function ColumnHeader({ column, restarted }: { column: Column; restarted: boolean }) {
  const t = useT();
  const subtitle = columnSubtitle(t, column, restarted);
  const warn = column.network !== 'same';
  return (
    <Stack gap={0}>
      <Text size="sm" fw={600}>
        {columnTitle(t, column)}
      </Text>
      {subtitle && (
        <Text size="xs" c={warn ? 'orange' : 'dimmed'}>
          {warn && <IconAlertTriangle size={12} style={{ verticalAlign: -2, marginRight: 2 }} />}
          {subtitle}
        </Text>
      )}
      <Text size="xs" c="dimmed">
        {t(column.changeId)}
      </Text>
    </Stack>
  );
}

/** Mockup 04, "Comparison matrix": one column per run, the same test suite in each. */
export function MatrixCard({ view }: { view: ComparisonsView }) {
  const t = useT();
  const shade = (c: Column) =>
    c.network !== 'same' ? 'var(--mantine-color-orange-light)' : undefined;
  const notMeasured = (
    <Tooltip label={t('comparisons-not-measured')}>
      <Text span c="dimmed" aria-label={t('comparisons-not-measured')}>
        —
      </Text>
    </Tooltip>
  );
  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="sm">
        <Box>
          <Title order={3} size="h5">
            {t('comparisons-matrix-title')}
          </Title>
          <Text size="xs" c="dimmed">
            {t('comparisons-matrix-subtitle')}
          </Text>
        </Box>
        <Table.ScrollContainer minWidth={560}>
          <Table aria-label={t('comparisons-matrix-title')} verticalSpacing={6}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('comparisons-row-test')}</Table.Th>
                {view.columns.map((c) => (
                  <Table.Th key={c.letter} style={{ background: shade(c) }}>
                    <ColumnHeader column={c} restarted={view.restarted} />
                  </Table.Th>
                ))}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {ROWS.map((row) => (
                <Table.Tr key={row.labelId}>
                  <Table.Th scope="row" fw={500}>
                    {t(row.labelId)}
                  </Table.Th>
                  {view.columns.map((c) => {
                    const value = row.cell(t, c);
                    return (
                      <Table.Td key={c.letter} style={{ background: shade(c) }}>
                        {value ?? notMeasured}
                      </Table.Td>
                    );
                  })}
                </Table.Tr>
              ))}
              <Table.Tr>
                <Table.Th scope="row" fw={500}>
                  {t('comparisons-row-verdict')}
                </Table.Th>
                {view.columns.map((c) => (
                  <Table.Td key={c.letter} style={{ background: shade(c) }}>
                    <Tooltip
                      label={c.mainFinding ? t(c.mainFinding.titleId) : verdictLabel(t, c.verdict)}
                    >
                      <Badge color={verdictColor(c.verdict)} variant="light">
                        {verdictLabel(t, c.verdict)}
                      </Badge>
                    </Tooltip>
                  </Table.Td>
                ))}
              </Table.Tr>
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Stack>
    </Paper>
  );
}
