import {
  Alert,
  Badge,
  Box,
  Button,
  Collapse,
  Group,
  List,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { IconChevronDown, IconChevronRight } from '@tabler/icons-react';
import { useId, useState } from 'react';
import { errorText } from '../../api';
import { useT } from '../../i18n';
import { useStartFromRun } from '../comparisons/queries';
import type { Change } from '../comparisons/types';
import { levelColor } from './labels';
import type { DiagnosticsView, FindingView, NextStep } from './types';

type Args = DiagnosticsView['args'];

function LevelBadge({ finding }: { finding: FindingView }) {
  const t = useT();
  // Only a problem or its location is coloured by its level: a note is not a fault.
  const color =
    finding.kind === 'healthy'
      ? 'green'
      : finding.kind === 'problem' || finding.kind === 'location'
        ? levelColor(finding.level)
        : 'gray';
  return (
    <Badge size="sm" variant="light" color={color}>
      {t(finding.levelId)}
    </Badge>
  );
}

/** "Why do we think so?" (DESIGN §8.3): the facts behind a finding, folded by default. */
export function Why({ finding }: { finding: FindingView }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const id = useId();
  if (finding.evidence.length === 0) return null;
  return (
    <Box>
      <Button
        variant="subtle"
        size="compact-xs"
        px={0}
        aria-expanded={open}
        aria-controls={id}
        leftSection={open ? <IconChevronDown size={14} /> : <IconChevronRight size={14} />}
        onClick={() => setOpen((o) => !o)}
      >
        {t('diagnostics-why')}
      </Button>
      <Collapse expanded={open} id={id}>
        <List size="sm" spacing={2} mt={4} aria-label={t('diagnostics-why')}>
          {finding.evidence.map((e) => (
            <List.Item key={e.factId}>{t(e.factId, { value: e.value })}</List.Item>
          ))}
        </List>
      </Collapse>
    </Box>
  );
}

/** A finding below the main one: a location, another problem or a note. */
function FindingLine({ finding, args }: { finding: FindingView; args: Args }) {
  const t = useT();
  const limit = finding.level === 'cannot_determine';
  return (
    <Stack gap={2}>
      <Group gap="xs">
        <Text size="sm" fw={600} c={limit ? 'red' : undefined}>
          {t(finding.titleId, args)}
        </Text>
        <LevelBadge finding={finding} />
      </Group>
      <Text size="sm" c="dimmed">
        {t(finding.detailId, args)}
      </Text>
      <Why finding={finding} />
    </Stack>
  );
}

/** Mockup 02: the main finding, where it sits, what it clears and why we think so. */
export function MainFindingCard({ view }: { view: DiagnosticsView }) {
  const t = useT();
  const main = view.main;
  const border =
    main?.kind === 'problem'
      ? 'var(--mantine-color-red-6)'
      : main?.kind === 'healthy'
        ? 'var(--mantine-color-green-6)'
        : undefined;
  return (
    <Paper
      withBorder
      p="md"
      radius="md"
      id="diagnostics-section-finding"
      style={border ? { borderColor: border, borderWidth: 2 } : undefined}
      aria-labelledby="diagnostics-main-title"
      component="section"
    >
      <Stack gap="sm">
        <Group gap="sm">
          <Title order={3} size="h5" id="diagnostics-main-title">
            {t('diagnostics-main-title')}
          </Title>
          {main && <LevelBadge finding={main} />}
        </Group>
        {main ? (
          <>
            <Text fw={600}>{t(main.titleId, view.args)}</Text>
            <Text size="sm">{t(main.detailId, view.args)}</Text>
            {main.suspectIds.length > 0 && (
              <Text size="sm">
                {t('diagnostics-main-suspects', {
                  segments: main.suspectIds.map((id) => t(id)).join(', '),
                })}
              </Text>
            )}
            {main.clearedIds.length > 0 && (
              <Text size="sm">
                {t('diagnostics-main-cleared', {
                  segments: main.clearedIds.map((id) => t(id)).join(', '),
                })}
              </Text>
            )}
            <Why finding={main} />
            {view.locations.length > 0 && (
              <Stack gap="sm" mt="xs">
                {view.locations.map((f) => (
                  <FindingLine key={f.id} finding={f} args={view.args} />
                ))}
              </Stack>
            )}
          </>
        ) : (
          <Text size="sm" c="dimmed">
            {t('diagnostics-main-none')}
          </Text>
        )}
      </Stack>
    </Paper>
  );
}

/** The guided experiment (S18) behind a next step. "Try a cable" over a cable is Wi-Fi. */
function experimentChange(next: NextStep, view: DiagnosticsView): Change | null {
  switch (next.next) {
    case 'try_cable':
      return view.interface?.kind === 'ethernet' ? 'to_wifi' : 'to_cable';
    case 'restart_router':
      return 'router_restart';
    case 'bypass_router':
      return 'bypass_router';
    case 'try_other_network':
      return 'other_network';
    default:
      return null;
  }
}

/** Mockup 02 "Suggested experiments": the next steps, most information for least effort. */
export function NextStepsCard({ view }: { view: DiagnosticsView }) {
  const t = useT();
  const start = useStartFromRun();
  if (view.nextSteps.length === 0) return null;
  // An experiment starts from this run; the demo opens the Comparisons demo.
  const name = view.main ? t(view.main.titleId) : t('diagnostics-tab');
  return (
    <Paper withBorder p="md" radius="md" id="diagnostics-section-next">
      <Stack gap="sm">
        <Group justify="space-between">
          <Title order={3} size="h5">
            {t('diagnostics-next-title')}
          </Title>
          <Text size="xs" c="dimmed">
            {t('diagnostics-next-order')}
          </Text>
        </Group>
        <Box component="ol" m={0} p={0} aria-label={t('diagnostics-next-title')}>
          {view.nextSteps.map((n, i) => (
            <Box
              component="li"
              key={n.next}
              py={6}
              style={{
                listStyle: 'none',
                display: 'flex',
                gap: 12,
                alignItems: 'center',
                borderTop: i ? '1px solid var(--mantine-color-default-border)' : undefined,
              }}
            >
              <Text size="sm" fw={600} w={20}>
                {i + 1}.
              </Text>
              <Box style={{ flex: 1 }}>
                <Text size="sm">{t(n.textId)}</Text>
                {n.experiment && (
                  <Text size="xs" c="dimmed">
                    {t('diagnostics-next-experiment')}
                  </Text>
                )}
              </Box>
              {n.experiment && experimentChange(n, view) && (
                <Button
                  size="xs"
                  variant="default"
                  loading={start.isPending && start.variables.change === experimentChange(n, view)}
                  onClick={() => {
                    const change = experimentChange(n, view);
                    if (change) start.mutate({ runId: view.runId, change, name });
                  }}
                >
                  {t('diagnostics-next-start')}
                </Button>
              )}
            </Box>
          ))}
        </Box>
        {start.isError && (
          <Alert color="red" role="alert" p="xs">
            {errorText(t, start.error)}
          </Alert>
        )}
      </Stack>
    </Paper>
  );
}

/** Other problems, and observations that are not faults (DESIGN §8.4). */
export function OtherFindingsCard({ view }: { view: DiagnosticsView }) {
  const t = useT();
  if (view.problems.length === 0 && view.notes.length === 0) return null;
  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="md">
        {view.problems.length > 0 && (
          <Stack gap="sm">
            <Title order={3} size="h5">
              {t('diagnostics-other-problems')}
            </Title>
            {view.problems.map((f) => (
              <FindingLine key={f.id} finding={f} args={view.args} />
            ))}
          </Stack>
        )}
        {view.notes.length > 0 && (
          <Stack gap="sm">
            <Title order={3} size="h5">
              {t('diagnostics-notes-title')}
            </Title>
            {view.notes.map((f) => (
              <FindingLine key={f.id} finding={f} args={view.args} />
            ))}
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}
