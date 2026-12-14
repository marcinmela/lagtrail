// Chart series of the Monitors tab: decoding `monitors_series`' binary layout (ADR 019,
// decision 6; `app/src-tauri/src/monitors/series.rs`), choosing the resolution of a time window,
// and turning raw samples or aggregates into the rows a chart draws (ADR 020). Pure functions,
// tested without a canvas.

export type Resolution = 'raw' | '1m' | '5m' | '1h';

const RESOLUTIONS: readonly Resolution[] = ['raw', '1m', '5m', '1h'];

export const BUCKET_MS: Record<Exclude<Resolution, 'raw'>, number> = {
  '1m': 60_000,
  '5m': 300_000,
  '1h': 3_600_000,
};

export interface RawSeries {
  resolution: 'raw';
  t: Float64Array;
  /** NaN when there is no value (timeouts, errors). */
  value: Float64Array;
  /** 0 ok, 1 timeout, 2 error, 3 skipped, 4 blocked. */
  status: Float64Array;
  /** How late the tick ran (ms); above 100 the sample is "stalled" (ADR 006). */
  late: Float64Array;
  seq: Float64Array;
}

export interface AggSeries {
  resolution: Exclude<Resolution, 'raw'>;
  /** Bucket starts. Buckets with nothing measured are not stored: a gap. */
  t: Float64Array;
  n: Float64Array;
  lost: Float64Array;
  errors: Float64Array;
  /** NaN when the bucket has no ok value. */
  p10: Float64Array;
  p50: Float64Array;
  p90: Float64Array;
  max: Float64Array;
}

export type Series = RawSeries | AggSeries;

/** Stalled tick threshold (ADR 006, timer rule 3). */
export const STALLED_MS = 100;

/** Decodes the binary layout (version 1). Columns are `Float64Array` views, not copies. */
export function decodeSeries(data: ArrayBuffer | Uint8Array | number[]): Series {
  let buffer: ArrayBuffer;
  if (data instanceof ArrayBuffer) {
    buffer = data;
  } else {
    // A copy whose `f64` columns start aligned.
    const bytes = data instanceof Uint8Array ? data : Uint8Array.from(data);
    buffer = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(buffer).set(bytes);
  }
  const header = new DataView(buffer);
  if (buffer.byteLength < 8 || header.getUint8(0) !== 1) {
    throw new Error('unknown series layout');
  }
  const resolution = RESOLUTIONS[header.getUint8(1)];
  const columns = header.getUint16(2, true);
  const rows = header.getUint32(4, true);
  if (!resolution || buffer.byteLength < 8 + columns * rows * 8) {
    throw new Error('truncated series');
  }
  const column = (i: number) => new Float64Array(buffer, 8 + i * rows * 8, rows);
  if (resolution === 'raw') {
    return {
      resolution,
      t: column(0),
      value: column(1),
      status: column(2),
      late: column(3),
      seq: column(4),
    };
  }
  return {
    resolution,
    t: column(0),
    n: column(1),
    lost: column(2),
    errors: column(3),
    p10: column(4),
    p50: column(5),
    p90: column(6),
    max: column(7),
  };
}

/** Fewer raw samples than this in a window: draw them as a line, not a band. */
export const MAX_RAW_LINE = 1_500;
/**
 * Most buckets of one band series in the visible window: a week of 5-minute buckets (ADR 006:
 * area series ≤ ~3000 points; a zoom loads 1.5 windows).
 */
export const MAX_BUCKETS = 2_100;
/** Fewest samples per bucket for a readable p10–p90 (ADR 006: 6 per bucket is too jumpy). */
export const MIN_PER_BUCKET = 10;
/** A band needs this many buckets in the window to read as a band. */
const MIN_BUCKETS = 48;

/**
 * The resolution for a window of `spanMs` of a monitor writing `samplesPerRun` samples every
 * `intervalMs` (ADR 020). The percentile band (DESIGN §12.1, ADR 006 decision 3) from the finest
 * level with at least {@link MIN_PER_BUCKET} samples a bucket; raw samples when the window is so
 * short that a band would have fewer than {@link MIN_BUCKETS} buckets, or when the monitor runs
 * too rarely for any band.
 */
export function chooseResolution(
  spanMs: number,
  intervalMs: number,
  samplesPerRun = 1,
): Resolution {
  const perMs = samplesPerRun / Math.max(intervalMs, 1);
  const raw = spanMs * perMs;
  for (const level of ['1m', '5m', '1h'] as const) {
    const buckets = spanMs / BUCKET_MS[level];
    if (BUCKET_MS[level] * perMs < MIN_PER_BUCKET || buckets > MAX_BUCKETS) continue;
    if (buckets >= MIN_BUCKETS) return level;
    break;
  }
  if (raw <= MAX_RAW_LINE * 4) return 'raw';
  // Too long for raw and too sparse for a band: the coarsest level that fits.
  return spanMs / BUCKET_MS['5m'] <= MAX_BUCKETS * 2 ? '5m' : '1h';
}

