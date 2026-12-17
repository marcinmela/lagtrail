// The Monitors tab's two charts as ECharts options (mockup 03; ADR 006, ADR 020): the
// SmokePing-style latency chart (p10–p90 band + median of the selected monitor, medians of the
// compared ones, bucket maximum, stalled
// ticks) and the failures chart (timeouts and errors per bucket), both on the same time axis
// with the same zoom, so `echarts.connect` keeps them in step. Gaps (sleep, network change, …)
// are their own grey band: no measurement is not loss.
//
// ADR 006: no animation, interleaved typed arrays, lost probes as NaN (never zero), no `lttb`,
// band series ≤ ~3000 points. Pure functions, so the tests check them without a canvas, and the
// S04 chart benchmark measures exactly these options (`spikes/chartsBench`).

import type { EChartsCoreOption } from 'echarts/core';
import { interleave, interleaveNonZero, type ChartRows } from './series';

/** Colours of the compared monitors (mockup 03: blue, orange, teal, violet). */
export const PALETTE = ['#2563EB', '#D97706', '#0D9488', '#7C3AED'] as const;
const GAP_COLOR = 'rgba(148, 163, 184, 0.28)';
const STALLED_COLOR = '#EA580C';

export interface ChartSeries {
  id: number;
  name: string;
  color: string;
  rows: ChartRows;
  /** The selected monitor: its stalled ticks (and, if asked for, bucket maximum) are drawn. */
  primary: boolean;
}

export interface ChartGap {
  start: number;
  end: number;
  label: string;
}

export interface ChartLabels {
  /** Unit of the latency axis ("ms"). */
  ms: string;
  max: string;
  stalled: string;
  gaps: string;
  /** Unit after the failure axis values ("%"). */
  percent: string;
  lost: string;
  errors: string;
  formatTime(ms: number): string;
}

export interface Range {
  from: number;
  to: number;
}

/** Both charts' margins, so their time axes line up. */
const GRID = { left: 52, right: 20 };

/**
 * The zoom of both charts. The ids are the same in both, so a zoom in one reaches the other
 * through `echarts.connect`. Only the lower chart shows the slider.
 */
export function zoomComponents(slider: boolean) {
  return [
    { type: 'inside', id: 'zoom-inside', xAxisIndex: 0, filterMode: 'filter' },
    {
      type: 'slider',
      id: 'zoom-slider',
      xAxisIndex: 0,
      filterMode: 'filter',
      show: slider,
      height: 18,
      bottom: 4,
      showDetail: false,
      brushSelect: false,
    },
  ];
}

function timeAxis(range: Range, showLabels: boolean) {
  return {
    type: 'time',
    min: range.from,
    max: range.to,
    axisLabel: { show: showLabels, hideOverlap: true },
    splitLine: { show: false },
  };
}

function gapSeries(gaps: readonly ChartGap[], name: string) {
  return {
    type: 'line',
    id: 'gaps',
    name,
    data: [],
    color: GAP_COLOR,
    silent: true,
    markArea: {
      silent: true,
      itemStyle: { color: GAP_COLOR },
      label: { show: false },
      data: gaps.map((g) => [{ xAxis: g.start, name: g.label }, { xAxis: g.end }]),
    },
  };
}

function width(rows: ChartRows): Float64Array {
  const w = new Float64Array(rows.t.length);
  for (let i = 0; i < w.length; i++) w[i] = rows.p90[i]! - rows.p10[i]!;
  return w;
}

const LINE = {
  type: 'line',
  showSymbol: false,
  symbol: 'none',
  connectNulls: false,
  dimensions: ['time', 'ms'],
  emphasis: { disabled: true },
};

/** The legend's series: medians and the gap band (the band series share their monitor's name).
 *  One line that scrolls: wrapped onto a second line, four monitors with the maximum covered the
 *  time axis's labels. */
function legend(series: readonly ChartSeries[], extra: string[]) {
  return {
    type: 'scroll',
    bottom: 0,
    left: 'center',
    itemWidth: 14,
    itemHeight: 4,
    data: [...series.map((s) => s.name), ...extra],
  };
}

function tooltip(series: readonly ChartSeries[], labels: ChartLabels, failures: boolean) {
  const byId = new Map(series.map((s) => [s.id, s]));
  const fmt = (v: number) => (Number.isFinite(v) ? v.toFixed(v < 10 ? 2 : 1) : '—');
  return {
    trigger: 'axis',
    axisPointer: { type: 'line', animation: false },
    confine: true,
    formatter: (params: unknown) => {
      const list = (Array.isArray(params) ? params : [params]) as {
        seriesId?: string;
        value?: ArrayLike<number>;
        axisValue?: number;
        marker?: string;
      }[];
      const time = list[0]?.axisValue ?? (list[0]?.value ? list[0].value[0] : undefined);
      const lines: string[] = time === undefined ? [] : [labels.formatTime(time)];
      for (const p of list) {
        const [id, part] = (p.seriesId ?? '').split(':');
        const s = byId.get(Number(id));
        if (!s || !p.value) continue;
        const v = p.value[1]!;
        if (!failures && part === 'p50') {
          const i = lowerBound(s.rows.t, p.value[0]!);
          const band =
            i < s.rows.t.length && Number.isFinite(s.rows.p10[i]!)
              ? ` (${fmt(s.rows.p10[i]!)}–${fmt(s.rows.p90[i]!)})`
              : '';
          lines.push(`${p.marker ?? ''}${escape(s.name)}: ${fmt(v)} ${labels.ms}${band}`);
        } else if (failures && part === 'fail') {
          const i = lowerBound(s.rows.failT, p.value[0]!);
          const lost = s.rows.lostPct[i] ?? 0;
          const errors = s.rows.errorPct[i] ?? 0;
          lines.push(
            `${p.marker ?? ''}${escape(s.name)}: ${labels.lost} ${fmt(lost)} ${labels.percent}, ` +
              `${labels.errors} ${fmt(errors)} ${labels.percent}`,
          );
        }
      }
      return lines.join('<br/>');
    },
  };
}

