// Names, states, the editor's form and the chart options (ADR 020). Documentation addresses
// only (RFC 5737).
import { describe, expect, it } from 'vitest';
import { failuresOption, latencyOption, PALETTE, type ChartLabels } from './chartOption';
import { visibleWindow } from './MonitorCharts';
import { comparedMonitors, fineRequest } from './ChartsPanel';
import {
  configFromForm,
  fieldOfError,
  formFromMonitor,
  inputFromForm,
  newForm,
} from './editorForm';
import { autoName, intervalText, monitorState, valueUnit } from './format';
import { defaultRule } from './AlertRules';
import { sparkPath } from './Sparkline';
import { chartRows, type AggSeries } from './series';
import { anchorTime } from './MonitorsPage';
import { alertMetrics, type MonitorView } from './types';

const t = (id: string, args?: Record<string, unknown>) =>
  args ? `${id}(${Object.values(args).join(',')})` : id;

function monitor(over: Partial<MonitorView> = {}): MonitorView {
  return {
    id: 1,
    name: '',
    kind: 'icmp',
    config: { kind: 'icmp', target: 'gateway', count: 1 },
    intervalMs: 5_000,
    enabled: true,
    created: 0,
    updated: 0,
    packetsPerSecond: 0.2,
    last: { t: 1_000, valueMs: 2.5, status: 'ok', stalled: false },
    ...over,
  };
}

function spark(n: number[], failed: number[], start = 0): AggSeries {
  const col = (v: number[]) => Float64Array.from(v);
  return {
    resolution: '1m',
    t: col(n.map((_, i) => start + i * 60_000)),
    n: col(n),
    lost: col(failed),
    errors: col(n.map(() => 0)),
    p10: col(n.map(() => 1)),
    p50: col(n.map(() => 2)),
    p90: col(n.map(() => 3)),
    max: col(n.map(() => 4)),
  };
}

describe('names', () => {
  it('names a monitor after what it measures', () => {
    expect(autoName(t, { kind: 'icmp', target: 'gateway' })).toBe('monitors-name-gateway');
    expect(autoName(t, { kind: 'tcp', target: 'example.com', port: 443 })).toBe('example.com:443');
    expect(autoName(t, { kind: 'dns', server: '192.0.2.53', name: 'example.com' })).toBe(
      'monitors-name-dns(192.0.2.53)',
    );
    expect(autoName(t, { kind: 'dns', server: 'gateway', name: 'example.com' })).toBe(
      'monitors-name-dns-gateway',
    );
    expect(
      autoName(t, { kind: 'dns', server: '192.0.2.53', name: 'example.com', protocol: 'dot' }),
    ).toBe('monitors-name-dns-protocol(monitors-name-dns(192.0.2.53),DOT)');
    expect(autoName(t, { kind: 'http', url: 'https://example.com/' })).toBe('example.com');
    expect(autoName(t, { kind: 'http', url: 'https://example.com/status' })).toBe(
      'example.com/status',
    );
    expect(autoName(t, { kind: 'publicIp' })).toBe('monitors-name-public-ip');
    expect(intervalText(t, 5_000)).toBe('monitors-every-seconds(5)');
    expect(intervalText(t, 900_000)).toBe('monitors-every-minutes(15)');
    expect(intervalText(t, 3_600_000)).toBe('monitors-every-hours(1)');
  });
});

