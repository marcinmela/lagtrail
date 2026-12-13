import { Badge, Box, Group, Paper, SegmentedControl, Stack, Text, Title } from '@mantine/core';
import { useState } from 'react';
import { useT } from '../../i18n';
import { attemptColor, attemptLabel, groupVerdictLabel, protocolLabel } from './labels';
import type { Attempt, FlowGroup, FlowRow, FlowTest } from './types';

const CELL = 13;
const LEGEND: Attempt[] = ['answered', 'lost', 'late', 'rejected', 'not_measured'];

function Cell({ attempt, label }: { attempt: Attempt; label: string }) {
  return (
    <Box
      title={label}
      w={CELL}
      h={CELL - 1}
      style={{
        borderRadius: 2,
        background: attemptColor(attempt),
        // Not measured is an outline, so it never reads as loss (DESIGN §5.3).
        outline: attempt === 'not_measured' ? '1px dashed var(--mantine-color-gray-6)' : undefined,
      }}
    />
  );
}

function Row({
  flow,
  group,
  showTarget,
}: {
  flow: FlowRow;
  group: FlowGroup;
  showTarget: boolean;
}) {
  const t = useT();
  const answered = flow.attempts.filter((a) => a === 'answered' || a === 'late').length;
  const name = showTarget
    ? t('diagnostics-flow-row-target', { port: String(flow.sourcePort), target: flow.target })
    : String(flow.sourcePort);
  const label = t('diagnostics-flow-row', {
    flow: name,
    answered,
    attempts: flow.attempts.length,
  });
  return (
    <Box
      role="listitem"
      aria-label={label}
      style={{ display: 'flex', alignItems: 'center', gap: 6 }}
    >
      <Text
        aria-hidden
        size="9px"
        c="dimmed"
        ta="end"
        w={showTarget ? 104 : 40}
        style={{ fontVariantNumeric: 'tabular-nums', flex: 'none' }}
      >
        {name}
      </Text>
      <Box style={{ display: 'flex', gap: 2 }}>
        {Array.from({ length: group.repetitions }, (_, i) => {
          const attempt = flow.attempts[i] ?? 'not_measured';
          return <Cell key={i} attempt={attempt} label={attemptLabel(t, attempt)} />;
        })}
      </Box>
    </Box>
  );
}

function Heatmap({ group }: { group: FlowGroup }) {
  const t = useT();
  const showTarget = group.targets.length > 1;
  return (
    <Box
      role="list"
      aria-label={t('diagnostics-flow-heatmap', { protocol: protocolLabel(t, group) })}
      style={{ display: 'flex', flexDirection: 'column', gap: 2 }}
    >
      {group.flows.map((flow, i) => (
        <Row key={`${flow.sourcePort}-${i}`} flow={flow} group={group} showTarget={showTarget} />
      ))}
    </Box>
  );
}

function Legend() {
  const t = useT();
  return (
    <Group gap="sm" aria-hidden>
      {LEGEND.map((a) => (
        <Group key={a} gap={4} wrap="nowrap">
          <Cell attempt={a} label={attemptLabel(t, a)} />
          <Text size="xs" c="dimmed">
            {attemptLabel(t, a)}
          </Text>
        </Group>
      ))}
    </Group>
  );
}

/** Mockup 02: the flow test (D3) as a heat map, one row per flow, one cell per attempt. */
export function FlowTestCard({ flowTest }: { flowTest: FlowTest | null }) {
  const t = useT();
  const [picked, setPicked] = useState<number | null>(null);

  if (!flowTest || flowTest.groups.length === 0) {
    return (
      <Paper withBorder p="md" radius="md" id="diagnostics-section-flow" h="100%">
        <Title order={3} size="h5" mb="sm">
          {t('diagnostics-flow-title')}
        </Title>
        <Text size="sm" c="dimmed">
          {t('diagnostics-flow-none')}
        </Text>
      </Paper>
    );
  }

  const index = Math.min(picked ?? flowTest.initial, flowTest.groups.length - 1);
  const group = flowTest.groups[index] ?? flowTest.groups[0];
  if (!group) return null;
  const { stats } = group;
  return (
    <Paper withBorder p="md" radius="md" id="diagnostics-section-flow" h="100%">
      <Stack gap="sm">
        <Group justify="space-between" align="baseline" wrap="nowrap">
          <Title order={3} size="h5">
            {t('diagnostics-flow-title')}
          </Title>
          <Text size="xs" c="dimmed" ta="end">
            {t('diagnostics-flow-subtitle', {
              targets: group.targets.join(', '),
              protocol: protocolLabel(t, group),
              flows: group.flows.length,
              repetitions: group.repetitions,
            })}
          </Text>
        </Group>
        {flowTest.groups.length > 1 && (
          <SegmentedControl
            size="xs"
            fullWidth
            aria-label={t('diagnostics-flow-group')}
            value={String(index)}
            onChange={(v) => setPicked(Number(v))}
            data={flowTest.groups.map((g, i) => ({ value: String(i), label: protocolLabel(t, g) }))}
          />
        )}
        <Group gap="xs">
          <Badge
            size="sm"
            variant="light"
            color={stats.verdict === 'flow_dependent' ? 'red' : 'gray'}
          >
            {groupVerdictLabel(t, stats.verdict)}
          </Badge>
        </Group>
        <Heatmap group={group} />
        <Legend />
        <Stack gap={2}>
          <Text size="xs" fw={600}>
            {t('diagnostics-flow-dead', {
              dead: stats.dead,
              flows: stats.flows,
              consistent: stats.alive + stats.dead,
            })}
          </Text>
          {stats.pValue && (
            <Text size="xs" c="dimmed">
              {t('diagnostics-flow-p-value', { p: stats.pValue })}
            </Text>
          )}
          {flowTest.groups.length > 1 && (
            <Text size="xs" c="dimmed">
              {t('diagnostics-flow-overall', {
                dead: flowTest.overall.dead,
                flows: flowTest.overall.flows,
                groups: flowTest.flowDependentGroups,
                total: flowTest.groups.length,
              })}
            </Text>
          )}
          {flowTest.cancelled && (
            <Text size="xs" c="orange">
              {t('diagnostics-flow-cancelled')}
            </Text>
          )}
        </Stack>
      </Stack>
    </Paper>
  );
}
