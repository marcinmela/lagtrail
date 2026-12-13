// Series decoding and rows (ADR 019, ADR 020). The hex fixtures are also checked byte for byte
// by the Rust encoder's test (`app/src-tauri/src/monitors/tests.rs`).
import { describe, expect, it } from 'vitest';
import aggHex from './fixtures/series-agg.hex?raw';
import rawHex from './fixtures/series-raw.hex?raw';
import {
  chartRows,
  chooseResolution,
  decodeSeries,
  interleaveNonZero,
  spliceRows,
  type AggSeries,
  type RawSeries,
} from './series';

function bytes(hex: string): ArrayBuffer {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(2 * i, 2 * i + 2), 16);
  return out.buffer;
}

const T = 1_765_000_200_000;
const S = 1_000;
const MIN = 60 * S;
const H = 60 * MIN;
const D = 24 * H;

function agg(t: number[], p50: number[], over: Partial<AggSeries> = {}): AggSeries {
  const col = (v: number[]) => Float64Array.from(v);
  return {
    resolution: '1m',
    t: col(t),
    n: col(t.map(() => 10)),
    lost: col(t.map(() => 0)),
    errors: col(t.map(() => 0)),
    p10: col(p50.map((v) => v - 1)),
    p50: col(p50),
    p90: col(p50.map((v) => v + 1)),
    max: col(p50.map((v) => v + 5)),
    ...over,
  };
}

describe('decodeSeries', () => {
  it('reads the aggregate layout the Rust side writes', () => {
    const s = decodeSeries(bytes(aggHex)) as AggSeries;
    expect(s.resolution).toBe('5m');
    expect([...s.t]).toEqual([T, T + 300_000]);
    expect([...s.n]).toEqual([30, 2]);
    expect([...s.lost]).toEqual([1, 2]);
    expect([s.p10[0], s.p50[0], s.p90[0], s.max[0]]).toEqual([10.5, 12.25, 20, 48.5]);
    expect(Number.isNaN(s.p50[1])).toBe(true);
  });

  it('reads raw samples, also from a byte array', () => {
    const s = decodeSeries(new Uint8Array(bytes(rawHex))) as RawSeries;
    expect(s.resolution).toBe('raw');
    expect([...s.t]).toEqual([T, T + 5_000, T + 10_000]);
    expect(s.value[0]).toBe(11.5);
    expect(Number.isNaN(s.value[1])).toBe(true);
    expect([...s.status]).toEqual([0, 1, 0]);
    expect([...s.late]).toEqual([3, 2, 180]);
  });

  it('refuses an unknown or truncated layout', () => {
    expect(() => decodeSeries(new ArrayBuffer(4))).toThrow();
    const b = new Uint8Array(bytes(aggHex));
    expect(() => decodeSeries(b.slice(0, 40))).toThrow();
    b[0] = 9;
    expect(() => decodeSeries(b)).toThrow();
  });
});

describe('chooseResolution', () => {
  it('draws a band where buckets hold enough samples, raw lines for short windows', () => {
    // A 10 s DNS monitor (mockup 03): 6 h → 5-minute band, 1 h → every sample.
    expect(chooseResolution(6 * H, 10 * S)).toBe('5m');
    expect(chooseResolution(1 * H, 10 * S)).toBe('raw');
    expect(chooseResolution(24 * H, 10 * S)).toBe('5m');
    expect(chooseResolution(7 * D, 10 * S)).toBe('5m');
    // A 5 s ping: 1-minute band from an hour on, 5-minute for a week.
    expect(chooseResolution(1 * H, 5 * S)).toBe('1m');
    expect(chooseResolution(24 * H, 5 * S)).toBe('1m');
    expect(chooseResolution(7 * D, 5 * S)).toBe('5m');
    // Five requests per cycle count as five samples.
    expect(chooseResolution(1 * H, 10 * S, 5)).toBe('1m');
    // A 1-minute HTTP check: raw for a day, hourly band for a week.
    expect(chooseResolution(24 * H, MIN)).toBe('raw');
    expect(chooseResolution(7 * D, MIN)).toBe('1h');
    // A 15-minute flow test never has enough for a band.
    expect(chooseResolution(7 * D, 15 * MIN)).toBe('raw');
  });

  it('keeps every band within ADR 006 limits', () => {
    for (const interval of [S, 2 * S, 5 * S, 10 * S, 30 * S, MIN, 15 * MIN, H]) {
      for (const span of [H, 6 * H, D, 7 * D, 30 * D]) {
        const r = chooseResolution(span, interval);
        const points =
          r === 'raw' ? span / interval : span / { '1m': MIN, '5m': 5 * MIN, '1h': H }[r];
        expect(points, `${interval} ms over ${span} ms → ${r}`).toBeLessThanOrEqual(6_000);
      }
    }
  });
});

