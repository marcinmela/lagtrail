// The monitor editor's form and its conversion to S15's `MonitorConfig` (ADR 019): only the
// selected kind's fields are sent (the configuration refuses unknown fields), numbers that were
// left empty are left out (the core's defaults apply), and `enabled` is always sent.
import type { DnsProtocol, MonitorConfig, MonitorInput, MonitorKind, MonitorView } from './types';

/** DNS protocols with a certificate to check (S21). */
export const ENCRYPTED_DNS: DnsProtocol[] = ['dot', 'doh', 'doq'];

export type IntervalUnit = 's' | 'min' | 'h';

export interface EditorForm {
  kind: MonitorKind;
  name: string;
  interval: number | '';
  unit: IntervalUnit;
  enabled: boolean;
  /** ICMP, TCP, MTR, flow test: `gateway`, an address or a host name. */
  target: string;
  /** TCP; flow test (empty: ICMP echo). */
  port: number | '';
  /** ICMP requests per cycle. */
  count: number | '';
  timeoutMs: number | '';
  /** DNS: `system`, `gateway` or an address; NTP: an address or host name. */
  server: string;
  /** DNS name asked. */
  dnsName: string;
  recordType: string;
  randomSubdomain: boolean;
  /** DNS: the protocol, and for the encrypted ones the certificate's name and DoH's path. */
  dnsProtocol: DnsProtocol;
  tlsName: string;
  dohPath: string;
  url: string;
  expectStatus: number | '';
  maxHops: number | '';
  flows: number | '';
  repetitions: number | '';
  /** Speed and bufferbloat: seconds of load each way. */
  durationS: number | '';
}

/** DESIGN §10.1 default intervals (ms), as the core has them. */
export const DEFAULT_INTERVAL_MS: Record<MonitorKind, number> = {
  icmp: 5_000,
  tcp: 10_000,
  dns: 10_000,
  http: 60_000,
  mtr: 30_000,
  flowTest: 15 * 60_000,
  publicIp: 3_600_000,
  ntp: 3_600_000,
  wifi: 10_000,
  bufferbloat: 6 * 3_600_000,
  speed: 24 * 3_600_000,
};

const UNIT_MS: Record<IntervalUnit, number> = { s: 1_000, min: 60_000, h: 3_600_000 };

/** `ms` in the largest unit that divides it. */
export function splitInterval(ms: number): { interval: number; unit: IntervalUnit } {
  if (ms % UNIT_MS.h === 0) return { interval: ms / UNIT_MS.h, unit: 'h' };
  if (ms % UNIT_MS.min === 0) return { interval: ms / UNIT_MS.min, unit: 'min' };
  return { interval: ms / UNIT_MS.s, unit: 's' };
}

const blank: Omit<EditorForm, 'kind' | 'interval' | 'unit'> = {
  name: '',
  enabled: true,
  target: '',
  port: '',
  count: '',
  timeoutMs: '',
  server: '',
  dnsName: '',
  recordType: 'A',
  randomSubdomain: false,
  dnsProtocol: 'udp',
  tlsName: '',
  dohPath: '',
  url: '',
  expectStatus: '',
  maxHops: '',
  flows: '',
  repetitions: '',
  durationS: '',
};

/** A new monitor of `kind`, with sensible targets filled in. */
export function newForm(kind: MonitorKind): EditorForm {
  const form: EditorForm = { ...blank, kind, ...splitInterval(DEFAULT_INTERVAL_MS[kind]) };
  switch (kind) {
    case 'icmp':
      return { ...form, target: 'gateway' };
    case 'tcp':
      return { ...form, target: 'example.com', port: 443 };
    case 'dns':
      return { ...form, server: 'system', dnsName: 'example.com' };
    case 'http':
      return { ...form, url: 'https://example.com/' };
    case 'mtr':
    case 'flowTest':
      return { ...form, target: '1.1.1.1' };
    case 'ntp':
      return { ...form, server: 'time.cloudflare.com' };
    case 'publicIp':
    case 'wifi':
      return form;
    // DESIGN §10.1: they use data and need the speed test's consent, so they start off.
    case 'speed':
    case 'bufferbloat':
      return { ...form, enabled: false };
  }
}

const num = (v: number | undefined): number | '' => (v === undefined ? '' : v);