/** Finer first: `raw` < `1m` < `5m` < `1h`. */
export function isFiner(a: Resolution, b: Resolution): boolean {
  return RESOLUTIONS.indexOf(a) < RESOLUTIONS.indexOf(b);
}

/**
 * What a chart draws for one monitor: p10/p50/p90/max on `t` (raw samples have only `p50`),
 * the share of failed probes per bucket on `failT`, and stalled raw samples apart. A NaN row
 * breaks the lines wherever nothing was measured, so a gap never reads as a straight line.
 */
export interface ChartRows {
  t: Float64Array;
  p10: Float64Array;
  p50: Float64Array;
  p90: Float64Array;
  max: Float64Array;
  /** Bucket starts of `lostPct`/`errorPct`: only buckets with something measured. */
  failT: Float64Array;
  lostPct: Float64Array;
  errorPct: Float64Array;
  /** Length of a failure bucket (ms). */
  failBucketMs: number;
  stalledT: Float64Array;
  stalledV: Float64Array;
}

const EMPTY = new Float64Array(0);

function build(length: number) {
  return {
    t: new Float64Array(length),
    p10: new Float64Array(length),
    p50: new Float64Array(length),
    p90: new Float64Array(length),
    max: new Float64Array(length),
  };
}

/** Rows of an aggregate series, with NaN breaks where a bucket is missing. */
function aggRows(s: AggSeries): ChartRows {
  const len = BUCKET_MS[s.resolution];
  let breaks = 0;
  for (let i = 1; i < s.t.length; i++) if (s.t[i]! - s.t[i - 1]! > len) breaks++;
  const out = build(s.t.length + breaks);
  let j = 0;
  for (let i = 0; i < s.t.length; i++) {
    if (i > 0 && s.t[i]! - s.t[i - 1]! > len) {
      out.t[j] = s.t[i - 1]! + len;
      out.p10[j] = out.p50[j] = out.p90[j] = out.max[j] = NaN;
      j++;
    }
    out.t[j] = s.t[i]!;
    out.p10[j] = s.p10[i]!;
    out.p50[j] = s.p50[i]!;
    out.p90[j] = s.p90[i]!;
    out.max[j] = s.max[i]!;
    j++;
  }
  const lostPct = new Float64Array(s.t.length);
  const errorPct = new Float64Array(s.t.length);
  for (let i = 0; i < s.t.length; i++) {
    const n = s.n[i]!;
    lostPct[i] = n > 0 ? (100 * s.lost[i]!) / n : 0;
    errorPct[i] = n > 0 ? (100 * s.errors[i]!) / n : 0;
  }
  return {
    ...out,
    failT: s.t,
    lostPct,
    errorPct,
    failBucketMs: len,
    stalledT: EMPTY,
    stalledV: EMPTY,
  };
}

/**
 * Rows of raw samples: the value as the line (NaN for lost probes and stalled ticks, which are
 * drawn apart), a break after a silence longer than 1.5 intervals, and failures per minute.
 */
function rawRows(s: RawSeries, intervalMs: number): ChartRows {
  const silence = Math.max(intervalMs * 1.5, 1);
  let breaks = 0;
  let stalled = 0;
  for (let i = 0; i < s.t.length; i++) {
    if (i > 0 && s.t[i]! - s.t[i - 1]! > silence) breaks++;
    if (s.status[i] === 0 && s.late[i]! > STALLED_MS) stalled++;
  }
  const out = build(s.t.length + breaks);
  const stalledT = new Float64Array(stalled);
  const stalledV = new Float64Array(stalled);
  let j = 0;
  let k = 0;
  for (let i = 0; i < s.t.length; i++) {
    if (i > 0 && s.t[i]! - s.t[i - 1]! > silence) {
      out.t[j] = s.t[i - 1]! + intervalMs;
      out.p10[j] = out.p50[j] = out.p90[j] = out.max[j] = NaN;
      j++;
    }
    const isStalled = s.status[i] === 0 && s.late[i]! > STALLED_MS;
    if (isStalled) {
      stalledT[k] = s.t[i]!;
      stalledV[k] = s.value[i]!;
      k++;
    }
    out.t[j] = s.t[i]!;
    out.p50[j] = isStalled ? NaN : s.value[i]!;
    out.p10[j] = out.p90[j] = out.max[j] = NaN;
    j++;
  }
  // Failures per minute (only minutes with something measured: ok, timeout or error).
  const minutes = new Map<number, [number, number, number]>();
  for (let i = 0; i < s.t.length; i++) {
    const status = s.status[i]!;
    if (status > 2) continue;
    const m = Math.floor(s.t[i]! / 60_000) * 60_000;
    const c = minutes.get(m) ?? [0, 0, 0];
    c[0]++;
    if (status === 1) c[1]++;
    if (status === 2) c[2]++;
    minutes.set(m, c);
  }
  const keys = [...minutes.keys()].sort((a, b) => a - b);
  const failT = new Float64Array(keys.length);
  const lostPct = new Float64Array(keys.length);
  const errorPct = new Float64Array(keys.length);
  keys.forEach((m, i) => {
    const [n, lost, errors] = minutes.get(m)!;
    failT[i] = m;
    lostPct[i] = (100 * lost) / n;
    errorPct[i] = (100 * errors) / n;
  });
  return { ...out, failT, lostPct, errorPct, failBucketMs: 60_000, stalledT, stalledV };
}

