// The Overview tab on a fake backend (synthetic values only, ADR 007).
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeBackend, type FakeBackend } from '../../api';
import type { CatalogSource } from '../../i18n';
import { bundledCatalog } from '../../i18n/bundled';
import { Root } from '../../Root';
import { useShellStore } from '../../state/shellStore';
import { chartOption, interleave } from './chartOption';
import type { OverviewSummary } from './types';

function source(systemLocales = ['en-US']): CatalogSource {
  return { kind: 'bundled', load: () => Promise.resolve(bundledCatalog(systemLocales)) };
}

const started = Date.UTC(2026, 11, 13, 9, 30);

export const summary: OverviewSummary = {
  network: {
    id: 1,
    label: 'Home',
    firstSeen: started,
    gateway: '192.168.50.1',
    asn: 64500,
    asName: 'ExampleNet',
  },
  recognizable: true,
  origin: { asn: 64500, name: 'ExampleNet' },
  run: { id: 3, started, outcome: 'completed', sameNetwork: true },
  main: {
    id: 'no_problem_found',
    kind: 'healthy',
    titleId: 'diag-no-problem-found',
    levelId: 'diag-level-strong',
  },
  path: [
    { segment: 'computer', health: 'ok', os: 'macos', osVersion: '27.0', watchdogOverruns: 0 },
    {
      segment: 'connection',
      health: 'ok',
      interface: 'en0',
      kind: 'wifi',
      speedBps: 1_000_000_000,
      duplex: null,
      errors: 0,
    },
    {
      segment: 'router',
      health: 'ok',
      gateway: '192.168.50.1',
      stats: {
        sent: 10,
        answered: 10,
        lost: 0,
        late: 0,
        medianMs: 0.8,
        p95Ms: 1.2,
        jitterMs: 0.1,
      },
      skipped: null,
    },
    {
      segment: 'isp',
      health: 'problem',
      hop: '198.51.100.17',
      hopRttMs: 3.1,
      asn: 64500,
      asName: 'ExampleNet',
    },
    {
      segment: 'internet',
      health: 'ok',
      targets: 3,
      stats: {
        sent: 30,
        answered: 29,
        lost: 1,
        late: 0,
        medianMs: 5.2,
        p95Ms: 7.9,
        jitterMs: 0.9,
      },
    },
    {
      segment: 'dns',
      health: 'unknown',
      servers: ['192.0.2.1', '192.0.2.2'],
      stats: null,
    },
  ],
  chart: {
    gateway: [[started, 0.8]],
    internet: [[started, 5.2]],
    dns: [],
    loss: [[started, 0]],
  },
  events: [
    {
      runId: 4,
      started: started + 60_000,
      outcome: 'interrupted',
      finding: null,
    },
    {
      runId: 3,
      started,
      outcome: 'completed',
      finding: {
        id: 'no_problem_found',
        kind: 'healthy',
        titleId: 'diag-no-problem-found',
        levelId: 'diag-level-strong',
      },
    },
  ],
};

function called(backend: FakeBackend, command: string) {
  return backend.calls.filter((c) => c.command === command);
}