function escape(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** First index with `t[i] >= value`. */
function lowerBound(t: Float64Array, value: number): number {
  let lo = 0;
  let hi = t.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (t[mid]! < value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * The latency chart: the selected monitor's p10–p90 band and median, the compared monitors'
 * medians, the gaps behind them. The
 * selected monitor's bucket maximum only with `showMax`: it widens the axis to every spike, and a
 * series hidden through the legend still cost 16 ms a pan step in WKWebView (ADR 020).
 */
export function latencyOption(
  series: readonly ChartSeries[],
  gaps: readonly ChartGap[],
  range: Range,
  labels: ChartLabels,
  showMax = false,
): EChartsCoreOption {
  const out: object[] = [gapSeries(gaps, labels.gaps)];
  let hasStalled = false;
  for (const s of series) {
    const stack = `band:${s.id}`;
    // Stack the band's width on p10 whatever the sign: ECharts stacks negative and positive values
    // apart by default, which put the Wi-Fi signal's band (negative dBm, S20) at zero.
    const stackStrategy = 'all';
    // Only the selected monitor gets its p10–p90 band; compared ones are median lines. Three
    // bands doubled the pan cost on slow machines (ADR 020, decision 4).
    if (s.primary) {
      out.push(
        {
          ...LINE,
          id: `${s.id}:p10`,
          name: s.name,
          data: interleave(s.rows.t, s.rows.p10),
          stack,
          stackStrategy,
          color: s.color,
          lineStyle: { opacity: 0 },
          silent: true,
          tooltip: { show: false },
        },
        {
          ...LINE,
          id: `${s.id}:band`,
          name: s.name,
          data: interleave(s.rows.t, width(s.rows)),
          stack,
          stackStrategy,
          color: s.color,
          lineStyle: { opacity: 0 },
          areaStyle: { color: s.color, opacity: 0.18 },
          silent: true,
          tooltip: { show: false },
        },
      );
    }
    out.push({
      ...LINE,
      id: `${s.id}:p50`,
      name: s.name,
      data: interleave(s.rows.t, s.rows.p50),
      color: s.color,
      lineStyle: { width: s.primary ? 1.8 : 1.4 },
      z: s.primary ? 4 : 3,
    });
    if (s.primary && showMax) {
      out.push({
        type: 'scatter',
        id: `${s.id}:max`,
        name: labels.max,
        data: interleave(s.rows.t, s.rows.max),
        dimensions: ['time', 'ms'],
        symbolSize: 3,
        color: s.color,
        itemStyle: { opacity: 0.55 },
        tooltip: { show: false },
      });
    }
    if (s.primary) {
      if (s.rows.stalledT.length > 0) {
        hasStalled = true;
        out.push({
          type: 'scatter',
          id: `${s.id}:stalled`,
          name: labels.stalled,
          data: interleave(s.rows.stalledT, s.rows.stalledV),
          dimensions: ['time', 'ms'],
          symbol: 'emptyCircle',
          symbolSize: 6,
          color: STALLED_COLOR,
          tooltip: { show: false },
        });
      }
    }
  }
  const extra = [
    ...(showMax ? [labels.max] : []),
    ...(hasStalled ? [labels.stalled] : []),
    labels.gaps,
  ];
  return {
    animation: false,
    grid: { ...GRID, top: 28, bottom: 52 },
    legend: legend(series, extra),
    tooltip: tooltip(series, labels, false),
    xAxis: timeAxis(range, true),
    yAxis: {
      type: 'value',
      // From zero for times; for the Wi-Fi signal (negative dBm, S20) from below its lowest value.
      min: (extent: { min: number }) => (extent.min < 0 ? Math.floor(extent.min / 10) * 10 : 0),
      name: labels.ms,
      nameGap: 10,
      splitNumber: 4,
    },
    dataZoom: zoomComponents(false),
    series: out,
  };
}

/** The failures chart: timeouts and errors as a share of each bucket's probes, per monitor. */
export function failuresOption(
  series: readonly ChartSeries[],
  gaps: readonly ChartGap[],
  range: Range,
  labels: ChartLabels,
): EChartsCoreOption {
  const out: object[] = [gapSeries(gaps, labels.gaps)];
  for (const s of series) {
    const failed = new Float64Array(s.rows.failT.length);
    for (let i = 0; i < failed.length; i++) failed[i] = s.rows.lostPct[i]! + s.rows.errorPct[i]!;
    out.push({
      type: 'bar',
      id: `${s.id}:fail`,
      name: s.name,
      // Only buckets that lost something: a quiet week is a few bars, not thousands of zeros.
      data: interleaveNonZero(s.rows.failT, failed),
      dimensions: ['time', 'percent'],
      color: s.color,
      barMaxWidth: 6,
      barMinWidth: 1,
      barGap: '0%',
    });
  }
  return {
    animation: false,
    grid: { ...GRID, top: 16, bottom: 52 },
    legend: { show: false },
    tooltip: tooltip(series, labels, true),
    xAxis: timeAxis(range, true),
    yAxis: {
      type: 'value',
      min: 0,
      max: (extent: { max: number }) =>
        Math.min(100, Math.max(10, Math.ceil(extent.max / 10) * 10)),
      splitNumber: 2,
      axisLabel: { formatter: `{value} ${labels.percent}` },
    },
    dataZoom: zoomComponents(true),
    series: out,
  };
}
