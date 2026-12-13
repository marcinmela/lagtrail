// The Comparisons tab (S18, mockup 04) rendered from `demo-view.json`, which Rust writes from the
// five runs of the original session (`commands::comparisons::view`).
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBackend, type FakeBackend } from '../../api';
import { bundledCatalog } from '../../i18n/bundled';
import type { CatalogSource } from '../../i18n';
import { Root } from '../../Root';
import { useShellStore } from '../../state/shellStore';
import diagnosticsDemoJson from '../diagnostics/demo-view.json';
import { useDiagnosticsStore } from '../diagnostics/store';
import type { DiagnosticsView } from '../diagnostics/types';
import demoJson from './demo-view.json';
import { evidenceBeforeRestart, FRESH_MS } from './evidence';
import { useComparisonsStore } from './store';
import type { ComparisonsView, ExperimentItem, StepView } from './types';

const demoView = demoJson as ComparisonsView;

function source(systemLocales = ['en-US']): CatalogSource {
  return { kind: 'bundled', load: () => Promise.resolve(bundledCatalog(systemLocales)) };
}

/** The demo's runs as a stored experiment (id 3). */
const stored: ComparisonsView = {
  ...demoView,
  demo: false,
  experiment: { ...demoView.experiment, id: 3 },
  columns: demoView.columns.map((c, i) => ({ ...c, runId: 100 + i })),
};

const item: ExperimentItem = {
  id: 3,
  name: 'Lost DNS',
  created: demoView.experiment.created,
  runs: 5,
};

async function openTab(name = 'Comparisons') {
  const nav = await screen.findByRole('navigation');
  fireEvent.click(within(nav).getByRole('button', { name }));
}

function called(backend: FakeBackend, command: string) {
  return backend.calls.filter((c) => c.command === command);
}

beforeEach(() => {
  useComparisonsStore.setState({ demo: false, experimentId: null });
  useDiagnosticsStore.setState({ demo: false, runId: null });
  useShellStore.getState().navigate('overview');
});

