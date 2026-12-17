// The Wi-Fi tab's charts as ECharts options (ADR 006): no animation, typed arrays, 'minmax'
// sampling for the signal. Pure functions, tested without a canvas.
import type { EChartsCoreOption } from 'echarts/core';
import { FAIR_RSSI_DBM, WEAK_RSSI_DBM } from './format';
import type { Band, Neighbour, SignalPoint } from './types';

export const COLORS = {
  rssi: '#2563EB',
  noise: '#9CA3AF',
  weak: '#DC2626',
  fair: '#D97706',
  current: '#0D9488',
} as const;

export interface SignalLabels {
  rssi: string;
  noise: string;
  weak: string;
  fair: string;
  unit: string;
  formatTime(ms: number): string;
}

/** Points further apart than this are not joined: a sleep or a pause is a gap, not a line. */
export const MAX_GAP_MS = 5 * 60_000;

/** `[t0, v0, t1, v1, …]`, a missing value as NaN, and a NaN break across every gap. */
export function interleave(
  points: readonly SignalPoint[],
  pick: (p: SignalPoint) => number | null,
) {
  const out: number[] = [];
  points.forEach((p, i) => {
    const previous = points[i - 1];
    if (previous && p.t - previous.t > MAX_GAP_MS) out.push(previous.t + 1, NaN);
    out.push(p.t, pick(p) ?? NaN);
  });
  return Float64Array.from(out);
}

/** The signal over time (B2): RSSI and noise, with the fair and weak thresholds. */
export function signalOption(
  points: readonly SignalPoint[],
  range: { from: number; to: number },
  labels: SignalLabels,
): EChartsCoreOption {
  const line = (name: string, color: string, data: Float64Array, width: number) => ({
    type: 'line',
    name,
    data,
    dimensions: ['time', 'dBm'],
    color,
    showSymbol: points.length < 40,
    symbolSize: 4,
    sampling: 'minmax',
    connectNulls: false,
    lineStyle: { width },
  });
  const rssi = line(
    labels.rssi,
    COLORS.rssi,
    interleave(points, (p) => p.rssiDbm),
    1.6,
  );
  return {
    animation: false,
    grid: { left: 52, right: 20, top: 32, bottom: 32 },
    legend: { top: 0, left: 'center', itemWidth: 14, itemHeight: 4 },
    tooltip: {
      trigger: 'axis',
      valueFormatter: (v: number) => (Number.isFinite(v) ? `${v} ${labels.unit}` : '–'),
    },
    xAxis: {
      type: 'time',
      min: range.from,
      max: range.to,
      axisLabel: { formatter: (v: number) => labels.formatTime(v), hideOverlap: true },
    },
    yAxis: {
      type: 'value',
      name: labels.unit,
      nameGap: 10,
      max: (extent: { max: number }) => Math.min(0, Math.ceil(extent.max / 10) * 10 + 10),
      min: (extent: { min: number }) => Math.max(-110, Math.floor(extent.min / 10) * 10 - 10),
    },
    series: [
      {
        ...rssi,
        markLine: {
          silent: true,
          symbol: 'none',
          label: { formatter: '{b}', position: 'insideEndTop' },
          data: [
            { name: labels.fair, yAxis: FAIR_RSSI_DBM, lineStyle: { color: COLORS.fair } },
            { name: labels.weak, yAxis: WEAK_RSSI_DBM, lineStyle: { color: COLORS.weak } },
          ],
        },
      },
      line(
        labels.noise,
        COLORS.noise,
        interleave(points, (p) => p.noiseDbm),
        1,
      ),
    ],
  };
}

/** The 20 MHz channels a network covers, as a span of channel numbers for the chart. */
export function channelSpan(band: Band, channel: number, width: number): [number, number] {
  const w = Math.max(20, width);
  if (band === '2.4 GHz') {
    // 5 MHz between channel numbers: a 20 MHz channel spans ±2.
    return [channel - w / 10, channel + w / 10];
  }
  // 5 and 6 GHz: 4 numbers per 20 MHz, in blocks aligned as the Rust analysis has them.
  const n = w / 20;
  const step = 4 * n;
  const base = band === '5 GHz' ? (channel >= 149 ? 149 : 36) : 1;
  if (channel < base) return [channel - 2, channel + 2];
  const start = base + Math.floor((channel - base) / step) * step;
  return [start - 2, start + 4 * (n - 1) + 2];
}

export interface ChannelLabels {
  hidden: string;
  unit: string;
  channel: string;
  /** Replaces network names while a screenshot hides them. */
  mask: ((name: string) => string) | null;
}

/** The floor of the channel chart (dBm). */
const FLOOR = -100;

/** The radio environment of one band (B4): each network as a trapezoid over its channels. */
export function channelOption(
  networks: readonly Neighbour[],
  band: Band,
  labels: ChannelLabels,
): EChartsCoreOption {
  const own = networks.filter((n) => n.band === band && n.channel !== null && n.rssiDbm !== null);
  const series = own.map((n, i) => {
    const [lo, hi] = channelSpan(band, n.channel!, n.channelWidthMhz ?? 20);
    const rise = band === '2.4 GHz' ? 0.6 : 1;
    const name = n.ssid ?? labels.hidden;
    return {
      type: 'line',
      id: `n${i}`,
      name: labels.mask ? labels.mask(name) : name,
      data: [
        [lo, FLOOR],
        [lo + rise, n.rssiDbm],
        [hi - rise, n.rssiDbm],
        [hi, FLOOR],
      ],
      showSymbol: false,
      lineStyle: { width: n.current ? 2.5 : 1.2 },
      areaStyle: { opacity: n.current ? 0.25 : 0.08 },
      ...(n.current ? { color: COLORS.current, z: 5 } : {}),
    };
  });
  // The axis covers every network's whole span (a 160 MHz network reaches far past its primary).
  const spans = own.map((n) => channelSpan(band, n.channel!, n.channelWidthMhz ?? 20));
  const lo = spans.length ? Math.min(...spans.map((s) => s[0])) : 1;
  const hi = spans.length ? Math.max(...spans.map((s) => s[1])) : 14;
  const pad = band === '2.4 GHz' ? 3 : 4;
  return {
    animation: false,
    grid: { left: 52, right: 20, top: 16, bottom: 36 },
    tooltip: { trigger: 'item' },
    xAxis: {
      type: 'value',
      name: labels.channel,
      nameLocation: 'middle',
      nameGap: 24,
      min: band === '2.4 GHz' ? -1 : lo - pad,
      max: band === '2.4 GHz' ? 15 : hi + pad,
      // 2.4 GHz: every channel; 5 and 6 GHz: ECharts picks, in steps of whole 20 MHz channels.
      ...(band === '2.4 GHz' ? { interval: 1 } : { minInterval: 4 }),
    },
    yAxis: { type: 'value', min: FLOOR, max: -20, name: labels.unit, nameGap: 10 },
    series,
  };
}