describe('monitorState', () => {
  const now = 15 * 60_000;
  it('is off, waiting, ok, warn or down', () => {
    expect(monitorState(monitor({ enabled: false }), undefined, now)).toBe('off');
    expect(monitorState(monitor({ last: null }), undefined, now)).toBe('waiting');
    expect(monitorState(monitor(), spark(Array(15).fill(12), Array(15).fill(0)), now)).toBe('ok');
    const someLost = Array(15).fill(0);
    // One lost probe of a slow monitor (1 of 15) is not a warning; two are.
    const slow = monitor({ intervalMs: 60_000 });
    const one = Array(15).fill(0);
    one[3] = 1;
    expect(monitorState(slow, spark(Array(15).fill(1), one), now)).toBe('ok');
    one[4] = 1;
    expect(monitorState(slow, spark(Array(15).fill(1), one), now)).toBe('warn');
    someLost[3] = 5; // 5 of 180: above 2 %
    expect(monitorState(monitor(), spark(Array(15).fill(12), someLost), now)).toBe('warn');
    const failing = monitor({ last: { t: now, valueMs: null, status: 'timeout', stalled: false } });
    expect(monitorState(failing, spark(Array(15).fill(12), Array(15).fill(10)), now)).toBe('down');
  });
});

describe('editor form', () => {
  it('sends only the kind’s fields and leaves empty numbers to the defaults', () => {
    const form = { ...newForm('tcp'), target: ' example.com ', port: 443 as const };
    expect(configFromForm(form)).toEqual({ kind: 'tcp', target: 'example.com', port: 443 });
    const icmp = { ...newForm('icmp'), count: 5 as const, timeoutMs: '' as const };
    expect(configFromForm(icmp)).toEqual({ kind: 'icmp', target: 'gateway', count: 5 });
    expect(configFromForm(newForm('publicIp'))).toEqual({ kind: 'publicIp' });
  });

  it('round-trips a stored monitor and always sends `enabled`', () => {
    const stored = monitor({
      kind: 'dns',
      config: {
        kind: 'dns',
        server: '192.0.2.53',
        name: 'example.com',
        recordType: 'AAAA',
        randomSubdomain: true,
      },
      intervalMs: 30_000,
      enabled: false,
    });
    const input = inputFromForm(formFromMonitor(stored));
    expect(input).toEqual({
      name: '',
      intervalMs: 30_000,
      config: stored.config,
      enabled: false,
    });
    const flow = monitor({
      kind: 'flowTest',
      config: { kind: 'flowTest', target: '198.51.100.7', flows: 8, repetitions: 5 },
      intervalMs: 900_000,
    });
    const f = formFromMonitor(flow);
    expect([f.interval, f.unit]).toEqual([15, 'min']);
    expect(inputFromForm(f).config).toEqual(flow.config);
  });

  it('sends a DNS protocol other than UDP, with its TLS name and DoH path', () => {
    const doh = {
      ...newForm('dns'),
      server: '192.0.2.53',
      dnsProtocol: 'doh' as const,
      tlsName: ' dns.example.com ',
      dohPath: '/resolve',
    };
    expect(configFromForm(doh)).toEqual({
      kind: 'dns',
      server: '192.0.2.53',
      name: 'example.com',
      recordType: 'A',
      randomSubdomain: false,
      protocol: 'doh',
      tlsName: 'dns.example.com',
      dohPath: '/resolve',
    });
    // TCP has no certificate: a TLS name left in the form is not sent.
    const tcp = { ...doh, dnsProtocol: 'tcp' as const };
    expect(configFromForm(tcp)).not.toHaveProperty('tlsName');
    expect(configFromForm({ ...doh, dnsProtocol: 'udp' as const })).not.toHaveProperty('protocol');
    const stored = monitor({ kind: 'dns', config: configFromForm(doh), intervalMs: 30_000 });
    expect(inputFromForm(formFromMonitor(stored)).config).toEqual(stored.config);
  });

  it('points a refusal at its field', () => {
    expect(fieldOfError('tcp', 'port')).toBe('port');
    expect(fieldOfError('dns', 'target')).toBe('server');
    expect(fieldOfError('icmp', 'target')).toBe('target');
    expect(fieldOfError('dns', 'name')).toBe('dnsName');
    expect(fieldOfError('icmp', 'format')).toBeNull();
  });
});

const labels: ChartLabels = {
  ms: 'ms',
  max: 'Maximum',
  stalled: 'Late tick',
  gaps: 'No measurement',
  percent: '%',
  lost: 'timeouts',
  errors: 'errors',
  formatTime: (ms) => String(ms),
};