describe('chartRows', () => {
  it('breaks lines where buckets are missing (a gap is never a straight line)', () => {
    const rows = chartRows(agg([0, MIN, 5 * MIN, 6 * MIN], [10, 11, 12, 13]), 10 * S);
    expect([...rows.t]).toEqual([0, MIN, 2 * MIN, 5 * MIN, 6 * MIN]);
    expect(Number.isNaN(rows.p50[2])).toBe(true);
    expect(Number.isNaN(rows.p10[2]) && Number.isNaN(rows.p90[2])).toBe(true);
    expect(rows.p50[3]).toBe(12);
    expect(rows.failBucketMs).toBe(MIN);
  });

  it('turns lost and failed probes into shares of each bucket', () => {
    const s = agg([0, MIN], [10, 11], {
      n: Float64Array.from([10, 4]),
      lost: Float64Array.from([1, 4]),
      errors: Float64Array.from([2, 0]),
    });
    const rows = chartRows(s, 10 * S);
    expect([...rows.lostPct]).toEqual([10, 100]);
    expect([...rows.errorPct]).toEqual([20, 0]);
  });

  it('keeps lost raw probes as NaN, sets stalled ticks apart and counts failures per minute', () => {
    const raw: RawSeries = {
      resolution: 'raw',
      t: Float64Array.from([0, 10 * S, 20 * S, 30 * S, 5 * MIN]),
      value: Float64Array.from([10, NaN, 250, 12, 11]),
      status: Float64Array.from([0, 1, 0, 0, 0]),
      late: Float64Array.from([2, 2, 180, 3, 2]),
      seq: new Float64Array(5),
    };
    const rows = chartRows(raw, 10 * S);
    // A break after 30 s: the silence up to 5 minutes is longer than 1.5 intervals.
    expect([...rows.t]).toEqual([0, 10 * S, 20 * S, 30 * S, 40 * S, 5 * MIN]);
    expect(Number.isNaN(rows.p50[1])).toBe(true);
    expect(Number.isNaN(rows.p50[2])).toBe(true);
    expect(Number.isNaN(rows.p50[4])).toBe(true);
    expect([...rows.stalledT]).toEqual([20 * S]);
    expect([...rows.stalledV]).toEqual([250]);
    expect([...rows.failT]).toEqual([0, 5 * MIN]);
    expect([...rows.lostPct]).toEqual([25, 0]);
  });
});

describe('spliceRows', () => {
  it('puts the finer window into the coarse range, separated by breaks', () => {
    const coarse = chartRows(
      { ...agg([0, 5 * MIN, 10 * MIN, 15 * MIN], [10, 20, 30, 40]), resolution: '5m' },
      10 * S,
    );
    const fine = chartRows(
      agg([5 * MIN, 6 * MIN, 7 * MIN, 8 * MIN, 9 * MIN], [21, 22, 23, 24, 25]),
      10 * S,
    );
    const rows = spliceRows(coarse, fine, 5 * MIN, 10 * MIN);
    expect([...rows.t]).toEqual([
      0,
      5 * MIN,
      5 * MIN,
      6 * MIN,
      7 * MIN,
      8 * MIN,
      9 * MIN,
      10 * MIN,
      10 * MIN,
      15 * MIN,
    ]);
    expect([...rows.p50].map((v) => (Number.isNaN(v) ? null : v))).toEqual([
      10,
      null,
      21,
      22,
      23,
      24,
      25,
      null,
      30,
      40,
    ]);
    expect(rows.failBucketMs).toBe(MIN);
    expect([...rows.failT]).toEqual([
      0,
      5 * MIN,
      6 * MIN,
      7 * MIN,
      8 * MIN,
      9 * MIN,
      10 * MIN,
      15 * MIN,
    ]);
  });
});

it('drops zero bars', () => {
  const out = interleaveNonZero(Float64Array.from([1, 2, 3]), Float64Array.from([0, 5, 0]));
  expect([...out]).toEqual([2, 5]);
});