export function chartRows(series: Series, intervalMs: number): ChartRows {
  return series.resolution === 'raw' ? rawRows(series, intervalMs) : aggRows(series);
}

function slice(rows: ChartRows, from: number, to: number) {
  const pick = (t: Float64Array, columns: Float64Array[]) => {
    let a = 0;
    while (a < t.length && t[a]! < from) a++;
    let b = a;
    while (b < t.length && t[b]! < to) b++;
    return columns.map((c) => c.subarray(a, b));
  };
  return {
    main: pick(rows.t, [rows.t, rows.p10, rows.p50, rows.p90, rows.max]),
    fail: pick(rows.failT, [rows.failT, rows.lostPct, rows.errorPct]),
    stalled: pick(rows.stalledT, [rows.stalledT, rows.stalledV]),
  };
}

function concat(parts: Float64Array[]): Float64Array {
  const length = parts.reduce((n, p) => n + p.length, 0);
  const out = new Float64Array(length);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

/**
 * The coarse rows of a whole range with finer rows in `[from, to)` (ADR 006 decision 2: a zoom
 * re-queries its window at a finer resolution instead of holding a week of raw samples). NaN
 * rows separate the parts, so the line does not jump between resolutions.
 */
export function spliceRows(coarse: ChartRows, fine: ChartRows, from: number, to: number) {
  const before = slice(coarse, -Infinity, from);
  const inside = slice(fine, from, to);
  const after = slice(coarse, to, Infinity);
  const nan = new Float64Array([NaN]);
  const main = [0, 1, 2, 3, 4].map((c) => {
    const parts = [before.main[c]!, c === 0 ? new Float64Array([from]) : nan, inside.main[c]!];
    parts.push(c === 0 ? new Float64Array([to]) : nan, after.main[c]!);
    return concat(parts);
  });
  const fail = [0, 1, 2].map((c) => concat([before.fail[c]!, inside.fail[c]!, after.fail[c]!]));
  const stalled = [0, 1].map((c) =>
    concat([before.stalled[c]!, inside.stalled[c]!, after.stalled[c]!]),
  );
  const rows: ChartRows = {
    t: main[0]!,
    p10: main[1]!,
    p50: main[2]!,
    p90: main[3]!,
    max: main[4]!,
    failT: fail[0]!,
    lostPct: fail[1]!,
    errorPct: fail[2]!,
    failBucketMs: Math.min(coarse.failBucketMs, fine.failBucketMs),
    stalledT: stalled[0]!,
    stalledV: stalled[1]!,
  };
  return rows;
}

/** `[t0, v0, t1, v1, …]` for ECharts (ADR 006 decision 5). */
export function interleave(t: Float64Array, v: Float64Array): Float64Array {
  const out = new Float64Array(t.length * 2);
  for (let i = 0; i < t.length; i++) {
    out[2 * i] = t[i]!;
    out[2 * i + 1] = v[i]!;
  }
  return out;
}

/** Like {@link interleave}, keeping only rows where `v` is above zero (sparse bars). */
export function interleaveNonZero(t: Float64Array, v: Float64Array): Float64Array {
  let n = 0;
  for (let i = 0; i < v.length; i++) if (v[i]! > 0) n++;
  const out = new Float64Array(n * 2);
  let j = 0;
  for (let i = 0; i < v.length; i++) {
    if (v[i]! > 0) {
      out[2 * j] = t[i]!;
      out[2 * j + 1] = v[i]!;
      j++;
    }
  }
  return out;
}

/** Probes measured and failed in aggregate buckets from `since` on (the list's state). */
export function recent(series: Series | undefined, since: number) {
  if (!series || series.resolution === 'raw') return { measured: 0, failed: 0 };
  let measured = 0;
  let failed = 0;
  for (let i = 0; i < series.t.length; i++) {
    if (series.t[i]! < since) continue;
    measured += series.n[i]!;
    failed += series.lost[i]! + series.errors[i]!;
  }
  return { measured, failed };
}
