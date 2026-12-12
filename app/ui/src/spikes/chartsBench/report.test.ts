import { describe, expect, it } from 'vitest';
import { type BenchResults, median, toMarkdown } from './report';

describe('chart benchmark report (spike)', () => {
  it('computes the median', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBeNaN();
  });

  it('renders one table row per scenario', () => {
    const r: BenchResults = {
      spike: 'S04 charts',
      schema: 1,
      startedAt: '2026-12-12T00:00:00Z',
      totalMs: 1234,
      environment: {
        userAgent: 'test',
        platform: 'test',
        devicePixelRatio: 2,
        viewport: '1280×800',
        hardwareConcurrency: 8,
        echartsVersion: '6',
        inTauri: false,
        params: '',
        visibility: 'visible',
        idleFps: 60,
        label: 'unit test',
      },
      dataMs: { generate: 1 },
      scenarios: [
        {
          id: 'line-1m-lttb',
          description: 'x',
          points: 1_000_000,
          renders: [
            { finished: 100, frame: 120 },
            { finished: 50, frame: 60 },
            { finished: 40, frame: 50 },
          ],
          zoom: [{ label: '2%', timing: { finished: 5, frame: 7.25 } }],
          pan: { steps: 30, mean: 16, p95: 20, max: 30 },
          exports: [{ format: 'png', ms: 30, bytes: 2_097_152 }],
        },
        {
          id: 'broken',
          description: 'y',
          points: 1,
          renders: [],
          zoom: [],
          exports: [],
          error: 'boom',
        },
      ],
    };
    const md = toMarkdown(r);
    expect(md).toContain(
      '| line-1m-lttb | 1,000,000 | 100 | 45 | 55 | – | 5.0 | – | – | 16 | 20 | 30 ms, 2.0 MB | – |',
    );
    expect(md).toContain('| broken | 1 | error: boom |');
  });
});
