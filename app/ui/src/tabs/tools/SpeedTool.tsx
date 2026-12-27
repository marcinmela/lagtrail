import {
  Alert,
  Anchor,
  Badge,
  Button,
  Checkbox,
  Group,
  List,
  Loader,
  Paper,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { IconHeartbeat, IconPlayerPlay, IconPlayerStop } from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { errorText } from '../../api';
import { useFormatDateTime, useT } from '../../i18n';
import { Why } from '../diagnostics/FindingCards';
import { megabytes, mbps, ms, stateText } from './format';
import { useSaveMonitor, useStopTool, useToolRun } from './queries';
import {
  consentGiven,
  serverKind,
  speedKeys,
  useOpenLink,
  useSpeedConsent,
  useSpeedSettings,
  useSpeedTests,
  useStartSpeed,
} from './speedQueries';
import type {
  Grade,
  HopPhase,
  PhaseReport,
  ServerKind,
  SpeedPhase,
  SpeedReport,
  SpeedSettingsView,
  SpeedView,
} from './speedTypes';
import { useToolsStore } from './store';

type T = ReturnType<typeof useT>;

const GRADE_COLORS: Record<Grade, string> = {
  A: 'teal',
  B: 'lime',
  C: 'yellow',
  D: 'orange',
  F: 'red',
};

function phaseText(t: T, phase: SpeedPhase): string {
  switch (phase) {
    case 'locate':
      return t('tools-speed-phase-locate');
    case 'idle':
      return t('tools-speed-phase-idle');
    case 'download':
      return t('tools-speed-phase-download');
    case 'upload':
      return t('tools-speed-phase-upload');
  }
}

function isCommandError(error: unknown): error is { code: string; detail?: string } {
  return typeof error === 'object' && error !== null && 'code' in error;
}

/**
 * DESIGN §15: before the first test on a server, what it does with the data. M-Lab publishes
 * every result with the address it came from; a server of one's own only receives the data.
 */
export function ConsentCard({ kind, view }: { kind: ServerKind; view: SpeedSettingsView }) {
  const t = useT();
  const consent = useSpeedConsent();
  const open = useOpenLink();
  const limit = view.settings.maxMbPerTest;
  return (
    <Paper withBorder p="md" role="region" aria-label={t('tools-speed-consent-title')}>
      <Stack gap="xs">
        <Title order={4}>{t('tools-speed-consent-title')}</Title>
        {kind === 'cloudflare' && (
          <>
            <Text size="sm">{t('tools-speed-consent-cloudflare-what')}</Text>
            <Text size="sm" fw={600}>
              {t('tools-speed-consent-cloudflare-ip')}
            </Text>
            <Text size="sm">{t('tools-speed-consent-own-data', { limit })}</Text>
            <Group gap="md">
              <Anchor
                component="button"
                size="sm"
                onClick={() => open.mutate('cloudflare-privacy')}
              >
                {t('tools-speed-consent-cloudflare-privacy')}
              </Anchor>
            </Group>
          </>
        )}
        {kind === 'mlab' && (
          <>
            <Text size="sm">{t('tools-speed-consent-mlab-what')}</Text>
            <Text size="sm" fw={600}>
              {t('tools-speed-consent-mlab-published')}
            </Text>
            <List size="sm">
              <List.Item>{t('tools-speed-consent-mlab-data', { limit })}</List.Item>
              <List.Item>{t('tools-speed-consent-mlab-alternative')}</List.Item>
            </List>
            <Group gap="md">
              <Anchor component="button" size="sm" onClick={() => open.mutate('mlab-privacy')}>
                {t('tools-speed-consent-privacy')}
              </Anchor>
              <Anchor component="button" size="sm" onClick={() => open.mutate('mlab-aup')}>
                {t('tools-speed-consent-aup')}
              </Anchor>
            </Group>
            <Text size="xs" c="dimmed">
              https://www.measurementlab.net/privacy/
            </Text>
          </>
        )}
        {kind === 'own' && (
          <>
            <Text size="sm">{t('tools-speed-consent-own-what')}</Text>
            <Text size="sm">{t('tools-speed-consent-own-data', { limit })}</Text>
          </>
        )}
        {consent.isError && (
          <Alert color="red" role="alert">
            {errorText(t, consent.error)}
          </Alert>
        )}
        <Group>
          <Button
            loading={consent.isPending}
            onClick={() => consent.mutate({ server: kind, given: true })}
          >
            {kind === 'mlab'
              ? t('tools-speed-consent-accept-mlab')
              : kind === 'cloudflare'
                ? t('tools-speed-consent-accept-cloudflare')
                : t('tools-speed-consent-accept')}
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}

function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Stack gap={0}>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      <Text size="xl" fw={700}>
        {value}
      </Text>
      {hint && (
        <Text size="xs" c="dimmed">
          {hint}
        </Text>
      )}
    </Stack>
  );
}