describe('Overview', () => {
  it('shows the network, the path, the key figures and the events of the last scan', async () => {
    const backend = fakeBackend({ overview_summary: () => summary });
    render(<Root source={source()} backend={backend} />);

    expect(
      await screen.findByText('Network: “Home” · Wi-Fi en0 1 Gb/s · ExampleNet AS64500'),
    ).toBeTruthy();
    expect(screen.getAllByText('No problem found').length).toBeGreaterThan(0);

    // The path, in order, with the health in each box's name.
    const path = screen
      .getByText('Connection path')
      .closest('div.mantine-Paper-root') as HTMLElement;
    const boxes = within(path).getAllByRole('button');
    expect(boxes.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Computer: OK',
      'Connection: OK',
      'Router: OK',
      'ISP: problem',
      'Internet: OK',
      'DNS: not measured',
    ]);
    expect(within(path).getByText('macOS 27.0')).toBeTruthy();
    expect(within(path).getByText('no measurement stalls')).toBeTruthy();
    expect(within(path).getByText('Wi-Fi 1 Gb/s')).toBeTruthy();
    expect(within(path).getByText('0 errors')).toBeTruthy();
    expect(within(path).getByText('0.8 ms · 0 % loss')).toBeTruthy();
    expect(within(path).getByText('3.1 ms · AS64500')).toBeTruthy();
    expect(within(path).getByText('3 targets')).toBeTruthy();
    expect(within(path).getByText('5.2 ms · 3.3 % loss')).toBeTruthy();
    expect(within(path).getByText('192.0.2.1 / 192.0.2.2')).toBeTruthy();

    const latency = screen.getByRole('group', { name: 'Internet latency' });
    expect(within(latency).getByText('5.2 ms')).toBeTruthy();
    expect(within(latency).getByText('median · p95 7.9 ms')).toBeTruthy();
    const loss = screen.getByRole('group', { name: 'Packet loss' });
    expect(within(loss).getByText('3.3 %')).toBeTruthy();
    expect(within(loss).getByText('1 of 30 probes lost')).toBeTruthy();
    const availability = screen.getByRole('group', { name: 'Availability 24 h' });
    expect(within(availability).getByText('—')).toBeTruthy();

    // jsdom gives the chart no size, so ECharts is not started; `chartOption` is tested below.
    expect(screen.getByRole('img', { name: 'Latency and loss' })).toBeTruthy();
    expect(screen.getByText('Quick scan: No problem found')).toBeTruthy();
    expect(screen.getByText('Quick scan: interrupted')).toBeTruthy();
  });

  it('opens the details of a path item in its tab', async () => {
    const backend = fakeBackend({ overview_summary: () => summary });
    render(<Root source={source()} backend={backend} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Router: OK' }));
    expect(useShellStore.getState().activeTab).toBe('connection');
  });

  it('runs diagnostics and opens the Diagnostics tab', async () => {
    const backend = fakeBackend({ overview_summary: () => summary, scan_start: () => 5 });
    render(<Root source={source()} backend={backend} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Run diagnostics' }));
    await waitFor(() => expect(called(backend, 'scan_start')).toHaveLength(1));
    await waitFor(() => expect(useShellStore.getState().activeTab).toBe('diagnostics'));
  });

  it('reads the summary again when a scan finishes', async () => {
    const backend = fakeBackend({ overview_summary: () => summary });
    render(<Root source={source()} backend={backend} />);
    await screen.findByText('Connection path');
    const before = called(backend, 'overview_summary').length;
    act(() => backend.emit({ kind: 'scanFinished', runId: 5, outcome: 'completed', saved: true }));
    await waitFor(() => expect(called(backend, 'overview_summary').length).toBeGreaterThan(before));
  });

  it('says when there is no scan yet, or when it was made on another network', async () => {
    const empty: OverviewSummary = {
      ...summary,
      network: null,
      origin: null,
      run: null,
      main: null,
      chart: null,
      events: [],
      path: summary.path.map((node) => ({ ...node, health: 'unknown' })),
    };
    const backend = fakeBackend({ overview_summary: () => empty });
    const { unmount } = render(<Root source={source()} backend={backend} />);
    expect(await screen.findByText('Network: unnamed · Wi-Fi en0 1 Gb/s')).toBeTruthy();
    expect(screen.getAllByText('No scan yet')).toHaveLength(2);
    expect(screen.getByText('No events yet.')).toBeTruthy();
    expect(screen.getByText('The last scan measured no latency.')).toBeTruthy();
    unmount();

    const elsewhere: OverviewSummary = {
      ...summary,
      run: { ...summary.run!, sameNetwork: false },
    };
    render(<Root source={source()} backend={fakeBackend({ overview_summary: () => elsewhere })} />);
    expect(
      await screen.findByText(
        'The last scan was made on another network. Run a scan to see figures for this one.',
      ),
    ).toBeTruthy();
  });

  it('is translated into Polish', async () => {
    const backend = fakeBackend({ overview_summary: () => summary });
    render(<Root source={source(['pl-PL'])} backend={backend} />);
    expect(
      await screen.findByText('Sieć: „Home” · Wi-Fi en0 1 Gb/s · ExampleNet AS64500'),
    ).toBeTruthy();
    expect(screen.getByText('Ścieżka połączenia')).toBeTruthy();
    expect(screen.getByText('5,2 ms · utrata 3,3%')).toBeTruthy();
    expect(screen.getByText('3 cele')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Uruchom diagnostykę' })).toBeTruthy();
  });
});

describe('chartOption', () => {
  it('keeps lost probes as gaps and follows the chart limits of ADR 006', () => {
    expect(
      Array.from(
        interleave([
          [1, 2],
          [3, null],
        ]),
      ),
    ).toEqual([1, 2, 3, NaN]);

    const option = chartOption(summary.chart!, {
      gateway: 'gateway',
      internet: 'internet',
      dns: 'DNS',
      loss: 'loss',
      latencyAxis: 'ms',
      lossAxis: 'loss %',
    }) as {
      animation: boolean;
      series: { type: string; name: string; data: unknown; sampling?: string }[];
    };
    expect(option.animation).toBe(false);
    expect(option.series.map((s) => [s.type, s.name])).toEqual([
      ['line', 'gateway'],
      ['line', 'internet'],
      ['line', 'DNS'],
      ['bar', 'loss'],
    ]);
    for (const series of option.series) {
      expect(series.data).toBeInstanceOf(Float64Array);
      expect(series.sampling).toBeUndefined();
    }
  });
});
