import { Badge, Button, Group, Loader, Paper, Switch, Text, Title } from '@mantine/core';
import { useMemo, useState } from 'react';
import { useMaskText } from '../../components/export/captureStore';
import { uniqueNames } from '../../components/export/mask';
import { ExportMenu, type ExportRequest } from '../../components/export/ExportMenu';
import { useFormatDateTime, useT } from '../../i18n';
import {
  failuresOption,
  latencyOption,
  PALETTE,
  type ChartGap,
  type ChartLabels,
  type ChartSeries,
  type Range,
} from './chartOption';
import {
  bucketText,
  chartTitle,
  gapText,
  hasValue,
  monitorName,
  samplesPerRun,
  valueUnit,
} from './format';
import { useMonitorCharts } from './MonitorCharts';
import { useGaps, useSeries, type SeriesRequest } from './queries';
import {
  BUCKET_MS,
  chartRows,
  chooseResolution,
  isFiner,
  spliceRows,
  type Resolution,
} from './series';
import { RANGES, useMonitorsStore } from './store';
import type { MonitorView } from './types';

/** Most monitors in one chart: the selected one and up to three of the same type. */
export const MAX_COMPARED = 4;

/** The selected monitor first, then enabled monitors of the same type (mockup 03). */
export function comparedMonitors(monitors: readonly MonitorView[], selected: number | null) {
  const primary = monitors.find((m) => m.id === selected);
  if (!primary) return [];
  const others = monitors.filter(
    (m) => m.id !== primary.id && m.kind === primary.kind && m.enabled,
  );
  return [primary, ...others].slice(0, MAX_COMPARED);
}

/** `ms` rounded down to `step`. */
const floorTo = (ms: number, step: number) => Math.floor(ms / step) * step;
const ceilTo = (ms: number, step: number) => Math.ceil(ms / step) * step;

/**
 * The window to read again after a zoom: the visible window with a quarter on each side, at the
 * finer resolution its span calls for, aligned to buckets (so a small pan hits the cache). `null`
 * when the base resolution is already the right one.
 */
export function fineRequest(
  monitor: MonitorView,
  base: Resolution,
  range: Range,
  view: Range | null,
): SeriesRequest | null {
  if (!view) return null;
  const span = view.to - view.from;
  if (span >= 0.95 * (range.to - range.from)) return null;
  const resolution = chooseResolution(span, monitor.intervalMs, samplesPerRun(monitor.config));
  if (!isFiner(resolution, base)) return null;
  const step = resolution === 'raw' ? 60_000 : BUCKET_MS[resolution];
  const pad = span / 4;
  return {
    id: monitor.id,
    from: Math.max(range.from, floorTo(view.from - pad, step)),
    to: Math.min(range.to, ceilTo(view.to + pad, step)),
    resolution,
  };
}

function resolutionText(t: ReturnType<typeof useT>, resolution: Resolution): string {
  switch (resolution) {
    case 'raw':
      return t('monitors-resolution-raw');
    case '1m':
      return t('monitors-resolution-1m');
    case '5m':
      return t('monitors-resolution-5m');
    case '1h':
      return t('monitors-resolution-1h');
  }
}

