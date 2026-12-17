// The Diagnostics tab (S13, mockup 02) rendered from `demo-view.json`, which Rust writes from the
// S10 fixture (`commands::diagnostics::view`): what Rust sends is what these tests render.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBackend, type FakeBackend, type RunListItem } from '../../api';
import { bundledCatalog } from '../../i18n/bundled';
import type { CatalogSource } from '../../i18n';
import { Root } from '../../Root';
import demoJson from './demo-view.json';
import { useDiagnosticsStore } from './store';
import type { DiagnosticsView, DnsTests, NetTests } from './types';

const demoView = demoJson as DiagnosticsView;

function source(systemLocales = ['en-US']): CatalogSource {
  return { kind: 'bundled', load: () => Promise.resolve(bundledCatalog(systemLocales)) };
}

const storedRun: RunListItem = {
  id: 12,
  suite: 'quick_scan',
  started: demoView.started,
  outcome: 'completed',
  durationMs: 97_000,
  mainFinding: {
    id: 'flow_dependent_loss',
    level: 'certain',
    titleId: 'diag-flow-dependent-loss',
    levelId: 'diag-level-certain',
  },
};

async function openDiagnostics(name = 'Diagnostics') {
  const nav = await screen.findByRole('navigation');
  fireEvent.click(within(nav).getByRole('button', { name }));
}

function called(backend: FakeBackend, command: string) {
  return backend.calls.filter((c) => c.command === command);
}

beforeEach(() => {
  useDiagnosticsStore.setState({ demo: false, runId: null });
});

