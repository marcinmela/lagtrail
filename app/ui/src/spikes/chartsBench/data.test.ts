import { describe, expect, it } from 'vitest';
import {
  SERIES_START_MS,
  aggregate,
  generateLatency,
  heatmapCells,
  interleave,
  mulberry32,
  percentile,
} from './data';

describe('chart benchmark data (spike)', () => {
  it('is deterministic per seed', () => {
    expect(Array.from(generateLatency(100, 1000, 7))).toEqual(
      Array.from(generateLatency(100, 1000, 7)),
    );
    expect(mulberry32(1)()).not.toEqual(mulberry32(2)());
  });

  it('produces an interleaved series with plausible latency and some loss', () => {
    const points = 20_000;
    const s = generateLatency(points, 10_000, 3);
    expect(s.length).toBe(points * 2);
    expect(s[0]).toBe(SERIES_START_MS);
    expect(s[2]! - s[0]!).toBe(10_000);
    let lost = 0;
    for (let i = 0; i < points; i++) {
      const v = s[2 * i + 1]!;
      if (Number.isNaN(v)) lost++;
      else expect(v).toBeGreaterThan(0);
    }
    // Random 0.5 % plus a 10-minute outage per day (60 samples per 8640).
    expect(lost / points).toBeGreaterThan(0.005);
    expect(lost / points).toBeLessThan(0.03);
  });

  it('computes nearest-rank percentiles', () => {
    const v = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentile(v, 10)).toBe(10);
    expect(percentile(v, 50)).toBe(50);
    expect(percentile(v, 90)).toBe(90);
    expect(percentile([], 50)).toBeNaN();
  });

  it('aggregates into buckets with loss counted separately', () => {
    const t = Float64Array.from([0, 1000, 2000, 60_000, 61_000]);
    const v = Float64Array.from([3, NaN, 1, 10, 20]);
    const a = aggregate(interleave(t, v), 60_000);
    expect(Array.from(a.t)).toEqual([0, 60_000]);
    expect(Array.from(a.n)).toEqual([3, 2]);
    expect(Array.from(a.lost)).toEqual([1, 0]);
    expect(Array.from(a.p50)).toEqual([1, 10]);
    expect(Array.from(a.p90)).toEqual([3, 20]);
    expect(Array.from(a.max)).toEqual([3, 20]);
  });

  it('builds heatmap cells row by row', () => {
    const cells = heatmapCells(3, 2, 1, (x, y) => x + 10 * y);
    expect(cells.length).toBe(18);
    expect(Array.from(cells.slice(15, 18))).toEqual([2, 1, 12]);
  });
});
