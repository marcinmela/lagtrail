// SPIKE (S04, risk R6): benchmark scenarios. Each builds an ECharts option from prepared
// synthetic data; sizes are chosen to bracket the real use cases (DESIGN §5.5, §12.1).
import type { EChartsCoreOption } from 'echarts/core';
import {
  type ChartLabels,
  type ChartSeries,
  failuresOption,
  latencyOption,
  PALETTE,
} from '../../tabs/monitors/chartOption';
import { type AggSeries, chartRows, spliceRows, type RawSeries } from '../../tabs/monitors/series';
import {
  type Aggregates,
  aggregate,
  generateLatency,
  heatmapCells,
  interleave,
  SERIES_START_MS,
} from './data';

type Sampling = 'lttb' | 'minmax' | 'average' | undefined;

export interface Scenario {
  id: string;
  description: string;
  points: number;
  option: () => EChartsCoreOption;
  /** Run the zoom steps and the pan sequence (time-series charts only). */
  zoom: boolean;
  exports: ('png' | 'svg')[];
  repeats: number;
}

export interface BenchData {
  /** 1 000 000 samples at 1 s: 11.6 days of one 1-second monitor. */
  raw1m: Float64Array;
  /** 60 480 samples at 10 s: one week of one 10-second monitor. */
  week10s: Float64Array;
  /** Per-minute aggregates of `week10s` (10 080 buckets). */
  aggWeek: Aggregates;
  /** 5-minute aggregates of `week10s` (2016 buckets, about one per pixel column). */
  aggWeek5m: Aggregates;
  /** Per-minute aggregates of `raw1m` (~16 700 buckets). */
  agg1m: Aggregates;
  /** Three more weeks at 10 s (S16: the Monitors tab compares monitors of one type). */
  monitorWeeks: Float64Array[];
  ms: Record<string, number>;
}

export function prepareData(): BenchData {
  const ms: Record<string, number> = {};
  const time = <T>(label: string, f: () => T): T => {
    const t0 = performance.now();
    const v = f();
    ms[label] = Math.round(performance.now() - t0);
    return v;
  };
  const raw1m = time('generate 1M', () => generateLatency(1_000_000, 1_000, 1));
  const week10s = time('generate week@10s', () => generateLatency(60_480, 10_000, 3));
  const aggWeek = time('aggregate week → 1 min', () => aggregate(week10s, 60_000));
  const aggWeek5m = time('aggregate week → 5 min', () => aggregate(week10s, 300_000));
  const agg1m = time('aggregate 1M → 1 min', () => aggregate(raw1m, 60_000));
  const monitorWeeks = time('generate 3 weeks@10s', () =>
    [11, 12, 13].map((seed) => generateLatency(60_480, 10_000, seed)),
  );
  return { raw1m, week10s, aggWeek, aggWeek5m, agg1m, monitorWeeks, ms };
}

const timeAxes = {
  animation: false,
  grid: { left: 56, right: 24, top: 32, bottom: 72 },
  xAxis: { type: 'time' },
  yAxis: { type: 'value', name: 'ms', min: 0 },
  dataZoom: [{ type: 'inside' }, { type: 'slider', bottom: 16 }],
};

function lineOption(
  data: Float64Array | (number | null)[][],
  sampling: Sampling,
  connectNulls = false,
) {
  return {
    ...timeAxes,
    series: [
      {
        type: 'line',
        name: 'latency',
        data,
        dimensions: ['time', 'latency'],
        sampling,
        showSymbol: false,
        symbol: 'none',
        lineStyle: { width: 1 },
        connectNulls,
      },
    ],
  };
}