describe('demo mode (mockup 04 from the original session)', () => {
  async function showDemo(systemLocales?: string[]): Promise<FakeBackend> {
    const backend = fakeBackend({
      comparisons_list: () => [],
      comparisons_step: () => null,
      comparisons_demo: () => demoView,
    });
    render(<Root source={source(systemLocales)} backend={backend} />);
    await openTab(systemLocales ? 'Porównania' : 'Comparisons');
    fireEvent.click(
      await screen.findByRole('button', { name: systemLocales ? 'Pokaż demo' : 'Show demo' }),
    );
    await screen.findByRole('table');
    return backend;
  }

  it('shows the five runs, the other network marked', async () => {
    await showDemo();
    expect(screen.getByText('Demo: example data')).toBeTruthy();
    expect(screen.getByText('Experiment: “Lost DNS” · 5 runs')).toBeTruthy();
    const table = screen.getByRole('table', { name: 'Comparison matrix' });
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((h) => h.textContent);
    expect(headers).toEqual([
      'Test',
      'A · Cablebefore restartCurrent state',
      'B · Wi-Fibefore restartWi-Fi instead of cable',
      'C · Other networkdifferent networkAgain, without a change',
      'D · Wi-Fiafter restartRouter restart',
      'E · Cableafter restartCable instead of Wi-Fi',
    ]);
    const row = (label: string) =>
      within(table).getByRole('rowheader', { name: label }).closest('tr')!.querySelectorAll('td');
    const cells = (label: string) => [...row(label)].map((c) => c.textContent);
    expect(cells('Gateway · interface')).toEqual([
      '192.168.50.1 · en5',
      '192.168.50.1 · en0',
      '10.44.0.1 · en0',
      '192.168.50.1 · en0',
      '192.168.50.1 · en5',
    ]);
    expect(cells('First ISP hop')[2]).toBe('198.51.100.200');
    expect(cells('Provider (AS)')[2]).toBe('AS64501 ExampleMobile');
    expect(cells('UDP/53 (DNS): good flows')).toEqual(['50%', '50%', '100%', '100%', '100%']);
    expect(cells('TCP 443: good flows')).toEqual(['60%', '60%', '100%', '100%', '100%']);
    expect(cells('Ping: addresses answering')).toEqual([
      '2 / 3',
      '2 / 3',
      '3 / 3',
      '3 / 3',
      '3 / 3',
    ]);
    expect(cells('Dead flows')).toEqual(['yes (14 of 30)', 'yes (14 of 30)', 'no', 'no', 'no']);
    expect(cells('Verdict')).toEqual(['Fault', 'Fault', 'OK', 'OK', 'OK']);
  });

  it('draws the conclusions of mockup 04', async () => {
    await showDemo();
    const list = screen.getByRole('list', { name: 'Automatic conclusions' });
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      'Cable, port, dock and network card ruled out: the same fault over cable and Wi-Fi (A, B).',
      'This computer works on another network (C), while yours shows the fault (A, B): the computer is fine.',
      'C has a different network fingerprint: it says nothing about your router.',
      'After the router restart the fault cleared (D, E).',
      "Cause: the router (NAT) or the provider's session. They cannot be told apart, because the restart changed both at once.",
      'If it returns: save the evidence first, then bypass the router.',
    ]);
  });

  it('starts and stores nothing', async () => {
    const backend = await showDemo();
    const next = screen.getByRole('list', { name: 'Next experiment' });
    for (const button of within(next).getAllByRole('button', { name: 'Start' })) {
      expect((button as HTMLButtonElement).disabled).toBe(true);
    }
    expect(screen.queryByRole('button', { name: 'New experiment' })).toBeNull();
    const writes = backend.calls.filter(
      (c) =>
        c.command.startsWith('comparisons_') &&
        !['comparisons_demo', 'comparisons_list', 'comparisons_step'].includes(c.command),
    );
    expect(writes).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Close demo' }));
    await waitFor(() => expect(screen.queryByRole('table')).toBeNull());
  });

  it('speaks Polish', async () => {
    await showDemo(['pl-PL']);
    const table = screen.getByRole('table', { name: 'Macierz porównań' });
    expect(within(table).getByText('C · Inna sieć')).toBeTruthy();
    expect(within(table).getAllByText('po restarcie')).toHaveLength(2);
    expect(screen.getByText('Eksperyment: „Lost DNS” · 5 pomiarów')).toBeTruthy();
    expect(screen.getByText('Po restarcie routera usterka zniknęła (D, E).')).toBeTruthy();
  });
});

