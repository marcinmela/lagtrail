import { Alert, NumberInput, SimpleGrid, Stack, Table, Text, TextInput } from '@mantine/core';
import { useT } from '../../i18n';
import { ms, num, sampleText } from './format';
import { useToolsStore } from './store';
import { ToolFrame } from './ToolFrame';
import type { Sample, Summary, TcpResult } from './types';

/** Rows shown in a sample table (the copy has every kept sample). */
const SHOWN = 20;

export function SummaryGrid({ summary }: { summary: Summary }) {
  const t = useT();
  const cells: [string, string][] = [
    [t('tools-summary-sent'), String(summary.sent)],
    [t('tools-summary-answered'), String(summary.answered)],
    [t('tools-summary-lost'), String(summary.lost)],
    [t('tools-summary-late'), String(summary.late)],
    [t('tools-summary-errors'), String(summary.errors)],
    [t('tools-summary-not-measured'), String(summary.notMeasured)],
    [t('tools-summary-min'), ms(t, summary.minMs)],
    [t('tools-summary-avg'), ms(t, summary.avgMs)],
    [t('tools-summary-max'), ms(t, summary.maxMs)],
    [t('tools-summary-stdev'), ms(t, summary.stdevMs)],
    [t('tools-summary-jitter'), ms(t, summary.jitterMs)],
  ];
  return (
    <SimpleGrid cols={{ base: 3, sm: 6 }} spacing="xs" verticalSpacing="xs">
      {cells.map(([label, value]) => (
        <div key={label}>
          <Text size="xs" c="dimmed">
            {label}
          </Text>
          <Text size="sm" fw={500}>
            {value}
          </Text>
        </div>
      ))}
    </SimpleGrid>
  );
}

function SampleTable({ samples, label }: { samples: Sample[]; label: string }) {
  const t = useT();
  const shown = samples.slice(-SHOWN).reverse();
  return (
    <Stack gap={4}>
      {samples.length > SHOWN && (
        <Text size="xs" c="dimmed">
          {t('tools-samples-recent', { shown: SHOWN, total: samples.length })}
        </Text>
      )}
      <Table striped aria-label={label} fz="sm">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t('tools-col-seq')}</Table.Th>
            <Table.Th>{t('tools-col-from')}</Table.Th>
            <Table.Th>{t('tools-col-result')}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {shown.map((s) => (
            <Table.Tr key={s.seq}>
              <Table.Td>{s.seq}</Table.Td>
              <Table.Td>{s.from ?? t('tools-none')}</Table.Td>
              <Table.Td>{sampleText(t, s)}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Stack>
  );
}

export function PingTool() {
  const t = useT();
  const form = useToolsStore((s) => s.forms.ping);
  const edit = useToolsStore((s) => s.edit);
  return (
    <ToolFrame
      tool="ping"
      help={t('tools-ping-help')}
      result={(run) =>
        run.result?.tool === 'ping' && (
          <Stack gap="sm">
            <SummaryGrid summary={run.result.summary} />
            <SampleTable samples={run.result.samples} label={t('tools-ping')} />
          </Stack>
        )
      }
    >
      <TextInput
        label={t('tools-field-target')}
        placeholder={t('tools-field-target-placeholder')}
        value={form.target}
        onChange={(e) => edit('ping', { target: e.currentTarget.value })}
        required
        w={240}
      />
      <NumberInput
        label={t('tools-field-count')}
        value={form.count}
        min={1}
        max={3600}
        onChange={(v) => edit('ping', { count: num(v, form.count) })}
        w={100}
      />
      <NumberInput
        label={t('tools-field-interval')}
        value={form.intervalMs}
        min={200}
        max={60000}
        step={100}
        onChange={(v) => edit('ping', { intervalMs: num(v, form.intervalMs) })}
        w={120}
      />
      <NumberInput
        label={t('tools-field-timeout')}
        value={form.timeoutMs}
        min={100}
        max={10000}
        step={100}
        onChange={(v) => edit('ping', { timeoutMs: num(v, form.timeoutMs) })}
        w={120}
      />
      <NumberInput
        label={t('tools-field-payload')}
        value={form.payload}
        min={0}
        max={1400}
        onChange={(v) => edit('ping', { payload: num(v, form.payload) })}
        w={120}
      />
    </ToolFrame>
  );
}

/** Open, closed or filtered, from the attempts. */
function TcpVerdict({ result }: { result: TcpResult }) {
  const t = useT();
  const s = result.summary;
  if (s.sent === 0) return null;
  const refused = result.samples.filter(
    (x) => x.status === 'error' && x.detail.code === 'connection_refused',
  ).length;
  const [color, text] =
    s.answered === s.sent
      ? ['teal', t('tools-tcp-open')]
      : refused === s.sent
        ? ['orange', t('tools-tcp-closed')]
        : s.lost + s.late === s.sent
          ? ['orange', t('tools-tcp-filtered')]
          : ['yellow', t('tools-tcp-mixed')];
  return (
    <Alert color={color} variant="light">
      {text}
    </Alert>
  );
}

export function TcpTool() {
  const t = useT();
  const form = useToolsStore((s) => s.forms.tcp);
  const edit = useToolsStore((s) => s.edit);
  return (
    <ToolFrame
      tool="tcp"
      help={t('tools-tcp-help')}
      result={(run) =>
        run.result?.tool === 'tcp' && (
          <Stack gap="sm">
            <TcpVerdict result={run.result} />
            <SummaryGrid summary={run.result.summary} />
            <SampleTable samples={run.result.samples} label={t('tools-tcp')} />
          </Stack>
        )
      }
    >
      <TextInput
        label={t('tools-field-target')}
        placeholder={t('tools-field-target-placeholder')}
        value={form.target}
        onChange={(e) => edit('tcp', { target: e.currentTarget.value })}
        required
        w={240}
      />
      <NumberInput
        label={t('tools-field-port')}
        value={form.port}
        min={1}
        max={65535}
        onChange={(v) => edit('tcp', { port: num(v, form.port) })}
        w={100}
      />
      <NumberInput
        label={t('tools-field-count')}
        value={form.count}
        min={1}
        max={100}
        onChange={(v) => edit('tcp', { count: num(v, form.count) })}
        w={100}
      />
      <NumberInput
        label={t('tools-field-timeout')}
        value={form.timeoutMs}
        min={100}
        max={10000}
        step={100}
        onChange={(v) => edit('tcp', { timeoutMs: num(v, form.timeoutMs) })}
        w={120}
      />
    </ToolFrame>
  );
}