/** SmokePing-style band: p10..p90 as a stacked area, p50 as a line. */
function bandOption(a: Aggregates) {
  const width = new Float64Array(a.t.length);
  for (let i = 0; i < width.length; i++) width[i] = a.p90[i]! - a.p10[i]!;
  const common = { type: 'line', showSymbol: false, symbol: 'none', dimensions: ['time', 'ms'] };
  return {
    ...timeAxes,
    series: [
      {
        ...common,
        name: 'p10',
        data: interleave(a.t, a.p10),
        stack: 'band',
        lineStyle: { opacity: 0 },
      },
      {
        ...common,
        name: 'p10–p90',
        data: interleave(a.t, width),
        stack: 'band',
        lineStyle: { opacity: 0 },
        areaStyle: { opacity: 0.3 },
      },
      { ...common, name: 'p50', data: interleave(a.t, a.p50), lineStyle: { width: 1 } },
    ],
  };
}

/**
 * `progressive: 0` draws all cells in one frame. The ECharts default (400 cells per frame
 * above 3000 cells) spreads a big heatmap over many frames; `heatmap-flows-progressive`
 * measures that default.
 */
function heatmapOption(
  xLabels: string[],
  yLabels: string[],
  cells: Float64Array,
  max: number,
  /** `null` leaves the key out, so ECharts uses its default. */
  progressive: number | null = 0,
) {
  return {
    animation: false,
    grid: { left: 64, right: 24, top: 32, bottom: 72 },
    xAxis: { type: 'category', data: xLabels },
    yAxis: { type: 'category', data: yLabels },
    visualMap: { min: 0, max, orient: 'horizontal', left: 'center', bottom: 8, calculable: false },
    series: [
      {
        type: 'heatmap',
        data: cells,
        dimensions: ['x', 'y', 'value'],
        // Leave the key out for the default: an explicit `undefined` would override it.
        ...(progressive === null ? {} : { progressive }),
      },
    ],
  };
}

const labels = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i));

function toRows(series: Float64Array): (number | null)[][] {
  const rows = new Array<(number | null)[]>(series.length / 2);
  for (let i = 0; i < rows.length; i++) {
    const v = series[2 * i + 1]!;
    rows[i] = [series[2 * i]!, Number.isNaN(v) ? null : v];
  }
  return rows;
}

/** Flow heatmap: attempts × source ports; every 9th port is a dead flow (a stripe). */
const flows = (attempts: number, ports: number, seed: number, progressive: number | null = 0) =>
  heatmapOption(
    labels(attempts, (i) => `${i + 1}`),
    labels(ports, (i) => `${40000 + i}`),
    heatmapCells(attempts, ports, seed, (_x, y, r) => (y % 9 === 4 || r() < 0.02 ? 0 : 1)),
    1,
    progressive,
  );

/** Availability calendar: 365 days × 24 hours, availability in %. */
const calendar = (progressive: number | null) =>
  heatmapOption(
    labels(24, (h) => `${h}`.padStart(2, '0')),
    labels(365, (i) => `day ${i + 1}`),
    heatmapCells(24, 365, 5, (_x, _y, r) => (r() < 0.03 ? 90 + r() * 10 : 100)),
    100,
    progressive,
  );

const WEEK_MS = 7 * 86_400_000;
const monitorLabels: ChartLabels = {
  ms: 'ms',
  max: 'Maximum',
  stalled: 'Late tick',
  gaps: 'No measurement',
  percent: '%',
  lost: 'timeouts',
  errors: 'errors',
  formatTime: (ms) => new Date(ms).toISOString(),
};

/** Spike aggregates as the tab's decoded series (no errors in the generator). */
function asAggSeries(a: Aggregates): AggSeries {
  return {
    resolution: '5m',
    t: a.t,
    n: Float64Array.from(a.n),
    lost: Float64Array.from(a.lost),
    errors: new Float64Array(a.t.length),
    p10: a.p10,
    p50: a.p50,
    p90: a.p90,
    max: a.max,
  };
}

