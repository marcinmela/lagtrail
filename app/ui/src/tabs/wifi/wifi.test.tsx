// The Wi-Fi tab on a fake backend (S20, ADR 025). Synthetic values only (ADR 007): the network
// names `ExampleNet-5G` and `Neighbour-n`, access points `00:00:5e:00:53:xx`.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { fakeBackend, type FakeBackend } from '../../api';
import { maskPage } from '../../components/export/capture';
import { MASKS } from '../../components/export/mask';
import type { CatalogSource } from '../../i18n';
import { bundledCatalog } from '../../i18n/bundled';
import { Root } from '../../Root';
import { useShellStore } from '../../state/shellStore';
import { channelOption, channelSpan, interleave, signalOption } from './chartOptions';
import { summarize } from './format';
import type { Connection, Neighbour, WifiHistory, WifiScan, WifiStatus } from './types';

function source(systemLocales = ['en-US']): CatalogSource {
  return { kind: 'bundled', load: () => Promise.resolve(bundledCatalog(systemLocales)) };
}

const at = Date.UTC(2026, 11, 17, 9, 30);

const connection: Connection = {
  interface: 'en0',
  ssid: 'ExampleNet-5G',
  bssid: '00:00:5e:00:53:10',
  rssiDbm: -61,
  noiseDbm: -93,
  snrDb: 32,
  quality: 'good',
  channel: 36,
  band: '5 GHz',
  channelWidthMhz: 80,
  standard: 'wifi6',
  security: 'wpa3-transition',
  txRateMbps: 864.6,
};

const status: WifiStatus = {
  demo: false,
  state: 'associated',
  connection,
  onRoute: true,
  location: 'granted',
  notice: null,
  monitorId: 11,
  monitorEnabled: true,
};

const history: WifiHistory = {
  monitorId: 11,
  points: [
    { t: at - 60_000, rssiDbm: -60, noiseDbm: -92, txRateMbps: 1200.9, channel: 36, band: '5 GHz' },
    { t: at - 50_000, rssiDbm: -62, noiseDbm: -92, txRateMbps: 864.6, channel: 36, band: '5 GHz' },
    { t: at - 20_000, rssiDbm: -78, noiseDbm: -91, txRateMbps: 288.2, channel: 149, band: '5 GHz' },
  ],
  events: [
    {
      kind: 'roamed',
      t: at - 40_000,
      fromBssid: '00:00:5e:00:53:10',
      toBssid: '00:00:5e:00:53:11',
      fromChannel: 36,
      toChannel: 149,
      fromRssiDbm: -62,
      toRssiDbm: -70,
    },
    { kind: 'disconnected', t: at - 35_000, end: at - 20_000, durationMs: 15_000 },
  ],
};

function neighbour(overrides: Partial<Neighbour>): Neighbour {
  return {
    ssid: 'Neighbour-1',
    bssid: '00:00:5e:00:53:20',
    rssiDbm: -58,
    channel: 40,
    band: '5 GHz',
    channelWidthMhz: 80,
    current: false,
    ...overrides,
  };
}

const scan: WifiScan = {
  demo: false,
  scannedAt: at,
  networks: [
    neighbour({ ssid: 'ExampleNet-5G', bssid: '00:00:5e:00:53:10', channel: 36, current: true }),
    neighbour({}),
    neighbour({ ssid: null, bssid: null, channel: 6, band: '2.4 GHz', channelWidthMhz: 20 }),
  ],
  channels: [],
  current: { band: '5 GHz', channel: 36, networks: 2, load: 1.83 },
  suggestion: { band: '5 GHz', channel: 149, networks: 1, load: 0.74 },
};

function called(backend: FakeBackend, command: string) {
  return backend.calls.filter((c) => c.command === command);
}

function open(backend: FakeBackend, languages = ['en-US']) {
  useShellStore.setState({ activeTab: 'wifi' });
  render(<Root source={source(languages)} backend={backend} />);
}

