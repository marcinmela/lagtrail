import { Group, Paper, Select, Text, Title, useComputedColorScheme } from '@mantine/core';
import { HeatmapChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, VisualMapPiecewiseComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import type { EChartsCoreOption } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useMemo, useRef } from 'react';
import { ExportMenu } from '../../components/export/ExportMenu';
import { useI18n, useT } from '../../i18n';
import { monitorName } from '../monitors/format';
import type { MonitorView } from '../monitors/types';
import { BANDS, calendarCells, percentText, summary, type Calendar } from './calendar';
import { useAvailability } from './queries';

// Modular imports only (ADR 006).
echarts.use([
  HeatmapChart,
  GridComponent,
  TooltipComponent,
  VisualMapPiecewiseComponent,
  CanvasRenderer,
]);

const ROW_HEIGHT = 18;

export interface CalendarLabels {
  noData: string;
  formatDay: (ms: number) => string;
  tooltip: (cell: { t: number; percent: number; measured: number; failed: number }) => string;
}

/**
 * The heatmap's option: hours across, days down, one cell per measured hour coloured by its
 * availability; hours without measurements are grey (ADR 006: `progressive: 0`, no animation).
 */
export function calendarOption(calendar: Calendar, labels: CalendarLabels): EChartsCoreOption {
  const measured = calendar.cells.map((c) => [c.hour, c.day, c.percent, c.t, c.measured, c.failed]);
  const empty: number[][] = [];
  const seen = new Set(calendar.cells.map((c) => `${c.day}:${c.hour}`));
  calendar.days.forEach((_, day) => {
    for (let hour = 0; hour < 24; hour++)
      if (!seen.has(`${day}:${hour}`)) empty.push([hour, day, 0]);
  });
  return {
    animation: false,
    grid: { left: 70, right: 8, top: 8, bottom: 56 },
    tooltip: {
      formatter: (p: { seriesIndex: number; data: number[] }) =>
        p.seriesIndex === 1
          ? labels.noData
          : labels.tooltip({
              percent: p.data[2]!,
              t: p.data[3]!,
              measured: p.data[4]!,
              failed: p.data[5]!,
            }),
    },
    xAxis: {
      type: 'category',
      data: Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0')),
      splitArea: { show: false },
    },
    yAxis: {
      type: 'category',
      data: calendar.days.map(labels.formatDay),
      inverse: true,
    },
    visualMap: {
      type: 'piecewise',
      seriesIndex: 0,
      // The percentage; the default (the last value of a data item) is the failure count.
      dimension: 2,
      orient: 'horizontal',
      left: 'center',
      bottom: 0,
      itemWidth: 12,
      itemHeight: 12,
      textGap: 4,
      pieces: BANDS.map((b, i) => ({
        min: b.min,
        max: BANDS[i + 1]?.min ?? 100.0001,
        color: b.color,
        label: i + 1 < BANDS.length ? `${b.min}–${BANDS[i + 1]!.min} %` : `≥ ${b.min} %`,
      })),
    },
    series: [
      {
        type: 'heatmap',
        data: measured,
        progressive: 0,
        itemStyle: { borderColor: 'transparent', borderWidth: 1 },
        emphasis: { disabled: true },
      },
      {
        type: 'heatmap',
        data: empty,
        progressive: 0,
        itemStyle: {
          color: 'rgba(134, 142, 150, 0.18)',
          borderColor: 'transparent',
          borderWidth: 1,
        },
        emphasis: { disabled: true },
      },
    ],
  };
}

/** The availability calendar (DESIGN §11.1, §12.1: day × hour), with its summary (G6). */
export function AvailabilityCalendar({
  from,
  to,
  monitors,
  monitor,
  onMonitor,
}: {
  from: number;
  to: number;
  monitors: readonly MonitorView[];
  monitor: number | null;
  onMonitor: (id: number | null) => void;
}) {
  const t = useT();
  const { language } = useI18n();
  const scheme = useComputedColorScheme('light');
  const hours = useAvailability(from, to, monitor);
  const calendar = useMemo(() => calendarCells(hours.data ?? [], from, to), [hours.data, from, to]);
  const total = useMemo(() => summary(calendar), [calendar]);
  const formatDay = useMemo(() => {
    const f = new Intl.DateTimeFormat(language, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
    return (ms: number) => f.format(new Date(ms));
  }, [language]);
  const formatHour = useMemo(() => {
    const f = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' });
    return (ms: number) => f.format(new Date(ms));
  }, [language]);
  const option = useMemo(
    () =>
      calendarOption(calendar, {
        noData: t('history-calendar-no-data'),
        formatDay,
        tooltip: (c) =>
          t('history-calendar-tooltip', {
            time: formatHour(c.t),
            percent: percentText(c.percent),
            failed: c.failed,
            measured: c.measured,
          }),
      }),
    [calendar, t, formatDay, formatHour],
  );

  const element = useRef<HTMLDivElement>(null);
  const instance = useRef<echarts.ECharts | null>(null);
  const height = Math.max(120, calendar.days.length * ROW_HEIGHT + 70);
  useEffect(() => {
    const el = element.current;
    if (!el) return;
    let chart: echarts.ECharts | null = null;
    const draw = () => {
      if (el.clientWidth === 0) return;
      if (!chart) {
        chart = echarts.init(el, scheme === 'dark' ? 'dark' : undefined);
        instance.current = chart;
      }
      chart.resize();
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(el);
    return () => {
      observer.disconnect();
      chart?.dispose();
      instance.current = null;
    };
  }, [scheme]);
  useEffect(() => {
    instance.current?.setOption({ ...option, backgroundColor: 'transparent' }, { notMerge: true });
  }, [option, scheme, height]);

  return (
    <Paper withBorder radius="md" p="md">
      <Group justify="space-between" mb="xs" gap="xs">
        <Title order={4}>{t('history-calendar-title')}</Title>
        <Group gap="xs">
          <Select
            size="xs"
            aria-label={t('history-calendar-monitor')}
            data={[
              { value: 'all', label: t('history-calendar-all-monitors') },
              ...monitors.map((m) => ({ value: String(m.id), label: monitorName(t, m) })),
            ]}
            value={monitor === null ? 'all' : String(monitor)}
            onChange={(v) => onMonitor(!v || v === 'all' ? null : Number(v))}
            allowDeselect={false}
            w={220}
          />
          <ExportMenu chart={() => instance.current} name="availability" />
        </Group>
      </Group>
      <Text size="sm" mb="xs">
        {total.percent === null
          ? t('history-calendar-empty')
          : t('history-calendar-summary', {
              percent: percentText(total.percent),
              hours: total.hours,
            })}
        {total.worst && total.worst.percent < 100 && (
          <>
            {' '}
            {t('history-calendar-worst', {
              day: formatDay(total.worst.day),
              percent: percentText(total.worst.percent),
            })}
          </>
        )}
      </Text>
      <div
        ref={element}
        style={{ width: '100%', height }}
        role="img"
        aria-label={t('history-calendar-title')}
      />
      <Text size="xs" c="dimmed">
        {t('history-calendar-hint')}
      </Text>
    </Paper>
  );
}
