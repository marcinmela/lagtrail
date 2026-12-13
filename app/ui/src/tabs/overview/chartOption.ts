// The "Latency and loss" chart as an ECharts option (ADR 006): no animation, lost probes as
// gaps (NaN, never zeros), no sampling (a scan has a few dozen points), series as interleaved
// typed arrays. A pure function, so it is tested without a canvas.

import type { EChartsCoreOption } from 'echarts/core';
import type { Chart, Point } from './types';

/** Series colours of mockup 01. */
export const SERIES_COLORS = {
  gateway: '#0D9488',
  internet: '#2563EB',
  dns: '#7C3AED',
  loss: '#DC2626',
} as const;

export interface ChartLabels {
  gateway: string;
  internet: string;
  dns: string;
  loss: string;
  latencyAxis: string;
  /** Unit after the loss axis values ("%"). */
  lossUnit: string;
}

/** `[t0, v0, t1, v1, …]`, a gap as NaN. */
export function interleave(points: readonly Point[]): Float64Array {
  const data = new Float64Array(points.length * 2);
  points.forEach(([t, v], i) => {
    data[2 * i] = t;
    data[2 * i + 1] = v ?? NaN;
  });
  return data;
}

function line(name: string, color: string, points: readonly Point[]) {
  return {
    type: 'line',
    name,
    data: interleave(points),
    dimensions: ['time', 'value'],
    xAxisIndex: 0,
    yAxisIndex: 0,
    color,
    showSymbol: points.length < 40,
    symbolSize: 4,
    connectNulls: false,
    lineStyle: { width: 1.6 },
  };
}

/** Latency lines on top, loss bars below, on one time axis. */
export function chartOption(chart: Chart, labels: ChartLabels): EChartsCoreOption {
  return {
    animation: false,
    grid: [
      { left: 56, right: 16, top: 32, height: '58%' },
      { left: 56, right: 16, bottom: 28, height: '16%' },
    ],
    legend: { top: 0, left: 'center', itemWidth: 14, itemHeight: 4 },
    tooltip: { trigger: 'axis' },
    xAxis: [
      { type: 'time', gridIndex: 0, axisLabel: { show: false } },
      { type: 'time', gridIndex: 1 },
    ],
    yAxis: [
      { type: 'value', gridIndex: 0, min: 0, name: labels.latencyAxis },
      {
        type: 'value',
        gridIndex: 1,
        min: 0,
        max: 100,
        splitNumber: 2,
        // A name above the small loss grid would overlap the latency axis: label the values.
        axisLabel: { formatter: `{value} ${labels.lossUnit}` },
      },
    ],
    axisPointer: { link: [{ xAxisIndex: 'all' }] },
    series: [
      line(labels.gateway, SERIES_COLORS.gateway, chart.gateway),
      line(labels.internet, SERIES_COLORS.internet, chart.internet),
      line(labels.dns, SERIES_COLORS.dns, chart.dns),
      {
        type: 'bar',
        name: labels.loss,
        data: interleave(chart.loss),
        dimensions: ['time', 'value'],
        xAxisIndex: 1,
        yAxisIndex: 1,
        color: SERIES_COLORS.loss,
        barMaxWidth: 6,
      },
    ],
  };
}
