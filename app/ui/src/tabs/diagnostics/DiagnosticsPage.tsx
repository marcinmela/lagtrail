import {
  Alert,
  Badge,
  Button,
  Grid,
  Group,
  Loader,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { IconFlask, IconX } from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { errorText, useAppEvent } from '../../api';
import { useFormatDateTime, useT } from '../../i18n';
import { useRuns } from '../../state/queries';
import { useScanStore } from '../../state/scanStore';
import { DnsTestsCard } from './DnsTestsCard';
import { FlowTestCard } from './FlowTestCard';
import { MainFindingCard, NextStepsCard, OtherFindingsCard } from './FindingCards';
import { linkLabel } from './labels';
import { NetTestsCard } from './NetTestsCard';
import { diagnosticsKeys, useDemoView, useRunView } from './queries';
import { RunList } from './RunList';
import { ScanPanel } from './ScanPanel';
import { SegmentsCard } from './SegmentsCard';
import { useDiagnosticsStore } from './store';
import type { DiagnosticsView } from './types';
import { WizardCard } from './WizardCard';

/** "Run #12 · 18:06 · Wi-Fi en0", or "Demo · …" (mockup 02, the header chip). */
function RunChip({ view }: { view: DiagnosticsView }) {
  const t = useT();
  const formatDateTime = useFormatDateTime();
  const parts = [
    view.runId === null
      ? t('diagnostics-chip-demo')
      : t('diagnostics-chip-run', { id: String(view.runId) }),
    formatDateTime(view.started),
  ];
  if (view.interface) {
    parts.push(`${linkLabel(t, view.interface.kind)} ${view.interface.name}`);
  }
  return (
    <Badge size="lg" variant="light" tt="none" fw={500}>
      {parts.join(' · ')}
    </Badge>
  );
}

/** Mockup 02 for one run: the wizard on the left, the path, the flows and the finding. */
function RunViewLayout({ view }: { view: DiagnosticsView }) {
  const key = view.runId ?? 'demo';
  return (
    <Grid gap="md">
      <Grid.Col span={{ base: 12, md: 3 }}>
        <WizardCard view={view} />
      </Grid.Col>
      <Grid.Col span={{ base: 12, md: 9 }}>
        <Stack gap="md">
          <Grid gap="md">
            <Grid.Col span={{ base: 12, md: 7 }}>
              <SegmentsCard view={view} />
            </Grid.Col>
            <Grid.Col span={{ base: 12, md: 5 }}>
              <FlowTestCard key={key} flowTest={view.flowTest} />
            </Grid.Col>
          </Grid>
          <MainFindingCard key={`main-${key}`} view={view} />
          {view.dnsTests && <DnsTestsCard dnsTests={view.dnsTests} />}
          {view.netTests && <NetTestsCard netTests={view.netTests} />}
          <NextStepsCard view={view} />
          <OtherFindingsCard key={`other-${key}`} view={view} />
        </Stack>
      </Grid.Col>
    </Grid>
  );
}

/** The run to show: the demo, the run picked in the list, or the newest finished one. */
function useShownView() {
  const demo = useDiagnosticsStore((s) => s.demo);
  const picked = useDiagnosticsStore((s) => s.runId);
  const runs = useRuns();
  const latest = runs.data?.find((r) => r.outcome !== null)?.id ?? null;
  const runId = demo ? null : (picked ?? latest);
  const demoView = useDemoView(demo);
  const runView = useRunView(runId);
  return demo ? demoView : runId === null ? null : runView;
}

/** S13 (mockup 02): the wizard, path segments, flow test heat map and main finding. */
export function DiagnosticsPage() {
  const t = useT();
  const client = useQueryClient();
  const demo = useDiagnosticsStore((s) => s.demo);
  const showDemo = useDiagnosticsStore((s) => s.showDemo);
  const closeDemo = useDiagnosticsStore((s) => s.closeDemo);
  const select = useDiagnosticsStore((s) => s.select);
  const followLatest = useDiagnosticsStore((s) => s.followLatest);
  const running = useScanStore((s) => s.running);
  const finished = useScanStore((s) => s.finished);
  const shown = useShownView();
  const view = shown?.data ?? null;

  useAppEvent('scanFinished', (event) => {
    // A run read while it ran is stale now; show the new one (the demo stays open if it is).
    void client.invalidateQueries({ queryKey: diagnosticsKeys.run(event.runId) });
    followLatest();
  });

  // The scan start and its progress (S11) stay on top while a scan runs, when there is nothing
  // else to show, and right after a scan ended.
  const scanPanel = running !== null || view === null || finished?.runId === view.runId;

  return (
    <Stack gap="md">
      <Group justify="space-between" align="center">
        <Group gap="md" align="center">
          <div>
            <Title order={2}>{t('diagnostics-tab')}</Title>
            {!view && <Text c="dimmed">{t('diagnostics-description')}</Text>}
          </div>
          {view && <RunChip view={view} />}
        </Group>
        {demo ? (
          <Button variant="default" leftSection={<IconX size={16} />} onClick={closeDemo}>
            {t('diagnostics-demo-close')}
          </Button>
        ) : (
          <Button variant="default" leftSection={<IconFlask size={16} />} onClick={showDemo}>
            {t('diagnostics-demo-show')}
          </Button>
        )}
      </Group>

      {demo && (
        <Alert color="blue" icon={<IconFlask size={18} />} title={t('diagnostics-demo-title')}>
          {t('diagnostics-demo-body')}
        </Alert>
      )}

      {scanPanel && !demo && <ScanPanel />}

      {shown?.isPending && <Loader size="sm" />}
      {shown?.isError && (
        <Alert color="red" role="alert">
          {errorText(t, shown.error)}
        </Alert>
      )}
      {shown?.isSuccess && !view && (
        <Text size="sm" c="dimmed">
          {t('diagnostics-run-missing')}
        </Text>
      )}
      {!shown && !running && (
        <Paper withBorder p="md" radius="md">
          <Text size="sm">{t('diagnostics-empty')}</Text>
        </Paper>
      )}

      {view && <RunViewLayout view={view} />}

      {!demo && <RunList shownId={view?.runId ?? null} onShow={select} />}
    </Stack>
  );
}
