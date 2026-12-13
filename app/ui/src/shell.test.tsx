// The core ↔ UI bridge (ADR 015) on a fake backend: scans, events, permissions, storage.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeBackend, type FakeBackend, type RunListItem, type ScanProgress } from './api';
import { bundledCatalog } from './i18n/bundled';
import type { CatalogSource } from './i18n';
import { Root } from './Root';
import { scanFraction } from './state/scanStore';

function source(systemLocales = ['en-US']): CatalogSource {
  return { kind: 'bundled', load: () => Promise.resolve(bundledCatalog(systemLocales)) };
}

const progress = (phase: ScanProgress['phase'], stage: number | null = null): ScanProgress => ({
  phase,
  stage,
  stages: 5,
  startedAt: Date.now(),
  timeLimitMs: 180_000,
});

const storedRun: RunListItem = {
  id: 1,
  suite: 'quick_scan',
  started: Date.UTC(2026, 11, 13, 10, 0),
  outcome: 'completed',
  durationMs: 97_000,
  mainFinding: {
    id: 'flow_dependent_loss',
    level: 'certain',
    titleId: 'diag-flow-dependent-loss',
    levelId: 'diag-level-certain',
  },
};

async function openTab(name: string) {
  const nav = await screen.findByRole('navigation');
  fireEvent.click(within(nav).getByRole('button', { name }));
}

function called(backend: FakeBackend, command: string) {
  return backend.calls.filter((c) => c.command === command);
}

describe('scans', () => {
  it('start from Diagnostics, show live progress and list the stored run', async () => {
    let runs: RunListItem[] = [];
    const backend = fakeBackend({
      scan_start: () => 1,
      scan_runs: () => runs,
    });
    render(<Root source={source()} backend={backend} />);
    await openTab('Diagnostics');
    expect(await screen.findByText('No scans yet.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Run quick scan' }));
    await waitFor(() => expect(called(backend, 'scan_start')).toHaveLength(1));

    act(() => backend.emit({ kind: 'scanProgress', runId: 1, progress: progress('starting') }));
    expect(await screen.findByRole('button', { name: 'Stop' })).toBeTruthy();
    act(() => backend.emit({ kind: 'scanProgress', runId: 1, progress: progress('stage', 1) }));
    // In the tab and in the sidebar.
    expect(await screen.findAllByText('Stage 2 of 5')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Scan in progress' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    await waitFor(() => expect(called(backend, 'scan_cancel')).toHaveLength(1));

    runs = [storedRun];
    act(() => backend.emit({ kind: 'scanFinished', runId: 1, outcome: 'cancelled', saved: true }));
    expect(
      await screen.findByText('The scan has finished and its results are saved.'),
    ).toBeTruthy();
    // The finished event refreshes the list from the database.
    const table = await screen.findByRole('table', { name: 'Saved scans' });
    expect(within(table).getByText('Flow-dependent loss')).toBeTruthy();
    expect(within(table).getByText('certain')).toBeTruthy();
    expect(within(table).getByText('1 min 37 s')).toBeTruthy();
    expect(within(table).getByText('Completed')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Scan in progress' })).toBeNull();
  });

  it('show a scan that was already running when the window loaded', async () => {
    const backend = fakeBackend({
      scan_status: () => ({ runId: 4, progress: progress('fingerprint') }),
    });
    render(<Root source={source()} backend={backend} />);
    const indicator = await screen.findByRole('button', { name: 'Scan in progress' });
    expect(within(indicator).getByText('Reading the network fingerprint')).toBeTruthy();
    // A click opens Diagnostics.
    fireEvent.click(indicator);
    expect(await screen.findByRole('button', { name: 'Stop' })).toBeTruthy();
  });

  it('explain why a scan cannot start', async () => {
    const backend = fakeBackend({
      scan_start: () => {
        throw { code: 'scan-already-running', detail: '3' };
      },
    });
    render(<Root source={source()} backend={backend} />);
    await openTab('Diagnostics');
    fireEvent.click(await screen.findByRole('button', { name: 'Run quick scan' }));
    expect((await screen.findByRole('alert')).textContent).toBe('A scan is already running.');
  });

  it('progress grows with the phase', () => {
    const order = [
      progress('starting'),
      progress('fingerprint'),
      progress('stage', 0),
      progress('stage', 4),
      progress('final_check'),
    ].map((p) => scanFraction({ runId: 1, progress: p }));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(order.at(-1)).toBeLessThan(1);
  });
});

describe('shell', () => {
  it('opens the tab the core asks for (the tray)', async () => {
    const backend = fakeBackend();
    render(<Root source={source()} backend={backend} />);
    await screen.findByRole('navigation');
    await waitFor(() => expect(called(backend, 'scan_status')).toHaveLength(1));
    act(() => backend.emit({ kind: 'navigate', tab: 'diagnostics' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Diagnostics' })).toBeTruthy();
    expect(window.location.hash).toBe('#/diagnostics');
  });

  it('tells Rust the UI language, for the tray', async () => {
    const backend = fakeBackend();
    render(<Root source={source(['pl-PL'])} backend={backend} />);
    await waitFor(() =>
      expect(called(backend, 'shell_set_language').map((c) => c.args.language)).toEqual(['pl']),
    );
  });

  it('warns when results are not being saved', async () => {
    const backend = fakeBackend({
      shell_info: () => ({ version: '0.1.0', storageProblem: 'newer-schema' }),
    });
    render(<Root source={source()} backend={backend} />);
    expect(await screen.findByText('Results are not being saved')).toBeTruthy();
    expect(screen.getByText(/created by a newer version/)).toBeTruthy();
  });
});

describe('permission status', () => {
  it('shows what is blocked and opens the right system settings', async () => {
    let localNetwork: unknown = null;
    const backend = fakeBackend({
      permissions_status: () => ({
        os: 'macos',
        localNetwork,
        location: 'not-determined',
        icmp: 'granted',
      }),
      permissions_check_local_network: () => {
        localNetwork = { state: 'denied', checkedAt: Date.now(), source: 'check' };
        return localNetwork;
      },
      permissions_open_settings: () => null,
      permissions_request_location: () => null,
    });
    render(<Root source={source()} backend={backend} />);
    await openTab('Settings');

    expect(await screen.findByText(/Not checked yet/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Check now' }));
    expect(await screen.findByText('Access to the local network is blocked by macOS')).toBeTruthy();
    expect(screen.getByText('Blocked')).toBeTruthy();
    expect(screen.getByText(/^Checked /)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Open Local Network settings' }));
    await waitFor(() =>
      expect(called(backend, 'permissions_open_settings').map((c) => c.args.pane)).toEqual([
        'local-network',
      ]),
    );

    // Location: explained first, asked only on "Continue".
    expect(screen.getByText('Show the Wi-Fi network name?')).toBeTruthy();
    expect(called(backend, 'permissions_request_location')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(called(backend, 'permissions_request_location')).toHaveLength(1));
    expect(screen.getByText('Allowed')).toBeTruthy();
  });

  it('marks what this system does not need', async () => {
    const backend = fakeBackend({
      permissions_status: () => ({
        os: 'windows',
        localNetwork: null,
        location: 'denied',
        icmp: 'not-required',
      }),
    });
    render(<Root source={source()} backend={backend} />);
    await openTab('Settings');
    expect(await screen.findAllByText('Not needed on this system')).toHaveLength(2);
    expect(screen.getByText('Wi-Fi details are hidden')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Check now' })).toBeNull();
  });
});