describe('Wi-Fi', () => {
  it('shows the connection, the signal history, roaming and disconnects', async () => {
    const backend = fakeBackend({
      wifi_status: () => status,
      wifi_history: () => history,
    });
    open(backend);
    const facts = await screen.findByRole('table', { name: 'Connection' });
    const row = (name: string) => within(facts).getByText(name).closest('tr') as HTMLElement;
    expect(within(row('Network (SSID)')).getByText('ExampleNet-5G')).toBeTruthy();
    expect(within(row('Access point (BSSID)')).getByText('00:00:5e:00:53:10')).toBeTruthy();
    expect(within(row('Signal (RSSI)')).getByText('-61 dBm')).toBeTruthy();
    expect(within(row('Signal above the noise (SNR)')).getByText('32 dB')).toBeTruthy();
    expect(within(row('Channel')).getByText('36 · 5 GHz · 80 MHz')).toBeTruthy();
    expect(within(row('Standard')).getByText('Wi-Fi 6 (802.11ax)')).toBeTruthy();
    expect(within(row('Security')).getByText('WPA3 with WPA2 allowed')).toBeTruthy();
    expect(screen.getByText('Good signal')).toBeTruthy();

    expect(
      await screen.findByText('Roaming and disconnects (1 × roaming, 1 × disconnected)'),
    ).toBeTruthy();
    expect(
      screen.getByText(/Moved to another access point: channel 36 → 149, signal -62 → -70 dBm/),
    ).toBeTruthy();
    expect(screen.getByText(/Disconnected; connected again after 15 s/)).toBeTruthy();
    expect(
      screen.getByText(/Median -62 dBm, weakest -78 dBm; weak \(below −75 dBm\) 33 % of the time/),
    ).toBeTruthy();
    // The history covers the chosen range, from the monitor; nothing is scanned unasked.
    const asked = called(backend, 'wifi_history')[0]!.args as { from: number; to: number };
    expect(asked.to - asked.from).toBe(6 * 3_600_000);
    expect(called(backend, 'wifi_scan')).toHaveLength(0);
  });

  it('explains a hidden network name and asks for Location only on a click', async () => {
    const backend = fakeBackend({
      wifi_status: () => ({
        ...status,
        connection: { ...connection, ssid: null, bssid: null },
        location: 'not-determined',
        notice: 'permissions-location-not-determined-macos',
      }),
      wifi_history: () => history,
      permissions_request_location: () => null,
    });
    open(backend);
    expect(await screen.findByText('Show the Wi-Fi network name?')).toBeTruthy();
    expect(screen.getByText(/only the name and the access point are hidden/)).toBeTruthy();
    const facts = screen.getByRole('table', { name: 'Connection' });
    expect(within(facts).getAllByText('hidden')).toHaveLength(2);
    // The signal is still shown.
    expect(within(facts).getByText('-61 dBm')).toBeTruthy();
    expect(called(backend, 'permissions_request_location')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(called(backend, 'permissions_request_location')).toHaveLength(1));
  });

  it('offers to start the Wi-Fi monitor when there is none', async () => {
    const backend = fakeBackend({
      wifi_status: () => ({ ...status, monitorId: null, monitorEnabled: false }),
      wifi_start_monitor: () => 12,
    });
    open(backend);
    fireEvent.click(await screen.findByRole('button', { name: 'Start the Wi-Fi monitor' }));
    await waitFor(() => expect(called(backend, 'wifi_start_monitor')).toHaveLength(1));
    // Without a monitor there is no history to ask for.
    expect(called(backend, 'wifi_history')).toHaveLength(0);
  });

  it('scans only on a click and suggests a quieter channel', async () => {
    const backend = fakeBackend({
      wifi_status: () => status,
      wifi_history: () => history,
      wifi_scan: () => scan,
    });
    open(backend);
    fireEvent.click(await screen.findByRole('button', { name: 'Scan' }));
    expect(
      await screen.findByText(
        'Channel 36 is shared with 2 networks, together as busy as 1.8 strong neighbours. Channel 149 has 1, as busy as 0.7. The channel is set on the router.',
      ),
    ).toBeTruthy();
    const table = screen.getByRole('table', { name: 'Nearby networks' });
    expect(within(table).getByText('Neighbour-1')).toBeTruthy();
    expect(within(table).getByText(/connected/)).toBeTruthy();
    // The 2.4 GHz network is on its own band's view.
    expect(within(table).queryByText('(hidden network)')).toBeNull();
    fireEvent.click(screen.getByText('2.4 GHz'));
    expect(within(table).getByText('(hidden network)')).toBeTruthy();
    expect(called(backend, 'wifi_scan')).toHaveLength(1);
  });

  it('does not offer a scan or an empty chart while Wi-Fi is off', async () => {
    const backend = fakeBackend({
      wifi_status: () => ({ ...status, state: 'off', connection: null }),
      wifi_history: () => ({ monitorId: 11, points: [], events: [] }),
    });
    open(backend);
    expect(await screen.findByText('Wi-Fi is switched off.')).toBeTruthy();
    expect(await screen.findByText('No Wi-Fi measurements in this range yet.')).toBeTruthy();
    expect(screen.getByText('Scanning needs Wi-Fi switched on.')).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Scan' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole('img', { name: 'Signal over time' })).toBeNull();
  });

  it('says when Wi-Fi is not supported, in Polish too', async () => {
    const backend = fakeBackend({
      wifi_status: () => ({ ...status, state: 'not-supported', connection: null }),
    });
    open(backend, ['pl-PL']);
    expect(await screen.findByText('Wi-Fi nie jest jeszcze dostępne w tym systemie')).toBeTruthy();
  });

  it('hides Wi-Fi names in screenshots', () => {
    const root = document.createElement('div');
    root.innerHTML =
      '<p>Network <span data-mask="wifi-name">ExampleNet-5G</span> at 00:00:5e:00:53:10</p>';
    const restore = maskPage(root);
    expect(root.textContent).toBe(`Network ${MASKS.wifiName} at ${MASKS.mac}`);
    restore();
    expect(root.textContent).toBe('Network ExampleNet-5G at 00:00:5e:00:53:10');
  });
});

