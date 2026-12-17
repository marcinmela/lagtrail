import { Button, Group, Loader, Paper, SegmentedControl, Stack, Text, Title } from '@mantine/core';
import { useMemo, useState } from 'react';
import { errorText } from '../../api';
import { useT } from '../../i18n';
import { useFormatDateTime } from '../../i18n';
import { signalOption } from './chartOptions';
import { EChart } from './EChart';
import { dbm, eventText, summarize } from './format';
import { useStartMonitor, useWifiHistory } from './queries';
import { RANGE_MS, type RangeId, type WifiStatus } from './types';

/** Signal over time (B2) and roaming and disconnects (B3), from the Wi-Fi monitor. */
export function SignalCard({ status }: { status: WifiStatus }) {
  const t = useT();
  const formatTime = useFormatDateTime();
  const [rangeId, setRangeId] = useState<RangeId>('6h');
  const rangeMs = RANGE_MS[rangeId];
  const history = useWifiHistory(rangeMs, status.monitorId !== null);
  const start = useStartMonitor();
  const points = useMemo(() => history.data?.points ?? [], [history.data]);
  const events = history.data?.events ?? [];
  const range = useMemo(
    () => ({ from: history.data?.from ?? 0, to: history.data?.to ?? rangeMs }),
    [history.data, rangeMs],
  );
  const option = useMemo(
    () =>
      signalOption(points, range, {
        rssi: t('wifi-chart-rssi'),
        noise: t('wifi-chart-noise'),
        fair: t('wifi-chart-fair'),
        weak: t('wifi-chart-weak'),
        unit: t('wifi-chart-unit'),
        formatTime,
      }),
    [points, range, t, formatTime],
  );
  const summary = summarize(points);
  const roams = events.filter((e) => e.kind === 'roamed').length;
  const drops = events.filter((e) => e.kind === 'disconnected').length;

  return (
    <Paper withBorder radius="md" p="md">
      <Group justify="space-between" mb="xs">
        <Group gap="xs">
          <Title order={3} size="h4">
            {t('wifi-signal-title')}
          </Title>
          {history.isFetching && <Loader size="xs" />}
        </Group>
        <SegmentedControl
          size="xs"
          value={rangeId}
          onChange={(v) => setRangeId(v as RangeId)}
          data={[
            { value: '1h', label: t('wifi-range-1h') },
            { value: '6h', label: t('wifi-range-6h') },
            { value: '24h', label: t('wifi-range-24h') },
            { value: '7d', label: t('wifi-range-7d') },
          ]}
        />
      </Group>
      {(status.monitorId === null || !status.monitorEnabled) && (
        <Stack gap="xs" mb="sm">
          <Text size="sm" c="dimmed">
            {status.monitorId === null ? t('wifi-monitor-none') : t('wifi-monitor-off')}
          </Text>
          {status.state !== 'not-supported' && (
            <Group>
              <Button size="xs" loading={start.isPending} onClick={() => start.mutate()}>
                {t('wifi-monitor-start')}
              </Button>
            </Group>
          )}
          {start.isError && (
            <Text size="sm" c="red">
              {errorText(t, start.error)}
            </Text>
          )}
        </Stack>
      )}
      {summary && (
        <Text size="sm" mb="xs">
          {t('wifi-signal-summary', {
            median: dbm(t, summary.median),
            min: dbm(t, summary.min),
            weak: Math.round(summary.weakShare * 100),
          })}
        </Text>
      )}
      {status.monitorId !== null && points.length === 0 && !history.isPending && (
        <Text size="sm" c="dimmed">
          {t('wifi-signal-empty')}
        </Text>
      )}
      {points.length > 0 && <EChart option={option} height={240} label={t('wifi-signal-title')} />}
      <Title order={4} size="h5" mt="md" mb={4}>
        {t('wifi-events-title', { roams, drops })}
      </Title>
      {events.length === 0 ? (
        <Text size="sm" c="dimmed">
          {t('wifi-events-none')}
        </Text>
      ) : (
        <Stack gap={2} aria-label={t('wifi-events-title', { roams, drops })}>
          {[...events]
            .reverse()
            .slice(0, 50)
            .map((e) => (
              <Text size="sm" key={`${e.kind}:${e.t}`}>
                {formatTime(e.t)} · {eventText(t, e)}
              </Text>
            ))}
        </Stack>
      )}
    </Paper>
  );
}
