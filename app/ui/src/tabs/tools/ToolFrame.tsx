import { Alert, Button, CopyButton, Group, Loader, Paper, Stack, Text } from '@mantine/core';
import {
  IconCheck,
  IconCopy,
  IconHeartbeat,
  IconPlayerPlay,
  IconPlayerStop,
} from '@tabler/icons-react';
import type { FormEvent, ReactNode } from 'react';
import { errorText } from '../../api';
import { useFormatDateTime, useT } from '../../i18n';
import { copyText, failureText, stateText, toolName } from './format';
import { useSaveMonitor, useStartTool, useStopTool, useToolRun } from './queries';
import { useToolsStore } from './store';
import type { ToolId, ToolRun } from './types';

function isCommandError(error: unknown): error is { code: string; detail?: string } {
  return typeof error === 'object' && error !== null && 'code' in error;
}

/** A failed `tools_*` command in words: the tab's own codes, then the shared ones. */
function toolErrorText(t: ReturnType<typeof useT>, error: unknown): string {
  if (isCommandError(error)) {
    if (error.code === 'tools-invalid-request') {
      return t('tools-error-invalid', { field: error.detail ?? '' });
    }
    if (error.code === 'tools-busy') return t('tools-error-busy');
    if (error.code === 'tools-monitor-unsupported') {
      switch (error.detail) {
        case 'dns-protocol':
          return t('tools-monitor-dns-protocol');
        case 'dns-server':
          return t('tools-monitor-dns-server');
        case 'http-method':
          return t('tools-monitor-http-method');
        case 'trace-protocol':
          return t('tools-monitor-trace-protocol');
      }
    }
  }
  return errorText(t, error);
}

interface Props {
  tool: ToolId;
  help: string;
  /** The form's fields. */
  children: ReactNode;
  /** Renders the run's result. */
  result: (run: ToolRun) => ReactNode;
}

/**
 * The frame every tool shares: its form, Start and Stop, the run's state, its result, "Copy
 * results" and "Turn into a monitor".
 */
export function ToolFrame({ tool, help, children, result }: Props) {
  const t = useT();
  const formatDateTime = useFormatDateTime();
  const request = useToolsStore((s) => s.forms[tool]);
  const runId = useToolsStore((s) => s.runs[tool]);
  const run = useToolRun(runId).data ?? null;
  const start = useStartTool(tool);
  const stop = useStopTool();
  const monitor = useSaveMonitor();
  const running = run?.state === 'running';

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (running) return;
    monitor.reset();
    start.mutate(request);
  };

  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Text size="sm" c="dimmed">
          {help}
        </Text>
        <form onSubmit={submit} aria-label={toolName(t, tool)}>
          <Group align="flex-end" gap="sm">
            {children}
            {running ? (
              <Button
                variant="default"
                leftSection={<IconPlayerStop size={16} />}
                loading={stop.isPending}
                onClick={() => stop.mutate(run.id)}
              >
                {t('tools-stop')}
              </Button>
            ) : (
              <Button
                type="submit"
                leftSection={<IconPlayerPlay size={16} />}
                loading={start.isPending}
              >
                {t('tools-start')}
              </Button>
            )}
          </Group>
        </form>
        {start.isError && (
          <Alert color="red" role="alert">
            {toolErrorText(t, start.error)}
          </Alert>
        )}
        {run && (
          <Stack gap="sm">
            <Group justify="space-between" gap="xs">
              <Group gap="xs">
                {running && <Loader size="xs" />}
                <Text size="sm" fw={500} role="status">
                  {stateText(t, run.state)}
                </Text>
                {running && (
                  <Text size="xs" c="dimmed">
                    {t('tools-time-limit', { seconds: Math.round(run.timeLimitMs / 1000) })}
                  </Text>
                )}
              </Group>
              <Group gap="xs">
                <CopyButton value={copyText(t, run, formatDateTime)}>
                  {({ copied, copy }) => (
                    <Button
                      size="xs"
                      variant="default"
                      leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                      onClick={copy}
                      disabled={!run.result && !run.failure}
                    >
                      {copied ? t('tools-copied') : t('tools-copy')}
                    </Button>
                  )}
                </CopyButton>
                <Button
                  size="xs"
                  variant="default"
                  leftSection={<IconHeartbeat size={14} />}
                  loading={monitor.isPending}
                  onClick={() => monitor.mutate(run.request)}
                >
                  {t('tools-monitor')}
                </Button>
              </Group>
            </Group>
            {monitor.isSuccess && (
              <Alert color="teal" role="status">
                {t('tools-monitor-saved', { id: monitor.data })}
              </Alert>
            )}
            {monitor.isError && (
              <Alert color="red" role="alert">
                {t('tools-monitor-failed')} {toolErrorText(t, monitor.error)}
              </Alert>
            )}
            {run.failure && (
              <Alert color="red" role="alert">
                {failureText(t, run.failure)}
                {run.failure.code === 'notResolved' && run.failure.detail
                  ? ` (${run.failure.detail})`
                  : ''}
              </Alert>
            )}
            {run.result && result(run)}
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}
