import { Alert, Badge, Box, Button, Group, Loader, Paper, Stack, Text, Title } from '@mantine/core';
import { IconAlertTriangle, IconArchive, IconPlayerPlay } from '@tabler/icons-react';
import { useEffect, useRef, useState } from 'react';
import { comparisonsError } from './errors';
import { ScanProgress } from '../../components/ScanProgress';
import { useT, useTAttr } from '../../i18n';
import { useScanStore } from '../../state/scanStore';
import { evidenceBeforeRestart } from './evidence';
import { linkLabel } from './labels';
import { useCommand } from './queries';
import type { Change, CheckView, ComparisonsView, ExperimentId, StepView } from './types';

/** DESIGN §9.2 "Save evidence": before a change that wipes the state (a router restart). */
export function EvidenceAlert({
  view,
  onRunNow,
}: {
  view: ComparisonsView;
  onRunNow?: () => void;
}) {
  const t = useT();
  // The time the advice was first shown; a restart is a matter of minutes.
  const [now] = useState(() => Date.now());
  const evidence = evidenceBeforeRestart(view, now);
  return (
    <Alert color="yellow" icon={<IconArchive size={18} />} title={t('comparisons-evidence-title')}>
      <Stack gap={6}>
        <Text size="sm">{t('comparisons-evidence-body')}</Text>
        {evidence.kind === 'saved' && (
          <Text size="sm">{t('comparisons-evidence-saved', { run: evidence.letter })}</Text>
        )}
        {evidence.kind === 'stale' && (
          <Text size="sm">{t('comparisons-evidence-stale', { run: evidence.letter })}</Text>
        )}
        {evidence.kind === 'none' && <Text size="sm">{t('comparisons-evidence-none')}</Text>}
        {evidence.kind === 'stale' && onRunNow && (
          <Group>
            <Button size="xs" variant="light" onClick={onRunNow}>
              {t('comparisons-evidence-run-now')}
            </Button>
          </Group>
        )}
      </Stack>
    </Alert>
  );
}

function checkLines(t: ReturnType<typeof useT>, check: CheckView, home: string): string[] {
  const lines = [];
  switch (check.relation) {
    case 'same':
      lines.push(t('comparisons-check-same', { run: home }));
      break;
    case 'different':
      lines.push(t('comparisons-check-different', { gateway: check.gateway ?? '—' }));
      break;
    case 'unknown':
      lines.push(t('comparisons-check-unknown'));
      break;
  }
  if (check.interface) {
    lines.push(
      t('comparisons-check-interface', {
        link: linkLabel(t, check.interfaceKind),
        name: check.interface,
      }),
    );
  }
  return lines;
}

function mismatchText(t: ReturnType<typeof useT>, check: CheckView, want: Change): string[] {
  const lines = [];
  if (!check.networkOk) {
    if (check.gateway === null) lines.push(t('comparisons-check-no-network'));
    else if (check.expect === 'different_network')
      lines.push(t('comparisons-check-expected-different'));
    else lines.push(t('comparisons-check-expected-same'));
  }
  if (!check.interfaceOk) {
    const link = linkLabel(t, want === 'to_cable' ? 'ethernet' : 'wifi');
    lines.push(t('comparisons-check-expected-interface', { link }));
  }
  return lines;
}

