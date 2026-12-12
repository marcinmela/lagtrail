// SPIKE (S04, risk R6): synthetic latency data for the chart benchmark.
// Deterministic (seeded) so every WebView renders exactly the same data. No real network data.

/** Monday 2026-01-05 00:00 UTC: an arbitrary, fixed start of the synthetic series. */
export const SERIES_START_MS = Date.UTC(2026, 0, 5);

/** Small, fast, seeded PRNG (mulberry32). Returns numbers in [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A latency series as one interleaved `Float64Array` `[t0, v0, t1, v1, …]` (ECharts accepts
 * a typed array as `series.data`). `t` is Unix ms, `v` is latency in ms or `NaN` for a lost
 * probe. The model: ~12 ms base, a daily wave, slow random walk, jitter, 1 % spikes,
 * 0.5 % random loss and one 10-minute outage per ~day.
 */
export function generateLatency(points: number, stepMs: number, seed = 1): Float64Array {
  const rand = mulberry32(seed);
  const out = new Float64Array(points * 2);
  const day = 86_400_000;
  const outageEvery = Math.max(1, Math.round(day / stepMs));
  const outageLength = Math.max(1, Math.round(600_000 / stepMs));
  let walk = 0;
  for (let i = 0; i < points; i++) {
    const t = SERIES_START_MS + i * stepMs;
    walk = Math.max(-4, Math.min(8, walk + (rand() - 0.5) * 0.2));
    const daily = 3 * Math.sin((2 * Math.PI * (t % day)) / day);
    const jitter = -Math.log(1 - rand()) * 1.5;
    const spike = rand() < 0.01 ? 50 + rand() * 250 : 0;
    const lost = rand() < 0.005 || i % outageEvery < outageLength;
    out[2 * i] = t;
    out[2 * i + 1] = lost ? NaN : 12 + daily + walk + jitter + spike;
  }
  return out;
}

/** Nearest-rank percentile of an ascending array; `NaN` when empty. */
export function percentile(sorted: ArrayLike<number>, p: number): number {
  if (sorted.length === 0) return NaN;
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.min(Math.max(rank, 1), sorted.length) - 1]!;
}

/** Per-bucket aggregates, like the AGG_1M table in DESIGN §5.5. */
export interface Aggregates {
  t: Float64Array;
  n: Uint32Array;
  lost: Uint32Array;
  p10: Float64Array;
  p50: Float64Array;
  p90: Float64Array;
  max: Float64Array;
}

/** Aggregates an interleaved series into fixed time buckets (e.g. 60 000 ms). */
export function aggregate(series: Float64Array, bucketMs: number): Aggregates {
  const points = series.length / 2;
  const buckets: { t: number; values: number[]; lost: number }[] = [];
  let current: (typeof buckets)[number] | undefined;
  for (let i = 0; i < points; i++) {
    const t = series[2 * i]!;
    const v = series[2 * i + 1]!;
    const bucketT = Math.floor(t / bucketMs) * bucketMs;
    if (!current || current.t !== bucketT) {
      current = { t: bucketT, values: [], lost: 0 };
      buckets.push(current);
    }
    if (Number.isNaN(v)) current.lost++;
    else current.values.push(v);
  }
  const k = buckets.length;
  const out: Aggregates = {
    t: new Float64Array(k),
    n: new Uint32Array(k),
    lost: new Uint32Array(k),
    p10: new Float64Array(k),
    p50: new Float64Array(k),
    p90: new Float64Array(k),
    max: new Float64Array(k),
  };
  buckets.forEach((b, i) => {
    const sorted = b.values.sort((x, y) => x - y);
    out.t[i] = b.t;
    out.n[i] = sorted.length + b.lost;
    out.lost[i] = b.lost;
    out.p10[i] = percentile(sorted, 10);
    out.p50[i] = percentile(sorted, 50);
    out.p90[i] = percentile(sorted, 90);
    out.max[i] = sorted.length ? sorted[sorted.length - 1]! : NaN;
  });
  return out;
}

/** Interleaves a time column and a value column for `series.data`. */
export function interleave(t: Float64Array, v: Float64Array): Float64Array {
  const out = new Float64Array(t.length * 2);
  for (let i = 0; i < t.length; i++) {
    out[2 * i] = t[i]!;
    out[2 * i + 1] = v[i]!;
  }
  return out;
}

/** Heatmap cells `[x, y, value]` as an interleaved typed array. */
export function heatmapCells(
  columns: number,
  rows: number,
  seed: number,
  value: (x: number, y: number, rand: () => number) => number,
): Float64Array {
  const rand = mulberry32(seed);
  const out = new Float64Array(columns * rows * 3);
  let i = 0;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      out[i++] = x;
      out[i++] = y;
      out[i++] = value(x, y, rand);
    }
  }
  return out;
}