describe('demo mode (mockup 02 from the S10 fixture)', () => {
  async function showDemo(): Promise<FakeBackend> {
    const backend = fakeBackend({ diagnostics_demo: () => demoView });
    render(<Root source={source()} backend={backend} />);
    await openDiagnostics();
    fireEvent.click(await screen.findByRole('button', { name: 'Show demo' }));
    await screen.findByText('Demo: example data');
    await screen.findByRole('list', { name: 'Wizard' });
    return backend;
  }

  it('shows the wizard at the experiments step, with the run in numbers', async () => {
    await showDemo();
    expect(screen.getByText(/^Demo · .* · Wi-Fi en0$/)).toBeTruthy();
    const wizard = screen.getByRole('list', { name: 'Wizard' });
    const steps = within(wizard).getAllByRole('listitem');
    expect(steps.map((s) => s.textContent)).toEqual([
      'Quick scanDone',
      'Path segmentsDone',
      'Flow testDone',
      'Loss directionDone',
      // The number is the step's icon (hidden from screen readers).
      '5ExperimentsNext step',
      '6Report for the providerNot yet',
    ]);
    expect(steps[4]?.getAttribute('aria-current')).toBe('step');
    expect(screen.getByText('Scan time: 1 min 37 s')).toBeTruthy();
    expect(screen.getByText('Probes sent: 490')).toBeTruthy();
    expect(screen.getByText('Network fingerprint: unchanged')).toBeTruthy();
    // The demo measures nothing, so it offers no scan of the real network.
    expect(screen.queryByRole('button', { name: 'Repeat scan' })).toBeNull();
    // It opens the Reports tab on the demo (S19).
    expect(
      (screen.getByRole('button', { name: 'Export evidence (.zip)' }) as HTMLButtonElement)
        .disabled,
    ).toBe(false);
  });

  it('shows the path segments with evidence levels and the permission warning', async () => {
    await showDemo();
    const list = screen.getByRole('list', { name: 'Path segments' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(7);
    const row = (label: string) => rows.find((r) => r.textContent?.startsWith(label));
    expect(row('Internet provider')?.textContent).toBe(
      'Internet providerFlow-dependent losscertain',
    );
    expect(row('Router (internet side, NAT)')?.textContent).toContain('certain');
    expect(row('Services (DNS)')?.textContent).toBe(
      'Services (DNS)Not the cause (Flow-dependent loss)certain',
    );
    // No level is invented for a segment nothing points at.
    expect(row('This computer')?.textContent).toBe('This computerNothing points here');

    expect(
      screen.getByText("Measurement warning: macOS blocks this app's access to the local network"),
    ).toBeTruthy();
    // Demo data does not send anyone to their own settings.
    expect(screen.queryByRole('button', { name: 'Open Local Network settings' })).toBeNull();
  });

  it('shows the flow test as a heat map, one row per flow', async () => {
    await showDemo();
    expect(screen.getByText('192.0.2.53 · UDP/53 (DNS) · 10 flows × 6 tries')).toBeTruthy();
    const map = screen.getByRole('list', { name: 'Flows of UDP/53 (DNS), one row per flow' });
    const rows = within(map).getAllByRole('listitem');
    expect(rows).toHaveLength(10);
    expect(rows[0]?.getAttribute('aria-label')).toBe('Flow 49152: 0 of 6 answered');
    expect(rows[1]?.getAttribute('aria-label')).toBe('Flow 49153: 6 of 6 answered');
    expect(within(rows[0]!).getAllByTitle('lost')).toHaveLength(6);
    expect(screen.getByText('Dead flows: 5/10 · consistent: 10/10')).toBeTruthy();
    expect(screen.getByText(/^Chance of this under random loss: p = 2·10⁻¹⁵$/)).toBeTruthy();
    expect(
      screen.getByText('All protocols: 14/30 flows dead, flow-dependent in 3 of 3'),
    ).toBeTruthy();

    // ICMP spreads its flows over three addresses: rows name them.
    fireEvent.click(screen.getByRole('radio', { name: 'ICMP (ping)' }));
    const icmp = await screen.findByRole('list', {
      name: 'Flows of ICMP (ping), one row per flow',
    });
    expect(within(icmp).getAllByRole('listitem')[1]?.getAttribute('aria-label')).toBe(
      'Flow 49353 → 192.0.2.54: 0 of 6 answered',
    );
  });

  it('shows the main finding, its limits, "Why?" and the next steps', async () => {
    await showDemo();
    const main = screen.getByRole('region', { name: 'Main finding' });
    expect(within(main).getByText('Flow-dependent loss')).toBeTruthy();
    expect(
      within(main).getByText(/^14 connections \(flows\) never got an answer.*\(p = 3·10⁻⁴⁴\)/),
    ).toBeTruthy();
    expect(
      within(main).getByText('Where it may sit: router (internet side, NAT), internet provider'),
    ).toBeTruthy();
    expect(within(main).getByText('Not the cause, only a symptom: services (DNS)')).toBeTruthy();
    expect(
      within(main).getByText('Router or internet provider: cannot be told apart from here'),
    ).toBeTruthy();
    expect(within(main).getByText('The dead connections get no further than hop 1')).toBeTruthy();

    const why = within(main).getAllByRole('button', { name: 'Why do we think so?' })[0]!;
    expect(why.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(why);
    expect(why.getAttribute('aria-expanded')).toBe('true');
    expect(within(main).getByText('Dead flows (never answered): 14')).toBeTruthy();

    const next = screen.getByRole('list', { name: 'Suggested next steps' });
    const items = within(next).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(items[0]?.textContent).toMatch(/^1\.Restart the router/);
    expect(items[1]?.textContent).toMatch(/^2\.Connect the computer to the provider/);
    expect(items[2]?.textContent).toMatch(/^3\.Report the problem/);

    expect(screen.getByText('Also seen (not faults)')).toBeTruthy();
    expect(screen.getByText('A router limits its answers to traceroute')).toBeTruthy();
  });

  it('reads only the fixture: nothing is started or stored, and closing returns', async () => {
    const backend = await showDemo();
    expect(called(backend, 'diagnostics_demo')).toHaveLength(1);
    expect(called(backend, 'diagnostics_run')).toHaveLength(0);
    expect(called(backend, 'scan_start')).toHaveLength(0);
    // The run list is hidden in demo mode, so the demo cannot be mistaken for a saved scan.
    expect(screen.queryByRole('table', { name: 'Saved scans' })).toBeNull();

    // A scan that ends elsewhere (the tray) does not close the demo.
    act(() => backend.emit({ kind: 'scanFinished', runId: 3, outcome: 'completed', saved: true }));
    expect(screen.getByText('Demo: example data')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Close demo' }));
    await waitFor(() => expect(screen.queryByText('Demo: example data')).toBeNull());
    expect(await screen.findByText('No scans yet.')).toBeTruthy();
  });
});

describe('stored runs', () => {
  it('show the newest finished run, with the permission action', async () => {
    const backend = fakeBackend({
      scan_runs: () => [storedRun],
      diagnostics_run: ({ id }) => ({ ...demoView, runId: id, demo: false }),
      permissions_open_settings: () => null,
    });
    render(<Root source={source()} backend={backend} />);
    await openDiagnostics();
    expect(await screen.findByText(/^Run #12 · .* · Wi-Fi en0$/)).toBeTruthy();
    expect(called(backend, 'diagnostics_run')[0]?.args).toEqual({ id: 12 });
    expect(screen.getByRole('button', { name: 'Repeat scan' })).toBeTruthy();
    expect(screen.queryByText('Demo: example data')).toBeNull();

    const table = screen.getByRole('table', { name: 'Saved scans' });
    expect(within(table).getAllByRole('row')[1]?.getAttribute('aria-current')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'Open Local Network settings' }));
    await waitFor(() =>
      expect(called(backend, 'permissions_open_settings')[0]?.args).toEqual({
        pane: 'local-network',
      }),
    );
  });

  it('show a run picked in the list', async () => {
    const older: RunListItem = { ...storedRun, id: 11, started: storedRun.started - 3_600_000 };
    const backend = fakeBackend({
      scan_runs: () => [storedRun, older],
      diagnostics_run: ({ id }) => ({ ...demoView, runId: id, demo: false }),
    });
    render(<Root source={source()} backend={backend} />);
    await openDiagnostics();
    await screen.findByText(/^Run #12 /);
    const table = screen.getByRole('table', { name: 'Saved scans' });
    fireEvent.click(within(table).getByRole('button', { name: /^Show the scan of / }));
    expect(await screen.findByText(/^Run #11 /)).toBeTruthy();
  });

  it('say so when there is nothing to show', async () => {
    render(<Root source={source()} backend={fakeBackend()} />);
    await openDiagnostics();
    expect(await screen.findByText(/^No scan to show yet\./)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Run quick scan' })).toBeTruthy();
  });
});

describe('Full diagnostics (S21)', () => {
  const dnsTests: DnsTests = {
    servers: [
      {
        address: '192.0.2.53',
        role: 'system',
        transports: [
          { transport: 'udp', works: false, answered: 0, attempts: 2, rttMs: null },
          { transport: 'tcp', works: false, answered: 0, attempts: 2, rttMs: null },
        ],
        cachedMs: null,
        uncachedMs: null,
        late: 0,
        lateSent: 5,
        identity: null,
        nxdomainRewritten: null,
        nxdomainQueries: null,
        dnssec: null,
        large: null,
      },
      {
        address: '1.1.1.1',
        role: 'public',
        transports: [
          { transport: 'udp', works: false, answered: 0, attempts: 2, rttMs: null },
          { transport: 'tcp', works: false, answered: 0, attempts: 2, rttMs: null },
          { transport: 'dot', works: true, answered: 2, attempts: 2, rttMs: 31 },
          { transport: 'doh', works: true, answered: 2, attempts: 2, rttMs: 35 },
        ],
        cachedMs: null,
        uncachedMs: null,
        late: null,
        lateSent: null,
        identity: 'plain_failed',
        nxdomainRewritten: null,
        nxdomainQueries: null,
        dnssec: null,
        large: null,
      },
    ],
  };

  it('starts the Full diagnostics from the scan panel', async () => {
    const backend = fakeBackend({ scan_runs: () => [], scan_start: () => 13 });
    render(<Root source={source()} backend={backend} />);
    await openDiagnostics();
    fireEvent.click(await screen.findByRole('button', { name: 'Run full diagnostics' }));
    await waitFor(() =>
      expect(called(backend, 'scan_start')[0]?.args).toEqual({ suite: 'full_diagnostics' }),
    );
  });

  it('shows the DNS tests of each server, a dash for what was not tested', async () => {
    const backend = fakeBackend({
      scan_runs: () => [{ ...storedRun, suite: 'full_diagnostics' }],
      diagnostics_run: ({ id }) => ({ ...demoView, runId: id, demo: false, dnsTests }),
    });
    render(<Root source={source()} backend={backend} />);
    await openDiagnostics();
    const table = await screen.findByRole('table', { name: 'DNS tests' });
    const rows = within(table).getAllByRole('row');
    expect(within(rows[1]!).getByText("this computer's")).toBeTruthy();
    expect(within(rows[1]!).getAllByText('no answer')).toHaveLength(2);
    expect(within(rows[1]!).getAllByText('–')).toHaveLength(3);
    expect(within(rows[2]!).getByText('31 ms')).toBeTruthy();
    expect(screen.getByText('Only encrypted queries were answered')).toBeTruthy();
    expect(screen.getByText('Answers after the time limit: 0 of 5')).toBeTruthy();
  });

  it("labels the router's own DNS server", async () => {
    const routerDns: DnsTests = {
      servers: [
        {
          ...dnsTests.servers[0]!,
          address: '192.168.50.1',
          role: 'router',
        },
      ],
    };
    const backend = fakeBackend({
      scan_runs: () => [{ ...storedRun, suite: 'full_diagnostics' }],
      diagnostics_run: ({ id }) => ({
        ...demoView,
        runId: id,
        demo: false,
        dnsTests: routerDns,
      }),
    });
    render(<Root source={source()} backend={backend} />);
    await openDiagnostics();
    const table = await screen.findByRole('table', { name: 'DNS tests' });
    expect(within(table).getByText("the router's")).toBeTruthy();
  });

  // Synthetic values only (ADR 007): the documentation router and addresses.
  const netTests: NetTests = {
    router: {
      model: 'ExampleNet EX-1000',
      upnp: true,
      natpmp: true,
      pcp: false,
      wan: 'shared',
      uptimeS: 90000,
    },
    https: [
      {
        url: 'https://example.com/',
        ok: false,
        certificateRejected: true,
        totalMs: 40,
      },
      { url: 'https://example.net/', ok: true, certificateRejected: false, totalMs: 120 },
    ],
    largeTransfer: 'stalled',
    captive: 'open',
    quic: [{ target: 'example.com:443', ok: false, handshakeMs: null }],
    ports: [
      { target: '192.0.2.10:853', state: 'filtered' },
      { target: '192.0.2.10:22', state: 'not_measured' },
    ],
    ipv6Route: true,
    ipv6: { sent: 3, v4Answered: 3, v6Answered: 0, v4Ms: 21, v6Ms: null },
  };

  function rowOf(table: HTMLElement, test: string, target?: string): HTMLElement {
    const row = within(table)
      .getAllByRole('row')
      .find(
        (r) =>
          within(r).queryByText(test) !== null &&
          (target === undefined || within(r).queryByText(target) !== null),
      );
    expect(row).toBeTruthy();
    return row!;
  }

  it('shows the network tests: the router, problems in red, filters neutral', async () => {
    const backend = fakeBackend({
      scan_runs: () => [{ ...storedRun, suite: 'full_diagnostics' }],
      diagnostics_run: ({ id }) => ({ ...demoView, runId: id, demo: false, netTests }),
    });
    render(<Root source={source()} backend={backend} />);
    await openDiagnostics();
    const table = await screen.findByRole('table', { name: 'Network tests' });
    const router = rowOf(table, 'Router (UPnP, NAT-PMP, PCP)');
    expect(within(router).getByText('ExampleNet EX-1000')).toBeTruthy();
    expect(within(router).getByText('Answered: UPnP, NAT-PMP')).toBeTruthy();
    expect(
      within(router).getByText('Internet side: a shared address (carrier-grade NAT)'),
    ).toBeTruthy();
    expect(within(router).getByText('Running for 1 d 1 h')).toBeTruthy();
    expect(within(rowOf(table, 'Login page (captive portal)')).getByText('none')).toBeTruthy();
    expect(
      within(rowOf(table, 'HTTPS', 'https://example.com/')).getByText('certificate not accepted'),
    ).toBeTruthy();
    expect(within(rowOf(table, 'HTTPS', 'https://example.net/')).getByText('120 ms')).toBeTruthy();
    expect(within(rowOf(table, 'Large download (path MTU)')).getByText('stalled')).toBeTruthy();
    const ipv6 = rowOf(table, 'IPv4 and IPv6');
    expect(within(ipv6).getByText('IPv4: 3 of 3 connected, 21 ms')).toBeTruthy();
    expect(within(ipv6).getByText('IPv6: 0 of 3 connected')).toBeTruthy();
    expect(
      within(rowOf(table, 'QUIC (HTTP/3)', 'example.com:443')).getByText('no answer'),
    ).toBeTruthy();
    expect(
      within(rowOf(table, 'Outgoing port', '192.0.2.10:853')).getByText('no answer'),
    ).toBeTruthy();
    expect(within(rowOf(table, 'Outgoing port', '192.0.2.10:22')).getByText('–')).toBeTruthy();
  });

  it('says what was not tested: no IPv6 route, a router that answered nothing', async () => {
    const quiet: NetTests = {
      router: { model: null, upnp: false, natpmp: false, pcp: false, wan: null, uptimeS: null },
      https: [],
      largeTransfer: 'undetermined',
      captive: null,
      quic: [],
      ports: [],
      ipv6Route: false,
      ipv6: null,
    };
    const backend = fakeBackend({
      scan_runs: () => [{ ...storedRun, suite: 'full_diagnostics' }],
      diagnostics_run: ({ id }) => ({ ...demoView, runId: id, demo: false, netTests: quiet }),
    });
    render(<Root source={source()} backend={backend} />);
    await openDiagnostics();
    const table = await screen.findByRole('table', { name: 'Network tests' });
    expect(within(table).getByText('Answered none of UPnP, NAT-PMP and PCP')).toBeTruthy();
    expect(within(table).getByText('No IPv6 route: not tested')).toBeTruthy();
    expect(within(rowOf(table, 'Large download (path MTU)')).getByText('–')).toBeTruthy();
    expect(within(rowOf(table, 'Login page (captive portal)')).getByText('–')).toBeTruthy();
  });

  it('has no DNS or network tests card for a Quick scan', async () => {
    const backend = fakeBackend({
      scan_runs: () => [storedRun],
      diagnostics_run: ({ id }) => ({ ...demoView, runId: id, demo: false }),
    });
    render(<Root source={source()} backend={backend} />);
    await openDiagnostics();
    await screen.findByText(/^Run #12/);
    expect(screen.queryByRole('table', { name: 'DNS tests' })).toBeNull();
    expect(screen.queryByRole('table', { name: 'Network tests' })).toBeNull();
  });
});

describe('in Polish', () => {
  it('translates the tab and the findings', async () => {
    const backend = fakeBackend({ diagnostics_demo: () => demoView });
    render(<Root source={source(['pl-PL'])} backend={backend} />);
    await openDiagnostics('Diagnostyka');
    fireEvent.click(await screen.findByRole('button', { name: 'Pokaż demo' }));
    expect(await screen.findByText('Główne ustalenie')).toBeTruthy();
    expect(screen.getByText('Martwe przepływy: 5/10 · spójne: 10/10')).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Kreator' })).toBeTruthy();
  });
});