describe('chart options', () => {
  const s = spark([10, 10, 10], [0, 5, 0]);
  const rows = chartRows(s, 10_000);
  const series = [
    { id: 4, name: 'DNS 192.0.2.53', color: PALETTE[0], rows, primary: true },
    { id: 5, name: 'DNS router', color: PALETTE[1], rows, primary: false },
  ];
  const gaps = [{ start: 60_000, end: 90_000, label: 'The computer was asleep' }];
  const range = { from: 0, to: 180_000 };

  it('follows ADR 006: no animation, typed arrays, no lttb, gaps as a band', () => {
    const option = latencyOption(series, gaps, range, labels) as Record<string, unknown>;
    expect(option.animation).toBe(false);
    const list = option.series as Record<string, unknown>[];
    expect(list.every((x) => x.sampling !== 'lttb')).toBe(true);
    expect(
      list
        .filter((x) => x.type === 'line' && x.id !== 'gaps')
        .every((x) => x.data instanceof Float64Array),
    ).toBe(true);
    // The selected monitor: p10 and width stacked as the band, then the median; a compared
    // monitor: its median only.
    expect(list.map((x) => x.id)).toEqual(['gaps', '4:p10', '4:band', '4:p50', '5:p50']);
    const gapArea = (list[0]!.markArea as { data: unknown[] }).data;
    expect(gapArea).toEqual([
      [{ xAxis: 60_000, name: 'The computer was asleep' }, { xAxis: 90_000 }],
    ]);
    // The maximum only when asked for, for the selected monitor.
    const withMax = latencyOption(series, gaps, range, labels, true) as {
      series: { id: string }[];
    };
    expect(withMax.series.map((x) => x.id)).toContain('4:max');
    expect(withMax.series.map((x) => x.id)).not.toContain('5:max');
    expect(option.xAxis).toMatchObject({ type: 'time', min: 0, max: 180_000 });
    // One legend line, so it never covers the time axis's labels.
    expect(option.legend).toMatchObject({ type: 'scroll' });
  });

  it('zooms both charts with the same components; bars only where probes failed', () => {
    const top = latencyOption(series, gaps, range, labels) as {
      dataZoom: { id: string; show?: boolean }[];
    };
    const bottom = failuresOption(series, gaps, range, labels) as {
      dataZoom: { id: string; show?: boolean }[];
      series: { id: string; data: Float64Array }[];
    };
    expect(top.dataZoom.map((z) => z.id)).toEqual(bottom.dataZoom.map((z) => z.id));
    expect(top.dataZoom[1]!.show).toBe(false);
    expect(bottom.dataZoom[1]!.show).toBe(true);
    expect([...bottom.series[1]!.data]).toEqual([60_000, 50]);
  });

  it('reads the visible window of a zoom event', () => {
    expect(visibleWindow({ start: 25, end: 50 }, { from: 0, to: 400 })).toEqual({
      from: 100,
      to: 200,
    });
    expect(
      visibleWindow({ batch: [{ startValue: 10, endValue: 20 }] }, { from: 0, to: 400 }),
    ).toEqual({
      from: 10,
      to: 20,
    });
  });
});