function latencyRow(t: T, label: string, phase: PhaseReport | null) {
  if (!phase) return null;
  const l = phase.latency;
  return (
    <Table.Tr key={label}>
      <Table.Td>{label}</Table.Td>
      <Table.Td>{ms(t, l.p50Ms)}</Table.Td>
      <Table.Td>{ms(t, l.p90Ms)}</Table.Td>
      <Table.Td>
        {phase.increaseMs === null ? t('tools-none') : `+${ms(t, phase.increaseMs)}`}
      </Table.Td>
      <Table.Td>{`${l.lost}/${l.sent}`}</Table.Td>
      <Table.Td>
        {phase.grade ? (
          <Badge variant="light" color={GRADE_COLORS[phase.grade]}>
            {phase.grade}
          </Badge>
        ) : (
          t('tools-none')
        )}
      </Table.Td>
    </Table.Tr>
  );
}

/** Median and growth of one direction: "120 ms (+100 ms)". */
function hopCell(t: T, phase: HopPhase | PhaseReport | null): string {
  if (!phase) return t('tools-none');
  const median = ms(t, phase.latency.p50Ms);
  return phase.increaseMs === null ? median : `${median} (+${ms(t, phase.increaseMs)})`;
}

/** Latency per point of the path (ADR 031). */
function PathTable({ report }: { report: SpeedReport }) {
  const t = useT();
  if (!report.path) return null;
  const rows = [
    { label: t('tools-speed-path-router'), at: report.path.router },
    { label: t('tools-speed-path-next-hop'), at: report.path.nextHop },
    { label: t('tools-speed-path-target'), at: report },
  ];
  return (
    <Stack gap={2}>
      <Table fz="sm" aria-label={t('tools-speed-path')}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t('tools-speed-path')}</Table.Th>
            <Table.Th>{t('tools-speed-idle')}</Table.Th>
            <Table.Th>{t('tools-speed-loaded-download')}</Table.Th>
            <Table.Th>{t('tools-speed-loaded-upload')}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map(({ label, at }) => (
            <Table.Tr key={label}>
              <Table.Td>{label}</Table.Td>
              <Table.Td>{ms(t, at.idle.p50Ms)}</Table.Td>
              <Table.Td>{hopCell(t, at.download)}</Table.Td>
              <Table.Td>{hopCell(t, at.upload)}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
      <Text size="xs" c="dimmed">
        {t('tools-speed-path-help')}
      </Text>
    </Stack>
  );
}

/** A finished or running test. */
export function SpeedResult({ view }: { view: SpeedView }) {
  const t = useT();
  const r = view.report;
  const running = !r;
  return (
    <Stack gap="sm">
      {running && view.phase && (
        <Group gap="xs">
          <Loader size="xs" />
          <Text size="sm">{phaseText(t, view.phase)}</Text>
        </Group>
      )}
      <SimpleGrid cols={{ base: 2, sm: 4 }}>
        <Figure label={t('tools-speed-download')} value={mbps(t, view.downloadBps)} />
        <Figure label={t('tools-speed-upload')} value={mbps(t, view.uploadBps)} />
        <Figure label={t('tools-speed-idle')} value={r ? ms(t, r.idle.p50Ms) : t('tools-none')} />
        <Stack gap={0}>
          <Text size="xs" c="dimmed">
            {t('tools-speed-grade')}
          </Text>
          {r?.grade ? (
            <Badge
              size="xl"
              variant="filled"
              color={GRADE_COLORS[r.grade]}
              aria-label={t('tools-speed-grade-label', { grade: r.grade })}
            >
              {r.grade}
            </Badge>
          ) : (
            <Text size="xl" fw={700}>
              {t('tools-none')}
            </Text>
          )}
          {r && r.increaseMs !== null && (
            <Text size="xs" c="dimmed">
              {t('tools-speed-added', { value: Math.round(r.increaseMs) })}
            </Text>
          )}
        </Stack>
      </SimpleGrid>
      {r && (
        <>
          <Table fz="sm" aria-label={t('tools-speed-latency')}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('tools-speed-latency')}</Table.Th>
                <Table.Th>{t('tools-speed-col-median')}</Table.Th>
                <Table.Th>{t('tools-speed-col-p90')}</Table.Th>
                <Table.Th>{t('tools-speed-col-added')}</Table.Th>
                <Table.Th>{t('tools-speed-col-lost')}</Table.Th>
                <Table.Th>{t('tools-speed-grade')}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {latencyRow(t, t('tools-speed-loaded-download'), r.download)}
              {latencyRow(t, t('tools-speed-loaded-upload'), r.upload)}
            </Table.Tbody>
          </Table>
          <PathTable report={r} />
          <Text size="xs" c="dimmed">
            {[
              `${t('tools-speed-data')}: ${megabytes(t, r.bytes)}`,
              t(r.latencyProtocol === 'icmp' ? 'tools-speed-probe-icmp' : 'tools-speed-probe-tcp', {
                target: r.latencyTarget,
              }),
              r.server.kind === 'mlab'
                ? t('tools-speed-server-mlab')
                : r.server.kind === 'cloudflare'
                  ? t('tools-speed-server-cloudflare')
                  : t('tools-speed-server-own', { host: r.server.machine ?? '' }),
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          {r.failure && (
            <Alert color="red" role="alert">
              {r.failure.kind === 'locate'
                ? t('tools-speed-failed-locate')
                : t('tools-speed-failed-transfer')}
            </Alert>
          )}
          {view.findings.map((f) => (
            <Stack key={f.id} gap={2}>
              <Text size="sm" fw={600}>
                {t(f.titleId, view.args)}
              </Text>
              <Text size="sm" c="dimmed">
                {t(f.detailId, view.args)}
              </Text>
              {f.next.length > 0 && (
                <List size="sm">
                  {f.next.map((n) => (
                    <List.Item key={n.next}>{t(n.textId)}</List.Item>
                  ))}
                </List>
              )}
              <Why finding={f} />
            </Stack>
          ))}
        </>
      )}
    </Stack>
  );
}

function History() {
  const t = useT();
  const formatDateTime = useFormatDateTime();
  const tests = useSpeedTests().data ?? [];
  if (tests.length === 0) return null;
  return (
    <Stack gap={4}>
      <Text size="sm" fw={600}>
        {t('tools-speed-history')}
      </Text>
      <Table fz="sm" aria-label={t('tools-speed-history')}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t('tools-speed-col-when')}</Table.Th>
            <Table.Th>{t('tools-speed-download')}</Table.Th>
            <Table.Th>{t('tools-speed-upload')}</Table.Th>
            <Table.Th>{t('tools-speed-col-added')}</Table.Th>
            <Table.Th>{t('tools-speed-grade')}</Table.Th>
            <Table.Th>{t('tools-speed-data')}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {tests.map((x) => (
            <Table.Tr key={x.id}>
              <Table.Td>
                {formatDateTime(x.started)}
                {x.origin === 'monitor' ? ` · ${t('tools-speed-by-monitor')}` : ''}
              </Table.Td>
              <Table.Td>{mbps(t, x.downloadBps)}</Table.Td>
              <Table.Td>{mbps(t, x.uploadBps)}</Table.Td>
              <Table.Td>
                {x.increaseMs === null ? t('tools-none') : `+${ms(t, x.increaseMs)}`}
              </Table.Td>
              <Table.Td>{x.grade ?? t('tools-none')}</Table.Td>
              <Table.Td>{megabytes(t, x.bytes)}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Stack>
  );
}

function refusalText(t: T, error: unknown): string {
  if (isCommandError(error) && error.code === 'tools-busy') return t('tools-error-busy');
  return errorText(t, error);
}

/**
 * The speed test (DESIGN §7 F2–F4, ADR 027): download, upload and latency under load with an
 * A–F grade. It starts only with the consent of its server, and not on a metered connection
 * unless the user allows it for this one test.
 */
export function SpeedTool() {
  const t = useT();
  const settings = useSpeedSettings();
  const runId = useToolsStore((s) => s.runs.speed);
  const run = useToolRun(runId).data ?? null;
  const start = useStartSpeed();
  const stop = useStopTool();
  const monitor = useSaveMonitor();
  const [allowMetered, setAllowMetered] = useState(false);
  const client = useQueryClient();
  const finished = run !== null && run.state !== 'running';
  useEffect(() => {
    // A finished test is in the history and counts against today's data.
    if (!finished) return;
    void client.invalidateQueries({ queryKey: speedKeys.tests });
    void client.invalidateQueries({ queryKey: speedKeys.settings });
  }, [client, finished, run?.id]);
  const view = settings.data;
  if (!view) {
    return settings.isError ? (
      <Alert color="red" role="alert">
        {errorText(t, settings.error)}
      </Alert>
    ) : (
      <Loader size="sm" />
    );
  }
  const kind = serverKind(view.settings.server);
  const consented = consentGiven(view, kind);
  const refusedMetered = isCommandError(start.error) && start.error.code === 'speed-metered';
  const metered = view.metered === true || refusedMetered;
  const running = run?.state === 'running';
  const canStart = consented && (!metered || allowMetered) && !running;
  const result = run?.result?.tool === 'speed' ? run.result : null;
  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Text size="sm" c="dimmed">
          {t('tools-speed-help')}
        </Text>
        <Text size="sm">
          {[
            kind === 'mlab'
              ? t('tools-speed-server-mlab')
              : kind === 'cloudflare'
                ? t('tools-speed-server-cloudflare')
                : t('tools-speed-server-own-settings'),
            t('tools-speed-limits', {
              perTest: view.settings.maxMbPerTest,
              used: Math.round(view.usedTodayBytes / 1e6),
              daily: view.settings.dailyLimitMb,
            }),
          ].join(' · ')}
        </Text>
        {!consented && <ConsentCard kind={kind} view={view} />}
        {consented && metered && (
          <Alert color="yellow" role="alert" title={t('tools-speed-metered-title')}>
            <Stack gap="xs">
              <Text size="sm">{t('tools-speed-metered-body')}</Text>
              <Checkbox
                label={t('tools-speed-metered-allow')}
                checked={allowMetered}
                onChange={(e) => setAllowMetered(e.currentTarget.checked)}
              />
            </Stack>
          </Alert>
        )}
        <Group gap="sm">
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
              leftSection={<IconPlayerPlay size={16} />}
              loading={start.isPending}
              disabled={!canStart}
              onClick={() => {
                monitor.reset();
                start.mutate(metered && allowMetered);
                setAllowMetered(false);
              }}
            >
              {t('tools-speed-start')}
            </Button>
          )}
          {run && !running && (
            <Button
              size="xs"
              variant="default"
              leftSection={<IconHeartbeat size={14} />}
              loading={monitor.isPending}
              onClick={() => monitor.mutate({ tool: 'speed', allowMetered: false })}
            >
              {t('tools-monitor')}
            </Button>
          )}
        </Group>
        {start.isError && !refusedMetered && (
          <Alert color="red" role="alert">
            {refusalText(t, start.error)}
          </Alert>
        )}
        {monitor.isSuccess && (
          <Alert color="teal" role="status">
            {t('tools-monitor-saved', { id: monitor.data })}
          </Alert>
        )}
        {run && (
          <Text size="sm" fw={500} role="status">
            {stateText(t, run.state)}
          </Text>
        )}
        {result && <SpeedResult view={result} />}
        <History />
      </Stack>
    </Paper>
  );
}