describe('a stored experiment', () => {
  function backendWith(step: () => StepView | null, view: ComparisonsView = stored) {
    return fakeBackend({
      comparisons_list: () => [item],
      comparisons_view: () => view,
      comparisons_step: step,
      comparisons_begin: () => null,
      comparisons_check: () => null,
      comparisons_run: () => 77,
      comparisons_cancel: () => true,
    });
  }

  it('begins the change the user picks', async () => {
    // Only the first two runs: the fault is there, so changes are suggested.
    const twoRuns: ComparisonsView = {
      ...stored,
      columns: stored.columns.slice(0, 2),
      catalog: stored.catalog.map((c) => ({
        ...c,
        recommended: c.change === 'other_network' || c.change === 'router_restart',
      })),
    };
    const backend = backendWith(() => null, twoRuns);
    render(<Root source={source()} backend={backend} />);
    await openTab();
    const next = await screen.findByRole('list', { name: 'Next experiment' });
    const items = within(next).getAllByRole('listitem');
    // Suggested ones first.
    expect(items[0]?.textContent).toContain('Another network');
    expect(items[0]?.textContent).toContain('suggested');
    // A suggested restart asks to save the evidence first.
    expect(within(items[1]!).getByText('Save the evidence first')).toBeTruthy();
    fireEvent.click(within(items[0]!).getByRole('button', { name: 'Start' }));
    await waitFor(() =>
      expect(called(backend, 'comparisons_begin')[0]?.args).toEqual({
        id: 3,
        change: 'other_network',
      }),
    );
  });

  it('waits for the network change, then checks on "Done"', async () => {
    let step: StepView | null = {
      experimentId: 3,
      change: 'to_cable',
      changeId: 'comparisons-change-to-cable',
      started: 0,
      phase: 'waiting',
      watching: true,
      noNetwork: false,
    };
    const backend = backendWith(() => step);
    render(<Root source={source()} backend={backend} />);
    await openTab();
    await screen.findByText('Waiting for the network to change…');
    expect(screen.getByText(/^Connect the computer to the same router with a cable/)).toBeTruthy();
    // Nothing else can start while a step is in progress.
    const next = screen.getByRole('list', { name: 'Next experiment' });
    expect(
      within(next)
        .getAllByRole('button', { name: 'Start' })
        .every((b) => (b as HTMLButtonElement).disabled),
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(called(backend, 'comparisons_check')).toHaveLength(1));

    // The core announces the change of the step.
    step = { ...step, phase: 'settling' };
    act(() => backend.emit({ kind: 'experimentUpdated', experimentId: 3 }));
    await screen.findByText('The network changed. Waiting for it to settle…');
  });

  it('asks before running on an unexpected network, and runs at once otherwise', async () => {
    const base = {
      experimentId: 3,
      change: 'repeat' as const,
      changeId: 'comparisons-change-repeat',
      started: 5,
    };
    let step: StepView | null = {
      ...base,
      phase: 'checked',
      check: {
        relation: 'different',
        expect: 'same_network',
        interface: 'en0',
        interfaceKind: 'wifi',
        gateway: '10.44.0.1',
        networkOk: false,
        interfaceOk: true,
      },
    };
    const backend = backendWith(() => step);
    render(<Root source={source()} backend={backend} />);
    await openTab();
    await screen.findByText(
      'Expected the same network, but you are on a different one. A run here is marked and kept apart from your network.',
    );
    expect(screen.getByText('A different network (gateway 10.44.0.1).')).toBeTruthy();
    expect(called(backend, 'comparisons_run')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Run anyway' }));
    await waitFor(() => expect(called(backend, 'comparisons_run')).toHaveLength(1));

    // A check as expected starts the tests without asking.
    step = {
      ...base,
      started: 6,
      phase: 'checked',
      check: {
        relation: 'same',
        expect: 'same_network',
        interface: 'en5',
        interfaceKind: 'ethernet',
        gateway: '192.168.50.1',
        networkOk: true,
        interfaceOk: true,
      },
    };
    act(() => backend.emit({ kind: 'experimentUpdated', experimentId: 3 }));
    await screen.findByText('Same network as run A.');
    await waitFor(() => expect(called(backend, 'comparisons_run')).toHaveLength(2));
    expect(called(backend, 'comparisons_run')[1]?.args).toEqual({ id: 3 });
  });

  it('offers to run again when the automatic run fails', async () => {
    const step: StepView = {
      experimentId: 3,
      change: 'to_cable',
      changeId: 'comparisons-change-to-cable',
      started: 7,
      phase: 'checked',
      check: {
        relation: 'same',
        expect: 'same_network',
        interface: 'en5',
        interfaceKind: 'ethernet',
        gateway: '192.168.50.1',
        networkOk: true,
        interfaceOk: true,
      },
    };
    const backend = fakeBackend({
      comparisons_list: () => [item],
      comparisons_view: () => stored,
      comparisons_step: () => step,
      comparisons_run: () => {
        throw { code: 'scan-already-running', detail: '5' };
      },
    });
    render(<Root source={source()} backend={backend} />);
    await openTab();
    fireEvent.click(await screen.findByRole('button', { name: 'Run the tests' }));
    await waitFor(() => expect(called(backend, 'comparisons_run')).toHaveLength(2));
  });

  it('creates an experiment and measures the current state first', async () => {
    const backend = fakeBackend({
      comparisons_list: () => [],
      comparisons_step: () => null,
      comparisons_create: () => 9,
      comparisons_begin: () => null,
      comparisons_view: () => null,
    });
    render(<Root source={source()} backend={backend} />);
    await openTab();
    await screen.findByText(/^An experiment runs the same tests after each change/);
    fireEvent.click(screen.getAllByRole('button', { name: 'New experiment' })[0]!);
    const name = await screen.findByRole('textbox', { name: 'Name' });
    expect((name as HTMLInputElement).value).toMatch(/^Experiment of /);
    fireEvent.change(name, { target: { value: 'Evening drops' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(called(backend, 'comparisons_begin')[0]?.args).toEqual({ id: 9, change: 'baseline' }),
    );
    expect(called(backend, 'comparisons_create')[0]?.args).toEqual({
      name: 'Evening drops',
      runId: null,
    });
  });
});

describe('starting from the Diagnostics tab (S13 buttons enabled)', () => {
  const diagnosticsDemo = diagnosticsDemoJson as DiagnosticsView;

  it('opens the Comparisons demo from the Diagnostics demo', async () => {
    const backend = fakeBackend({
      diagnostics_demo: () => diagnosticsDemo,
      comparisons_list: () => [],
      comparisons_step: () => null,
      comparisons_demo: () => demoView,
    });
    render(<Root source={source()} backend={backend} />);
    await openTab('Diagnostics');
    fireEvent.click(await screen.findByRole('button', { name: 'Show demo' }));
    const next = await screen.findByRole('list', { name: 'Suggested next steps' });
    const starts = within(next).getAllByRole('button', { name: 'Start' });
    expect(starts.length).toBeGreaterThan(0);
    fireEvent.click(starts[0]!);
    await screen.findByRole('table', { name: 'Comparison matrix' });
    expect(called(backend, 'comparisons_create')).toHaveLength(0);
  });

  it('makes a stored run the first column and begins the change', async () => {
    const backend = fakeBackend({
      scan_runs: () => [
        {
          id: 12,
          suite: 'quick_scan',
          started: diagnosticsDemo.started,
          outcome: 'completed',
          durationMs: 97_000,
          mainFinding: null,
        },
      ],
      diagnostics_run: () => ({ ...diagnosticsDemo, demo: false, runId: 12 }),
      comparisons_list: () => [item],
      comparisons_step: () => null,
      comparisons_create: () => 3,
      comparisons_begin: () => null,
      comparisons_view: () => stored,
    });
    render(<Root source={source()} backend={backend} />);
    await openTab('Diagnostics');
    const next = await screen.findByRole('list', { name: 'Suggested next steps' });
    const bypass = within(next)
      .getAllByRole('listitem')
      .find((li) => li.textContent?.includes('without the router'))!;
    fireEvent.click(within(bypass).getByRole('button', { name: 'Start' }));
    await screen.findByRole('table', { name: 'Comparison matrix' });
    expect(called(backend, 'comparisons_create')[0]?.args).toEqual({
      name: 'Flow-dependent loss',
      runId: 12,
    });
    expect(called(backend, 'comparisons_begin')[0]?.args).toEqual({
      id: 3,
      change: 'bypass_router',
    });
  });
});

describe('saving evidence before a restart', () => {
  it('names the newest run on the home network that shows the fault', () => {
    const b = demoView.columns[1]!;
    const before: ComparisonsView = { ...demoView, columns: demoView.columns.slice(0, 3) };
    expect(evidenceBeforeRestart(before, b.started + 60_000)).toEqual({
      kind: 'saved',
      letter: 'B',
    });
    expect(evidenceBeforeRestart(before, b.started + FRESH_MS + 1)).toEqual({
      kind: 'stale',
      letter: 'B',
    });
    // After the restart the newest home run is fine: nothing to save.
    expect(evidenceBeforeRestart(demoView, b.started)).toEqual({ kind: 'none' });
  });
});