describe('chart data', () => {
  it('compares the selected monitor with enabled ones of its type', () => {
    const list = [
      monitor({ id: 1 }),
      monitor({ id: 2, kind: 'tcp', config: { kind: 'tcp', target: 'example.com', port: 443 } }),
      monitor({ id: 3 }),
      monitor({ id: 4, enabled: false }),
      monitor({ id: 5 }),
    ];
    expect(comparedMonitors(list, 3).map((m) => m.id)).toEqual([3, 1, 5]);
    expect(comparedMonitors(list, 9)).toEqual([]);
  });

  it('reads a zoomed window again only when it calls for a finer resolution', () => {
    const dns = monitor({ intervalMs: 10_000 });
    const week = { from: 0, to: 7 * 24 * 3_600_000 };
    expect(fineRequest(dns, '5m', week, null)).toBeNull();
    // Six hours of a week: 5-minute buckets already (no new read).
    expect(fineRequest(dns, '5m', week, { from: 24 * 3_600_000, to: 30 * 3_600_000 })).toBeNull();
    // Forty minutes: raw samples, a quarter of the window on each side, aligned to minutes.
    const r = fineRequest(dns, '5m', week, { from: 3_600_000, to: 3_600_000 + 40 * 60_000 });
    expect(r).toEqual({
      id: 1,
      from: 3_600_000 - 10 * 60_000,
      to: 3_600_000 + 50 * 60_000,
      resolution: 'raw',
    });
  });

  it('shows a synthetic database up to its newest sample', () => {
    const list = [
      monitor({ last: { t: 1_000_030_000, valueMs: 1, status: 'ok', stalled: false } }),
    ];
    expect(anchorTime(2_000_000_000, list, false)).toBe(2_000_000_000);
    expect(anchorTime(2_000_000_000, list, true)).toBe(1_000_080_000);
  });
});

describe('the Wi-Fi monitor (S20)', () => {
  it('has no fields, a 10 s default and dBm as its unit', () => {
    const form = newForm('wifi');
    expect(inputFromForm(form)).toEqual({
      name: '',
      intervalMs: 10_000,
      config: { kind: 'wifi' },
      enabled: true,
    });
    const wifi = monitor({ kind: 'wifi', config: { kind: 'wifi' }, intervalMs: 10_000 });
    expect(configFromForm(formFromMonitor(wifi))).toEqual({ kind: 'wifi' });
    expect(autoName(t as never, wifi.config)).toBe('monitors-name-wifi');
    expect(valueUnit(t as never, 'wifi')).toBe('monitors-chart-dbm');
    expect(valueUnit(t as never, 'icmp')).toBe('monitors-chart-ms');
  });

  it('alerts on a weak signal, and only Wi-Fi monitors do', () => {
    expect(alertMetrics('wifi')).toEqual(['signal-p50']);
    expect(alertMetrics('icmp')).not.toContain('signal-p50');
    expect(defaultRule(3, 'wifi')).toMatchObject({ metric: 'signal-p50', threshold: -75 });
    expect(defaultRule(3)).toMatchObject({ metric: 'failures', threshold: 5 });
  });

  it('draws a sparkline of negative values between their extremes', () => {
    const signal = { ...spark([6, 6, 6], [0, 0, 0]), p50: Float64Array.from([-60, -70, -80]) };
    const path = sparkPath(signal, 0, 180_000, 60, 20);
    expect(path.startsWith('M0.0 ')).toBe(true);
    const ys = path
      .split(/[ML]/)
      .filter(Boolean)
      .map((p) => Number(p.trim().split(' ')[1]));
    // The strongest signal is highest (smallest y), the weakest near the bottom.
    expect(ys[0]).toBeLessThan(ys[1]!);
    expect(ys[1]).toBeLessThan(ys[2]!);
    expect(Math.max(...ys)).toBeLessThanOrEqual(19);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(1);
  });

  it('draws negative values below zero', () => {
    const option = latencyOption([], [], { from: 0, to: 1 }, labels, false) as {
      yAxis: { min: (e: { min: number }) => number };
    };
    expect(option.yAxis.min({ min: -83 })).toBe(-90);
    // The p10–p90 band stacks on p10 even when it is negative.
    const banded = latencyOption(
      [
        {
          id: 1,
          name: 'Wi-Fi',
          color: '#000',
          rows: chartRows(spark([6], [0]), 10_000),
          primary: true,
        },
      ],
      [],
      { from: 0, to: 60_000 },
      labels,
      false,
    ) as { series: { id?: string; stackStrategy?: string }[] };
    const band = banded.series.filter((s) => s.id === '1:p10' || s.id === '1:band');
    expect(band.map((s) => s.stackStrategy)).toEqual(['all', 'all']);
    expect(option.yAxis.min({ min: 12 })).toBe(0);
  });
});