describe('Wi-Fi charts', () => {
  it('draws the signal with the fair and weak thresholds', () => {
    const option = signalOption(
      history.points,
      { from: at - 3_600_000, to: at },
      {
        rssi: 'Signal',
        noise: 'Noise',
        fair: 'fair',
        weak: 'weak',
        unit: 'dBm',
        formatTime: String,
      },
    ) as {
      series: { name: string; data: Float64Array; markLine?: { data: { yAxis: number }[] } }[];
    };
    expect(option.series.map((s) => s.name)).toEqual(['Signal', 'Noise']);
    expect(Array.from(option.series[0]!.data.slice(0, 2))).toEqual([at - 60_000, -60]);
    expect(option.series[0]!.markLine!.data.map((d) => d.yAxis)).toEqual([-67, -75]);
    // Points 30 s apart join; a longer gap breaks the line.
    expect(option.series[0]!.data.length).toBe(6);
    const gap = interleave(
      [history.points[0]!, { ...history.points[1]!, t: at + 3_600_000 }],
      (p) => p.rssiDbm,
    );
    expect(Array.from(gap)).toEqual([at - 60_000, -60, at - 59_999, NaN, at + 3_600_000, -62]);
  });

  it('spans each network over its channels and masks names on request', () => {
    expect(channelSpan('2.4 GHz', 6, 20)).toEqual([4, 8]);
    expect(channelSpan('5 GHz', 44, 80)).toEqual([34, 50]);
    expect(channelSpan('5 GHz', 157, 80)).toEqual([147, 163]);
    expect(channelSpan('5 GHz', 40, 40)).toEqual([34, 42]);
    const option = channelOption(scan.networks, '5 GHz', {
      hidden: '(hidden)',
      unit: 'dBm',
      channel: 'Channel',
      mask: () => '•••',
    }) as { series: { name: string; data: number[][] }[] };
    expect(option.series).toHaveLength(2);
    expect(option.series.every((s) => s.name === '•••')).toBe(true);
    expect(option.series[0]!.data[1]).toEqual([35, -58]);
    // The axis covers a 160 MHz network's whole block (channel 100: 100–128).
    const wide = channelOption([neighbour({ channel: 100, channelWidthMhz: 160 })], '5 GHz', {
      hidden: '(hidden)',
      unit: 'dBm',
      channel: 'Channel',
      mask: null,
    }) as { xAxis: { max: number } };
    expect(wide.xAxis.max).toBeGreaterThanOrEqual(130);
  });

  it('summarises a range', () => {
    expect(summarize([])).toBeNull();
    expect(summarize(history.points)).toEqual({ median: -62, min: -78, weakShare: 1 / 3 });
  });
});
