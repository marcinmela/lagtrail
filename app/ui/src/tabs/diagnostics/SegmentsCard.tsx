import { Alert, Badge, Box, Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { IconAlertTriangle } from '@tabler/icons-react';
import { useT } from '../../i18n';
import { useOpenSettings } from '../../state/queries';
import { levelColor, segmentLabel } from './labels';
import type { DiagnosticsView, FindingView, SegmentRow } from './types';

function dotColor(row: SegmentRow): string {
  switch (row.status) {
    case 'suspect':
      return `var(--mantine-color-${levelColor(row.level)}-6)`;
    case 'cleared':
      return 'var(--mantine-color-teal-6)';
    case 'not_implicated':
      return 'var(--mantine-color-gray-5)';
  }
}

function Row({ row, args }: { row: SegmentRow; args: DiagnosticsView['args'] }) {
  const t = useT();
  const finding = row.findingTitleId ? t(row.findingTitleId, args) : '';
  const status =
    row.status === 'suspect'
      ? t('diagnostics-segment-suspect', { finding })
      : row.status === 'cleared'
        ? t('diagnostics-segment-cleared', { finding })
        : t('diagnostics-segment-not-implicated');
  return (
    <Box
      component="li"
      py={8}
      style={{
        listStyle: 'none',
        display: 'grid',
        gridTemplateColumns: '14px minmax(120px, 1fr) minmax(0, 1.6fr) auto',
        alignItems: 'center',
        gap: 10,
        borderTop: '1px solid var(--mantine-color-default-border)',
      }}
    >
      <Box aria-hidden w={12} h={12} style={{ borderRadius: '50%', background: dotColor(row) }} />
      <Text size="sm" fw={600}>
        {segmentLabel(t, row.segment)}
      </Text>
      <Text size="sm" c={row.status === 'not_implicated' ? 'dimmed' : undefined}>
        {status}
      </Text>
      {row.levelId ? (
        <Badge
          size="sm"
          variant="light"
          color={row.status === 'suspect' ? levelColor(row.level) : 'gray'}
        >
          {t(row.levelId)}
        </Badge>
      ) : (
        <span />
      )}
    </Box>
  );
}

/** A warning about the measurement itself (DESIGN §8.4), such as the Local Network block. */
function MeasurementWarning({
  finding,
  demo,
  args,
}: {
  finding: FindingView;
  demo: boolean;
  args: DiagnosticsView['args'];
}) {
  const t = useT();
  const openSettings = useOpenSettings();
  const grant = finding.next.some((n) => n.next === 'grant_local_network');
  return (
    <Alert
      color="yellow"
      icon={<IconAlertTriangle size={18} />}
      title={t('diagnostics-warning-title', { title: t(finding.titleId, args) })}
    >
      <Stack gap="xs">
        <Text size="sm">{t(finding.detailId, args)}</Text>
        {grant && !demo && (
          <Group>
            <Button
              size="xs"
              variant="default"
              loading={openSettings.isPending}
              onClick={() => openSettings.mutate('local-network')}
            >
              {t('diagnostics-open-local-network-settings')}
            </Button>
          </Group>
        )}
      </Stack>
    </Alert>
  );
}

/** Mockup 02: the path, segment by segment, with the evidence level of what blames each. */
export function SegmentsCard({ view }: { view: DiagnosticsView }) {
  const t = useT();
  return (
    <Paper withBorder p="md" radius="md" id="diagnostics-section-segments" h="100%">
      <Stack gap="sm">
        <Group justify="space-between">
          <Title order={3} size="h5">
            {t('diagnostics-segments-title')}
          </Title>
          <Text size="xs" c="dimmed">
            {t('diagnostics-segments-level')}
          </Text>
        </Group>
        <Box component="ul" aria-label={t('diagnostics-segments-title')} m={0} p={0}>
          {view.segments.map((row) => (
            <Row key={row.segment} row={row} args={view.args} />
          ))}
        </Box>
        {view.warnings.map((w) => (
          <MeasurementWarning key={w.id} finding={w} demo={view.demo} args={view.args} />
        ))}
      </Stack>
    </Paper>
  );
}