/** Raw samples of an interleaved spike series in `[from, to)`, as the tab decodes them. */
function asRawSeries(series: Float64Array, from: number, to: number): RawSeries {
  const t: number[] = [];
  const value: number[] = [];
  for (let i = 0; i < series.length; i += 2) {
    if (series[i]! < from || series[i]! >= to) continue;
    t.push(series[i]!);
    value.push(series[i + 1]!);
  }
  return {
    resolution: 'raw',
    t: Float64Array.from(t),
    value: Float64Array.from(value),
    status: Float64Array.from(value, (v) => (Number.isNaN(v) ? 1 : 0)),
    late: Float64Array.from(value, () => 2),
    seq: new Float64Array(t.length),
  };
}

/**
 * The Monitors tab's charts (S16, ADR 020) built by the tab's own option functions: three
 * 10 s monitors over a week in 5-minute buckets, with a sleep and a network change as gaps.
 * `zoomed`: the state after zooming to six hours, raw samples spliced into the week.
 */
function monitorCharts(
  d: BenchData,
  chart: 'latency' | 'failures',
  zoomed = false,
  maximum = false,
) {
  const from = SERIES_START_MS;
  const range = { from, to: from + WEEK_MS };
  const window = { from: from + 3 * 86_400_000, to: from + 3 * 86_400_000 + 6 * 3_600_000 };
  const names = ['DNS 192.0.2.53', 'DNS router', 'DNS 203.0.113.53'];
  const series: ChartSeries[] = d.monitorWeeks.map((week, i) => {
    let rows = chartRows(asAggSeries(aggregate(week, 300_000)), 10_000);
    if (zoomed) {
      const raw = chartRows(asRawSeries(week, window.from, window.to), 10_000);
      rows = spliceRows(rows, raw, window.from, window.to);
    }
    return { id: i + 1, name: names[i]!, color: PALETTE[i]!, rows, primary: i === 0 };
  });
  const gaps = [
    { start: from + 2 * 86_400_000, end: from + 2 * 86_400_000 + 6.5 * 3_600_000, label: 'Sleep' },
    { start: from + 5 * 86_400_000, end: from + 5 * 86_400_000 + 40_000, label: 'Network change' },
  ];
  return chart === 'latency'
    ? latencyOption(series, gaps, range, monitorLabels, maximum)
    : failuresOption(series, gaps, range, monitorLabels);
}