/** The two charts of the selected monitor, compared with others of its type. */
export function ChartsPanel({
  monitors,
  anchor,
}: {
  monitors: readonly MonitorView[];
  /** The end of the shown range (now, or the newest synthetic sample). */
  anchor: number;
}) {
  const t = useT();
  const formatTime = useFormatDateTime();
  const selected = useMonitorsStore((s) => s.selected);
  const rangeId = useMonitorsStore((s) => s.range);
  const span = RANGES[rangeId];
  // A zoom belongs to one monitor and range. While zoomed, the range stops following "now",
  // so the window stays put; zoomed out, it moves on each minute.
  const key = `${selected}:${rangeId}`;
  const [zoom, setZoom] = useState<{ key: string; end: number; view: Range } | null>(null);
  const [resets, setResets] = useState(0);
  const showMax = useMonitorsStore((s) => s.showMax);
  const setShowMax = useMonitorsStore((s) => s.setShowMax);
  const active = zoom?.key === key ? zoom : null;
  const view = active?.view ?? null;
  const end = active?.end ?? anchor;
  const range = useMemo(() => ({ from: end - span, to: end }), [end, span]);
  const onView = (next: Range) =>
    setZoom(next.to - next.from >= 0.95 * span ? null : { key, end, view: next });

  const shown = useMemo(() => comparedMonitors(monitors, selected), [monitors, selected]);
  // While a screenshot hides addresses, the charts' names are masked too (S17).
  const mask = useMaskText();
  const baseRequests = useMemo(
    () =>
      shown.map((m) => ({
        id: m.id,
        from: range.from,
        to: range.to,
        resolution: chooseResolution(span, m.intervalMs, samplesPerRun(m.config)),
      })),
    [shown, range, span],
  );
  const fineRequests = useMemo(
    () =>
      shown
        .map((m, i) => fineRequest(m, baseRequests[i]!.resolution, range, view))
        .filter((r): r is SeriesRequest => r !== null),
    [shown, baseRequests, range, view],
  );
  const base = useSeries(baseRequests);
  const fine = useSeries(fineRequests);
  const gaps = useGaps(range.from, range.to);

  // Masked names can collide; ECharts would merge their legend entries.
  const names = useMemo(
    () => uniqueNames(shown.map((m) => mask(monitorName(t, m)))),
    [shown, mask, t],
  );
  const series: ChartSeries[] = useMemo(
    () =>
      shown.flatMap((m, i) => {
        const data = base.data[i];
        // While another monitor's data stands in (the selection just changed), draw nothing.
        if (!data || data.id !== m.id) return [];
        let rows = chartRows(data.series, m.intervalMs);
        // The finer window, with the window it was read for (an older one while loading).
        const own = fineRequests.findIndex((r) => r.id === m.id);
        const zoomed = own >= 0 ? fine.data[own] : undefined;
        if (zoomed && zoomed.id === m.id) {
          rows = spliceRows(rows, chartRows(zoomed.series, m.intervalMs), zoomed.from, zoomed.to);
        }
        return [
          {
            id: m.id,
            name: names[i]!,
            color: PALETTE[i % PALETTE.length]!,
            rows,
            primary: i === 0,
          },
        ];
      }),
    [shown, t, base.data, fine.data, fineRequests, names],
  );

  const chartGaps: ChartGap[] = useMemo(
    () =>
      (gaps.data ?? []).map((g) => ({
        start: g.start,
        end: g.end ?? range.to,
        label: gapText(t, g.reason),
      })),
    [gaps.data, range.to, t],
  );
  // Every shown monitor is of the selected one's kind, so one unit: ms, or dBm for Wi-Fi.
  const unit = valueUnit(t, shown[0]?.kind ?? 'icmp');
  const labels: ChartLabels = useMemo(
    () => ({
      ms: unit,
      max: t('monitors-chart-max'),
      stalled: t('monitors-chart-stalled'),
      gaps: t('monitors-chart-gaps'),
      percent: t('monitors-chart-percent'),
      lost: t('monitors-chart-lost'),
      errors: t('monitors-chart-errors'),
      formatTime,
    }),
    [t, formatTime, unit],
  );
  const latency = useMemo(
    () => latencyOption(series, chartGaps, range, labels, showMax),
    [series, chartGaps, range, labels, showMax],
  );
  const failures = useMemo(
    () => failuresOption(series, chartGaps, range, labels),
    [series, chartGaps, range, labels],
  );
  const primary = shown[0];
  const charts = useMonitorCharts({
    latency,
    failures,
    range,
    latencyLabel: primary ? chartTitle(t, primary.kind) : '',
    failuresLabel: t('monitors-chart-failures-title', {
      per: bucketText(t, series[0]?.rows.failBucketMs ?? 60_000),
    }),
    onView,
    resetKey: `${key}:${resets}`,
  });

  const loading = base.fetching || fine.fetching;
  const shownResolution = fineRequests[0]?.resolution ?? baseRequests[0]?.resolution ?? 'raw';
  // Data of what the chart shows: its monitors, the visible window, at its resolution
  // (DESIGN §12.2, ADR 022).
  const dataRequest = (format: ExportRequest['format']) => (): ExportRequest => ({
    contents: 'monitorData',
    format,
    from: Math.round(view?.from ?? range.from),
    to: Math.round(view?.to ?? range.to),
    monitors: shown.map((m) => ({ id: m.id, name: monitorName(t, m) })),
    resolution: shownResolution,
  });
  const dataItems = [
    { label: t('shell-export-csv'), request: dataRequest('csv') },
    { label: t('shell-export-json'), request: dataRequest('json') },
    { label: t('shell-export-ndjson'), request: dataRequest('ndjson') },
  ];
  // The chart elements stay mounted (ECharts draws once they have a size).
  const hidden = primary ? undefined : { display: 'none' };
  return (
    <>
      {!primary && (
        <Paper withBorder radius="md" p="lg">
          <Text c="dimmed">{t('monitors-chart-select')}</Text>
        </Paper>
      )}
      <Paper withBorder radius="md" p="md" style={hidden}>
        <Group justify="space-between" mb={4} gap="xs">
          <Group gap="xs" wrap="nowrap">
            <Title order={4}>{primary ? chartTitle(t, primary.kind) : ''}</Title>
            {loading && <Loader size="xs" />}
          </Group>
          <Group gap="xs">
            {primary && hasValue(primary.kind) && (
              <Switch
                size="xs"
                label={t('monitors-chart-max')}
                checked={showMax}
                onChange={(e) => setShowMax(e.currentTarget.checked)}
              />
            )}
            <Badge variant="light" color="gray" tt="none" title={t('monitors-resolution-hint')}>
              {resolutionText(t, shownResolution)}
            </Badge>
            {primary && (
              <ExportMenu
                chart={charts.topChart}
                name="monitors-latency"
                data={dataItems}
                label={t('monitors-export-latency')}
              />
            )}
            {view && (
              <Button
                size="compact-xs"
                variant="light"
                onClick={() => {
                  setZoom(null);
                  setResets((n) => n + 1);
                }}
              >
                {t('monitors-chart-zoomed')}
              </Button>
            )}
          </Group>
        </Group>
        {primary && !hasValue(primary.kind) && (
          <Text size="sm" c="dimmed">
            {t('monitors-chart-no-value')}
          </Text>
        )}
        {charts.top}
      </Paper>
      <Paper withBorder radius="md" p="md" style={hidden}>
        <Group justify="space-between" mb={4} gap="xs">
          <Title order={4}>
            {t('monitors-chart-failures-title', {
              per: bucketText(t, series[0]?.rows.failBucketMs ?? 60_000),
            })}
          </Title>
          {primary && (
            <ExportMenu
              chart={charts.bottomChart}
              name="monitors-failures"
              data={dataItems}
              label={t('monitors-export-failures')}
            />
          )}
        </Group>
        {charts.bottom}
      </Paper>
    </>
  );
}
