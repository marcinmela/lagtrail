import {
  NumberInput,
  SegmentedControl,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import { useT } from '../../i18n';
import { ms, num, percent, statusText, verdictText } from './format';
import { useToolsStore } from './store';
import { ToolFrame } from './ToolFrame';
import type { HopVerdict, TraceProtocol, TraceResult } from './types';

/** Rounds of the MTR mode when switched on. */
const MTR_ROUNDS = 60;

function verdictColor(verdict: HopVerdict): string {
  switch (verdict) {
    case 'lossy':
      return 'red';
    case 'destination':
      return 'teal';
    case 'responding':
      return 'dimmed';
    default:
      return 'yellow';
  }
}

function HopTable({ result }: { result: TraceResult }) {
  const t = useT();
  return (
    <Stack gap={4}>
      <Text size="sm">
        {t('tools-trace-rounds', { rounds: result.rounds, planned: result.plannedRounds })}
        {' · '}
        {result.destinationTtl !== null
          ? t('tools-trace-reached', { ttl: result.destinationTtl })
          : t('tools-trace-not-reached')}
        {result.destinationLoss !== null && result.destinationLoss > 0 && (
          <>
            {' '}
            {t('tools-trace-loss', { loss: result.destinationLoss })}
            {result.lossFromTtl !== null && (
              <> {t('tools-trace-loss-from', { ttl: result.lossFromTtl })}</>
            )}
          </>
        )}
      </Text>
      {result.stopped && <Text size="sm">{statusText(t, result.stopped)}</Text>}
      <Table striped aria-label={t('tools-trace')} fz="sm">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t('tools-col-ttl')}</Table.Th>
            <Table.Th>{t('tools-col-router')}</Table.Th>
            <Table.Th>{t('tools-col-missing')}</Table.Th>
            <Table.Th>{t('tools-col-last')}</Table.Th>
            <Table.Th>{t('tools-summary-avg')}</Table.Th>
            <Table.Th>{t('tools-summary-min')}</Table.Th>
            <Table.Th>{t('tools-summary-max')}</Table.Th>
            <Table.Th>{t('tools-summary-stdev')}</Table.Th>
            <Table.Th>{t('tools-col-verdict')}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {result.hops.map((h) => (
            <Table.Tr key={h.ttl}>
              <Table.Td>{h.ttl}</Table.Td>
              <Table.Td>
                {h.responders.length > 0 ? h.responders.join(', ') : t('tools-trace-silent')}
              </Table.Td>
              <Table.Td>{percent(t, h.missing)}</Table.Td>
              <Table.Td>{ms(t, h.lastMs)}</Table.Td>
              <Table.Td>{ms(t, h.avgMs)}</Table.Td>
              <Table.Td>{ms(t, h.minMs)}</Table.Td>
              <Table.Td>{ms(t, h.maxMs)}</Table.Td>
              <Table.Td>{ms(t, h.stdevMs)}</Table.Td>
              <Table.Td>
                {/* Plain text, not a badge: the longer verdicts must wrap, not be cut. */}
                <Text size="sm" c={verdictColor(h.verdict)}>
                  {verdictText(t, h.verdict)}
                </Text>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Stack>
  );
}

export function TraceTool() {
  const t = useT();
  const form = useToolsStore((s) => s.forms.trace);
  const edit = useToolsStore((s) => s.edit);
  const mtr = form.rounds > 3;
  return (
    <ToolFrame
      tool="trace"
      help={t('tools-trace-help')}
      result={(run) => run.result?.tool === 'trace' && <HopTable result={run.result} />}
    >
      <TextInput
        label={t('tools-field-target')}
        placeholder={t('tools-field-target-placeholder')}
        value={form.target}
        onChange={(e) => edit('trace', { target: e.currentTarget.value })}
        required
        w={240}
      />
      <Select
        label={t('tools-field-protocol')}
        value={form.protocol}
        data={[
          { value: 'icmp', label: t('tools-protocol-icmp') },
          { value: 'udp', label: t('tools-protocol-udp') },
          { value: 'tcp', label: t('tools-protocol-tcp') },
        ]}
        onChange={(v) => {
          if (!v) return;
          const protocol = v as TraceProtocol;
          edit('trace', { protocol, port: protocol === 'tcp' ? 443 : 33434 });
        }}
        allowDeselect={false}
        w={100}
      />
      {form.protocol !== 'icmp' && (
        <NumberInput
          label={t('tools-field-port')}
          value={form.port}
          min={1}
          max={65535}
          onChange={(v) => edit('trace', { port: num(v, form.port) })}
          w={100}
        />
      )}
      <NumberInput
        label={t('tools-field-max-hops')}
        value={form.maxHops}
        min={1}
        max={64}
        onChange={(v) => edit('trace', { maxHops: num(v, form.maxHops) })}
        w={100}
      />
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          {t('tools-field-mode')}
        </Text>
        <SegmentedControl
          value={mtr ? 'mtr' : 'traceroute'}
          data={[
            { value: 'traceroute', label: t('tools-mode-traceroute') },
            { value: 'mtr', label: t('tools-mode-mtr') },
          ]}
          onChange={(v) => edit('trace', { rounds: v === 'mtr' ? MTR_ROUNDS : 3 })}
        />
      </Stack>
      {mtr && (
        <NumberInput
          label={t('tools-field-rounds')}
          value={form.rounds}
          min={4}
          max={3600}
          onChange={(v) => edit('trace', { rounds: num(v, form.rounds) })}
          w={100}
        />
      )}
    </ToolFrame>
  );
}