export function scenarios(d: BenchData): Scenario[] {
  const raw100k = d.raw1m.subarray(0, 200_000);
  const raw10k = d.week10s.subarray(0, 20_000);
  const line = (
    id: string,
    description: string,
    data: Float64Array,
    sampling: Sampling,
    extra: Partial<Scenario> = {},
  ): Scenario => ({
    id,
    description,
    points: data.length / 2,
    option: () => lineOption(data, sampling),
    zoom: true,
    exports: [],
    repeats: 3,
    ...extra,
  });
  return [
    line('line-10k-raw', 'raw samples, no sampling (~28 h at 10 s)', raw10k, undefined),
    line('line-60k-raw', 'one week at 10 s, no sampling', d.week10s, undefined),
    line('line-60k-lttb', 'one week at 10 s, `sampling: lttb`', d.week10s, 'lttb'),
    line('line-100k-raw', '100k samples at 1 s (~28 h), no sampling', raw100k, undefined, {
      exports: ['svg'],
    }),
    line('line-100k-lttb', '100k samples at 1 s, `sampling: lttb`', raw100k, 'lttb'),
    line('line-1m-raw', '1M samples at 1 s (11.6 days), no sampling', d.raw1m, undefined, {
      repeats: 2,
      exports: ['png'],
    }),
    line('line-1m-lttb', '1M samples, `sampling: lttb`, Float64Array data', d.raw1m, 'lttb', {
      exports: ['png', 'svg'],
    }),
    line('line-1m-minmax', '1M samples, `sampling: minmax` (keeps spikes)', d.raw1m, 'minmax', {
      exports: ['png'],
    }),
    {
      id: 'line-1m-lttb-connect',
      description:
        'as `line-1m-lttb` with `connectNulls: true` (lost probes do not break the line)',
      points: 1_000_000,
      option: () => lineOption(d.raw1m, 'lttb', true),
      zoom: true,
      exports: ['png'],
      repeats: 3,
    },
    {
      id: 'line-1m-lttb-rows',
      description: '1M samples, `sampling: lttb`, data as an array of `[t, v]` arrays',
      points: 1_000_000,
      option: () => lineOption(toRows(d.raw1m), 'lttb'),
      zoom: false,
      exports: [],
      repeats: 2,
    },
    {
      id: 'band-week-agg',
      description:
        'percentile band (p10–p90 + p50) from per-minute aggregates, one week (3 × 10 080)',
      points: d.aggWeek.t.length * 3,
      option: () => bandOption(d.aggWeek),
      zoom: true,
      exports: ['png', 'svg'],
      repeats: 3,
    },
    {
      id: 'band-week-agg5m',
      description: 'percentile band from 5-minute aggregates, one week (3 × 2016)',
      points: d.aggWeek5m.t.length * 3,
      option: () => bandOption(d.aggWeek5m),
      zoom: true,
      exports: ['png'],
      repeats: 3,
    },
    {
      id: 'band-1m-agg',
      description: 'percentile band from per-minute aggregates of the 1M series (3 × ~16 700)',
      points: d.agg1m.t.length * 3,
      option: () => bandOption(d.agg1m),
      zoom: true,
      exports: [],
      repeats: 3,
    },
    {
      id: 'heatmap-calendar',
      description: 'availability calendar, 365 days × 24 hours',
      points: 365 * 24,
      option: () => calendar(0),
      zoom: false,
      exports: ['png', 'svg'],
      repeats: 3,
    },
    {
      id: 'heatmap-calendar-progressive',
      description: 'as `heatmap-calendar`, with the ECharts default progressive rendering',
      points: 365 * 24,
      option: () => calendar(null),
      zoom: false,
      exports: [],
      repeats: 3,
    },
    {
      id: 'heatmap-flows',
      description: 'flow heatmap, 64 source ports × 200 attempts (dead flows as stripes)',
      points: 64 * 200,
      option: () => flows(200, 64, 6),
      zoom: false,
      exports: [],
      repeats: 3,
    },
    {
      id: 'heatmap-flows-progressive',
      description: 'as `heatmap-flows`, with the ECharts default progressive rendering',
      points: 64 * 200,
      option: () => flows(200, 64, 6, null),
      zoom: false,
      exports: [],
      repeats: 3,
    },
    {
      id: 'heatmap-flows-256k',
      description: 'flow heatmap stress test, 256 ports × 1000 attempts',
      points: 256 * 1000,
      option: () => flows(1000, 256, 7),
      zoom: false,
      exports: [],
      repeats: 2,
    },
    {
      id: 'monitors-week',
      description:
        'S16 Monitors tab latency chart: 3 monitors × one week in 5-minute buckets (band and median of the selected one, medians of two compared), gaps',
      points: 2016 * 5,
      option: () => monitorCharts(d, 'latency'),
      zoom: true,
      exports: ['png'],
      repeats: 3,
    },
    {
      id: 'monitors-week-max',
      description: 'as `monitors-week` with the selected monitor’s bucket maximum shown',
      points: 2016 * 5 + 2016,
      option: () => monitorCharts(d, 'latency', false, true),
      zoom: true,
      exports: [],
      repeats: 3,
    },
    {
      id: 'monitors-week-zoomed',
      description: 'as `monitors-week` after a zoom: six hours of raw samples spliced in',
      points: (2016 + 2160) * 5,
      option: () => monitorCharts(d, 'latency', true),
      zoom: true,
      exports: [],
      repeats: 3,
    },
    {
      id: 'monitors-week-failures',
      description:
        'S16 Monitors tab failures chart: 3 monitors × one week, bars only where probes were lost',
      points: 3 * 2016,
      option: () => monitorCharts(d, 'failures'),
      zoom: true,
      exports: [],
      repeats: 3,
    },
  ];
}