export function formFromMonitor(m: MonitorView): EditorForm {
  const form: EditorForm = {
    ...blank,
    kind: m.kind,
    name: m.name,
    enabled: m.enabled,
    ...splitInterval(m.intervalMs),
  };
  const c = m.config;
  switch (c.kind) {
    case 'icmp':
      return { ...form, target: c.target, count: num(c.count), timeoutMs: num(c.timeoutMs) };
    case 'tcp':
      return { ...form, target: c.target, port: c.port, timeoutMs: num(c.timeoutMs) };
    case 'dns':
      return {
        ...form,
        server: c.server,
        dnsName: c.name,
        recordType: c.recordType ?? 'A',
        randomSubdomain: c.randomSubdomain ?? false,
        timeoutMs: num(c.timeoutMs),
        dnsProtocol: c.protocol ?? 'udp',
        tlsName: c.tlsName ?? '',
        dohPath: c.dohPath ?? '',
      };
    case 'http':
      return {
        ...form,
        url: c.url,
        expectStatus: num(c.expectStatus),
        timeoutMs: num(c.timeoutMs),
      };
    case 'mtr':
      return { ...form, target: c.target, maxHops: num(c.maxHops) };
    case 'flowTest':
      return {
        ...form,
        target: c.target,
        flows: num(c.flows),
        repetitions: num(c.repetitions),
        port: num(c.port),
      };
    case 'ntp':
      return { ...form, server: c.server };
    case 'publicIp':
    case 'wifi':
      return form;
    case 'speed':
    case 'bufferbloat':
      return { ...form, durationS: num(c.durationS) };
  }
}

/** Keeps `key: value` only when a number was entered. */
function opt<K extends string>(key: K, value: number | ''): Partial<Record<K, number>> {
  return value === '' ? {} : ({ [key]: value } as Record<K, number>);
}

export function configFromForm(f: EditorForm): MonitorConfig {
  const target = f.target.trim();
  const server = f.server.trim();
  switch (f.kind) {
    case 'icmp':
      return { kind: 'icmp', target, ...opt('count', f.count), ...opt('timeoutMs', f.timeoutMs) };
    case 'tcp':
      return {
        kind: 'tcp',
        target,
        port: f.port === '' ? 0 : f.port,
        ...opt('timeoutMs', f.timeoutMs),
      };
    case 'dns':
      return {
        kind: 'dns',
        server,
        name: f.dnsName.trim(),
        recordType: f.recordType,
        randomSubdomain: f.randomSubdomain,
        ...opt('timeoutMs', f.timeoutMs),
        // UDP is the default and is left out, as the core writes it.
        ...(f.dnsProtocol === 'udp' ? {} : { protocol: f.dnsProtocol }),
        ...(ENCRYPTED_DNS.includes(f.dnsProtocol) && f.tlsName.trim()
          ? { tlsName: f.tlsName.trim() }
          : {}),
        ...(f.dnsProtocol === 'doh' && f.dohPath.trim() ? { dohPath: f.dohPath.trim() } : {}),
      };
    case 'http':
      return {
        kind: 'http',
        url: f.url.trim(),
        ...opt('expectStatus', f.expectStatus),
        ...opt('timeoutMs', f.timeoutMs),
      };
    case 'mtr':
      return { kind: 'mtr', target, ...opt('maxHops', f.maxHops) };
    case 'flowTest':
      return {
        kind: 'flowTest',
        target,
        ...opt('flows', f.flows),
        ...opt('repetitions', f.repetitions),
        ...opt('port', f.port),
      };
    case 'publicIp':
      return { kind: 'publicIp' };
    case 'ntp':
      return { kind: 'ntp', server };
    case 'wifi':
      return { kind: 'wifi' };
    case 'speed':
    case 'bufferbloat':
      return { kind: f.kind, ...opt('durationS', f.durationS) };
  }
}

export function inputFromForm(f: EditorForm): MonitorInput {
  const interval = f.interval === '' ? 0 : f.interval;
  return {
    name: f.name.trim(),
    intervalMs: Math.round(interval * UNIT_MS[f.unit]),
    config: configFromForm(f),
    enabled: f.enabled,
  };
}

/** The form fields a `monitor-invalid` detail (`ConfigError`, kebab-case) points at. */
export type FieldKey =
  | 'target'
  | 'server'
  | 'port'
  | 'count'
  | 'timeoutMs'
  | 'dnsName'
  | 'url'
  | 'maxHops'
  | 'flows'
  | 'durationS'
  | 'interval';

export function fieldOfError(kind: MonitorKind, detail: string | undefined): FieldKey | null {
  switch (detail) {
    case 'target':
      return kind === 'dns' || kind === 'ntp' ? 'server' : 'target';
    case 'port':
      return 'port';
    case 'count':
      return 'count';
    case 'timeout':
      return 'timeoutMs';
    case 'name':
      return 'dnsName';
    case 'url':
      return 'url';
    case 'hops':
      return 'maxHops';
    case 'flows':
      return 'flows';
    case 'duration':
      return 'durationS';
    case 'interval':
      return 'interval';
    default:
      return null;
  }
}
