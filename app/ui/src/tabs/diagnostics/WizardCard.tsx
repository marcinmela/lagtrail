import { Alert, Box, Button, Paper, Stack, Text, Title, UnstyledButton } from '@mantine/core';
import { IconCheck, IconMinus, IconPlayerPlay, IconX } from '@tabler/icons-react';
import { errorText } from '../../api';
import { useT } from '../../i18n';
import { useStartScan } from '../../state/queries';
import { useScanStore } from '../../state/scanStore';
import { openReport } from '../reports/store';
import { formatDuration } from './format';
import { stepStateLabel, wizardStepLabel } from './labels';
import type { DiagnosticsView, StepState, WizardStepId } from './types';

/** The card each step scrolls to. */
export const sectionId: Record<WizardStepId, string | null> = {
  quick_scan: 'diagnostics-section-segments',
  path_segments: 'diagnostics-section-segments',
  flow_test: 'diagnostics-section-flow',
  loss_direction: 'diagnostics-section-finding',
  experiments: 'diagnostics-section-next',
  isp_report: null,
};

function scrollTo(id: string | null) {
  if (!id) return;
  document.getElementById(id)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
}

function StepIcon({ state, index }: { state: StepState; index: number }) {
  const filled: Record<StepState, string | null> = {
    done: 'var(--mantine-color-green-6)',
    partial: 'var(--mantine-color-yellow-6)',
    skipped: 'var(--mantine-color-gray-5)',
    failed: 'var(--mantine-color-red-6)',
    not_needed: 'var(--mantine-color-gray-5)',
    current: 'var(--mantine-primary-color-filled)',
    pending: null,
  };
  const fill = filled[state];
  const icon =
    state === 'done' || state === 'partial' ? (
      <IconCheck size={13} stroke={3} />
    ) : state === 'failed' ? (
      <IconX size={13} stroke={3} />
    ) : state === 'skipped' || state === 'not_needed' ? (
      <IconMinus size={13} stroke={3} />
    ) : (
      index + 1
    );
  return (
    <Box
      aria-hidden
      w={22}
      h={22}
      style={{
        borderRadius: '50%',
        flex: 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 11,
        fontWeight: 700,
        color: fill ? 'var(--mantine-color-white)' : 'var(--mantine-color-dimmed)',
        background: fill ?? 'transparent',
        border: fill ? undefined : '2px solid var(--mantine-color-gray-5)',
      }}
    >
      {icon}
    </Box>
  );
}

/** Mockup 02, left column: the wizard's steps, the run in numbers and its actions. */
export function WizardCard({ view }: { view: DiagnosticsView }) {
  const t = useT();
  const start = useStartScan();
  const running = useScanStore((s) => s.running);
  const fingerprint =
    view.fingerprint === 'match'
      ? t('diagnostics-fingerprint-match')
      : view.fingerprint === 'changed'
        ? t('diagnostics-fingerprint-changed')
        : t('diagnostics-fingerprint-not-checked');

  return (
    <Paper withBorder p="md" radius="md" h="100%">
      <Stack gap="md">
        <Title order={3} size="h5">
          {t('diagnostics-wizard-title')}
        </Title>
        <Box component="ol" aria-label={t('diagnostics-wizard-title')} m={0} p={0}>
          {view.wizard.map((step, i) => {
            const last = i === view.wizard.length - 1;
            const target = sectionId[step.id];
            return (
              <Box
                component="li"
                key={step.id}
                aria-current={step.state === 'current' ? 'step' : undefined}
                style={{ listStyle: 'none', display: 'flex', gap: 12 }}
              >
                <Box style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <StepIcon state={step.state} index={i} />
                  {!last && (
                    <Box
                      w={2}
                      mih={22}
                      style={{ flex: 1, background: 'var(--mantine-color-default-border)' }}
                    />
                  )}
                </Box>
                <UnstyledButton
                  onClick={() => scrollTo(target)}
                  disabled={!target}
                  pb={last ? 0 : 'sm'}
                  style={{ textAlign: 'start' }}
                >
                  <Text size="sm" fw={step.state === 'current' ? 600 : 400}>
                    {wizardStepLabel(t, step.id)}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {stepStateLabel(t, step.state)}
                  </Text>
                </UnstyledButton>
              </Box>
            );
          })}
        </Box>

        <Stack gap={2}>
          {view.durationMs !== null && (
            <Text size="xs" c="dimmed">
              {t('diagnostics-scan-time', { duration: formatDuration(t, view.durationMs) })}
            </Text>
          )}
          {view.probesSent !== null && (
            <Text size="xs" c="dimmed">
              {t('diagnostics-probes-sent', { count: view.probesSent })}
            </Text>
          )}
          <Text size="xs" c="dimmed">
            {t('diagnostics-fingerprint', { state: fingerprint })}
          </Text>
        </Stack>

        <Stack gap="xs">
          {/* The demo measures nothing: a scan from here would run on the user's network. */}
          {!view.demo && (
            <Button
              variant="default"
              size="xs"
              leftSection={<IconPlayerPlay size={14} />}
              loading={start.isPending}
              disabled={running !== null}
              onClick={() => start.mutate()}
            >
              {t('diagnostics-repeat-scan')}
            </Button>
          )}
          <Button
            variant="default"
            size="xs"
            disabled={!view.demo && view.runId === null}
            onClick={() =>
              openReport(
                view.demo || view.runId === null
                  ? { kind: 'demo' }
                  : { kind: 'run', id: view.runId },
              )
            }
          >
            {t('diagnostics-export-evidence')}
          </Button>
          {start.isError && (
            <Alert color="red" role="alert" p="xs">
              {errorText(t, start.error)}
            </Alert>
          )}
        </Stack>
      </Stack>
    </Paper>
  );
}
