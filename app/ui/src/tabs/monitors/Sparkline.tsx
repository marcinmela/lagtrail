import type { Series } from './series';

/**
 * The points of a sparkline path over `[from, to)`: the median of each 1-minute bucket, broken
 * where a bucket is missing or has no value. One `M … L …` run per unbroken stretch.
 */
export function sparkPath(
  series: Series | undefined,
  from: number,
  to: number,
  width: number,
  height: number,
): string {
  if (!series || series.resolution === 'raw' || series.t.length === 0) return '';
  let max = -Infinity;
  let min = Infinity;
  for (let i = 0; i < series.p50.length; i++) {
    const v = series.p50[i]!;
    if (!Number.isFinite(v)) continue;
    max = Math.max(max, v);
    min = Math.min(min, v);
  }
  if (!Number.isFinite(max) || max === 0) return '';
  // Times from zero; the Wi-Fi signal (negative dBm, S20) between its lowest and highest value.
  const lo = max > 0 ? 0 : min - 1;
  const x = (t: number) => ((t - from) / Math.max(to - from, 1)) * width;
  const y = (v: number) => height - 1 - ((v - lo) / (max - lo)) * (height - 2);
  const parts: string[] = [];
  let previous = -Infinity;
  for (let i = 0; i < series.t.length; i++) {
    const t = series.t[i]!;
    const v = series.p50[i]!;
    if (!Number.isFinite(v)) {
      previous = -Infinity;
      continue;
    }
    const joined = t - previous <= 60_000;
    parts.push(`${joined ? 'L' : 'M'}${x(t).toFixed(1)} ${y(v).toFixed(1)}`);
    previous = t;
  }
  return parts.join(' ');
}

const COLORS = { ok: '#2563EB', warn: '#D97706', down: '#DC2626', off: '#94A3B8' } as const;

/**
 * The last hour of one monitor in the list (mockup 03): the median line, and red ticks for
 * minutes that lost probes. Kinds without a value show only the ticks, on a grey base line.
 */
export function Sparkline({
  series,
  from,
  to,
  tone,
  label,
  width = 120,
  height = 26,
}: {
  series: Series | undefined;
  from: number;
  to: number;
  tone: keyof typeof COLORS;
  label: string;
  width?: number;
  height?: number;
}) {
  const path = sparkPath(series, from, to, width, height);
  const ticks: number[] = [];
  if (series && series.resolution !== 'raw') {
    for (let i = 0; i < series.t.length; i++) {
      if (series.lost[i]! + series.errors[i]! > 0) {
        ticks.push(((series.t[i]! - from) / Math.max(to - from, 1)) * width);
      }
    }
  }
  return (
    <svg width={width} height={height} role="img" aria-label={label}>
      {!path && series && series.t.length > 0 && (
        <line x1={0} x2={width} y1={height / 2} y2={height / 2} stroke={COLORS.off} />
      )}
      {path && <path d={path} fill="none" stroke={COLORS[tone]} strokeWidth={1.4} />}
      {ticks.map((x) => (
        <line key={x} x1={x} x2={x} y1={height - 6} y2={height} stroke={COLORS.down} />
      ))}
    </svg>
  );
}