/** The step in progress: instructions, waiting for the change, the check, the run. */
export function StepCard({ view, step }: { view: ComparisonsView; step: StepView }) {
  const t = useT();
  const ta = useTAttr();
  const id: ExperimentId = step.experimentId;
  const check = useCommand<{ id: ExperimentId }>('comparisons_check');
  const run = useCommand<{ id: ExperimentId }>('comparisons_run');
  const cancel = useCommand<{ id: ExperimentId }>('comparisons_cancel');
  const running = useScanStore((s) => s.running);
  const autoRun = useRef<string | null>(null);
  const key = `${step.experimentId}-${step.started}`;
  const expected =
    step.phase === 'checked' && step.check.networkOk && step.check.interfaceOk ? true : false;

  // DESIGN §9.2: once the network is what the change expects, the same test suite runs.
  useEffect(() => {
    if (expected && autoRun.current !== key) {
      autoRun.current = key;
      run.mutate({ id });
    }
  }, [expected, key, id, run]);

  const error = check.error ?? run.error ?? cancel.error;
  const home = view.columns.find((c) => c.network === 'same')?.letter ?? 'A';
  return (
    <Paper withBorder p="md" radius="md" aria-label={t('comparisons-step-title')}>
      <Stack gap="sm">
        <Group justify="space-between">
          <Title order={3} size="h5">
            {t('comparisons-step-title')}: {t(step.changeId)}
          </Title>
          {step.phase !== 'running' && (
            <Button size="xs" variant="subtle" onClick={() => cancel.mutate({ id })}>
              {t('comparisons-step-cancel')}
            </Button>
          )}
        </Group>
        <Text size="sm">{ta(step.changeId, 'how')}</Text>
        <Text size="xs" c="dimmed">
          {ta(step.changeId, 'tests')}
        </Text>
        {step.change === 'router_restart' && step.phase === 'waiting' && (
          <EvidenceAlert view={view} />
        )}

        {step.phase === 'waiting' && (
          <Group gap="sm">
            {step.watching && <Loader size="xs" />}
            <Text size="sm" aria-live="polite">
              {step.noNetwork
                ? t('comparisons-step-no-network')
                : step.watching
                  ? t('comparisons-step-waiting')
                  : t('comparisons-step-waiting-manual')}
            </Text>
            <Button size="xs" onClick={() => check.mutate({ id })} loading={check.isPending}>
              {t('comparisons-step-done')}
            </Button>
          </Group>
        )}
        {step.phase === 'settling' && (
          <Group gap="sm">
            <Loader size="xs" />
            <Text size="sm" aria-live="polite">
              {t('comparisons-step-settling')}
            </Text>
          </Group>
        )}
        {step.phase === 'checked' && (
          <Stack gap={6}>
            {checkLines(t, step.check, home).map((line) => (
              <Text size="sm" key={line}>
                {line}
              </Text>
            ))}
            {expected && run.isError ? (
              // The automatic run failed (e.g. another scan runs): let the user try again.
              <Group>
                <Button
                  size="xs"
                  leftSection={<IconPlayerPlay size={14} />}
                  onClick={() => run.mutate({ id })}
                >
                  {t('comparisons-step-run')}
                </Button>
              </Group>
            ) : expected ? (
              <Group gap="sm">
                <Loader size="xs" />
                <Text size="sm">{t('comparisons-step-starting')}</Text>
              </Group>
            ) : (
              <Alert
                color="orange"
                icon={<IconAlertTriangle size={18} />}
                title={t('comparisons-check-mismatch-title')}
              >
                <Stack gap={6}>
                  {mismatchText(t, step.check, step.change).map((line) => (
                    <Text size="sm" key={line}>
                      {line}
                    </Text>
                  ))}
                  <Group gap="xs">
                    {step.check.gateway !== null && (
                      <Button
                        size="xs"
                        color="orange"
                        leftSection={<IconPlayerPlay size={14} />}
                        onClick={() => run.mutate({ id })}
                      >
                        {t('comparisons-check-run-anyway')}
                      </Button>
                    )}
                    <Button size="xs" variant="default" onClick={() => check.mutate({ id })}>
                      {t('comparisons-check-again')}
                    </Button>
                  </Group>
                </Stack>
              </Alert>
            )}
          </Stack>
        )}
        {step.phase === 'running' && (
          <Box>
            {running?.runId === step.runId ? (
              <ScanProgress status={running} />
            ) : (
              <Text size="sm">{t('comparisons-step-running')}</Text>
            )}
          </Box>
        )}
        {error && (
          <Alert color="red" role="alert">
            {comparisonsError(t, error)}
          </Alert>
        )}
      </Stack>
    </Paper>
  );
}

/** The changes to try next, suggested ones first (DESIGN §9.2). */
export function NextCard({
  view,
  busy,
  onBegin,
}: {
  view: ComparisonsView;
  /** A step or a scan is in progress, or demo mode: nothing can start. */
  busy: boolean;
  onBegin: (change: Change) => void;
}) {
  const t = useT();
  const ta = useTAttr();
  const changes = [...view.catalog].sort((a, b) => Number(b.recommended) - Number(a.recommended));
  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="sm">
        <Group justify="space-between">
          <Title order={3} size="h5">
            {t('comparisons-next-title')}
          </Title>
          <Text size="xs" c="dimmed">
            {t('comparisons-next-order')}
          </Text>
        </Group>
        {view.catalog.length === 0 ? (
          <Group justify="space-between">
            <Text size="sm">{t('comparisons-next-baseline')}</Text>
            <Button size="xs" disabled={busy} onClick={() => onBegin('baseline')}>
              {t('comparisons-next-baseline-start')}
            </Button>
          </Group>
        ) : (
          <Box component="ul" m={0} p={0} aria-label={t('comparisons-next-title')}>
            {changes.map((c, i) => (
              <Box
                component="li"
                key={c.change}
                py={6}
                style={{
                  listStyle: 'none',
                  borderTop: i ? '1px solid var(--mantine-color-default-border)' : undefined,
                }}
              >
                <Group justify="space-between" wrap="nowrap" align="flex-start">
                  <Box style={{ flex: 1 }}>
                    <Group gap={6}>
                      <Text size="sm" fw={500}>
                        {t(c.titleId)}
                      </Text>
                      {c.recommended && (
                        <Badge size="xs" variant="light">
                          {t('comparisons-next-suggested')}
                        </Badge>
                      )}
                      {c.expect === 'different_network' && (
                        <Badge size="xs" variant="light" color="gray">
                          {t('comparisons-next-other-network')}
                        </Badge>
                      )}
                    </Group>
                    <Text size="xs" c="dimmed">
                      {ta(c.titleId, 'tests')}
                    </Text>
                    {c.wipesState && c.recommended && (
                      <Box mt={6}>
                        <EvidenceAlert view={view} onRunNow={() => onBegin('repeat')} />
                      </Box>
                    )}
                  </Box>
                  <Button
                    size="xs"
                    variant={c.recommended ? 'filled' : 'default'}
                    disabled={busy}
                    onClick={() => onBegin(c.change)}
                  >
                    {t('comparisons-next-start')}
                  </Button>
                </Group>
              </Box>
            ))}
          </Box>
        )}
      </Stack>
    </Paper>
  );
}
