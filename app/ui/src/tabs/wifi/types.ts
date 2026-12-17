// What the Wi-Fi commands (app/src-tauri/src/commands/wifi.rs; S20, ADR 025) send. Field names
// are the Rust ones in camelCase.
import type { PermissionState } from '../../api';

export type Band = '2.4 GHz' | '5 GHz' | '6 GHz';
export type Standard = 'legacy' | 'wifi4' | 'wifi5' | 'wifi6' | 'wifi7';
export type Security =
  'open' | 'owe' | 'wep' | 'wpa' | 'wpa-wpa2' | 'wpa2' | 'wpa3' | 'wpa3-transition' | 'enterprise';
export type Quality = 'good' | 'fair' | 'weak';
export type WifiState =
  'associated' | 'not-associated' | 'off' | 'no-wifi' | 'read-failed' | 'not-supported';

export interface Connection {
  interface: string | null;
  /** `null`: hidden by the OS (Location) or a hidden network. */
  ssid: string | null;
  bssid: string | null;
  rssiDbm: number | null;
  noiseDbm: number | null;
  snrDb: number | null;
  quality: Quality | null;
  channel: number | null;
  band: Band | null;
  channelWidthMhz: number | null;
  standard: Standard | null;
  security: Security | null;
  txRateMbps: number | null;
}

/** `wifi_status`. */
export interface WifiStatus {
  /** Synthetic data of a seeded database. */
  demo: boolean;
  state: WifiState;
  connection: Connection | null;
  /** The default route goes over this Wi-Fi. */
  onRoute: boolean;
  location: PermissionState;
  /** A `permissions.ftl` message id explaining what is hidden. */
  notice: string | null;
  monitorId: number | null;
  monitorEnabled: boolean;
}

export interface SignalPoint {
  t: number;
  rssiDbm: number;
  noiseDbm: number | null;
  txRateMbps: number | null;
  channel: number | null;
  band: Band | null;
}

export type WifiEvent =
  | {
      kind: 'roamed';
      t: number;
      fromBssid: string;
      toBssid: string;
      fromChannel: number | null;
      toChannel: number | null;
      fromRssiDbm: number | null;
      toRssiDbm: number | null;
    }
  | { kind: 'disconnected'; t: number; end: number | null; durationMs: number | null }
  | { kind: 'channelChanged'; t: number; fromChannel: number; toChannel: number };

/** `wifi_history`. */
export interface WifiHistory {
  monitorId: number | null;
  points: SignalPoint[];
  events: WifiEvent[];
}

export interface Neighbour {
  ssid: string | null;
  bssid: string | null;
  rssiDbm: number | null;
  channel: number | null;
  band: Band | null;
  channelWidthMhz: number | null;
  /** The access point the computer is connected to. */
  current: boolean;
}

export interface ChannelLoad {
  band: Band;
  channel: number;
  networks: number;
  load: number;
}

/** `wifi_scan`. */
export interface WifiScan {
  demo: boolean;
  scannedAt: number;
  networks: Neighbour[];
  channels: ChannelLoad[];
  current: ChannelLoad | null;
  suggestion: ChannelLoad | null;
}

/** The ranges of the signal chart. */
export type RangeId = '1h' | '6h' | '24h' | '7d';

export const RANGE_MS: Record<RangeId, number> = {
  '1h': 3_600_000,
  '6h': 6 * 3_600_000,
  '24h': 24 * 3_600_000,
  '7d': 7 * 24 * 3_600_000,
};
