// The Comparisons tab's view model, mirroring `commands::comparisons` (Rust). Only what the
// tab shows; `demo-view.json` (written by a Rust test) pins the contract.
import type { RunId } from '../../api';

export type ExperimentId = number;

export type Change =
  | 'baseline'
  | 'repeat'
  | 'to_cable'
  | 'to_wifi'
  | 'wifi_band'
  | 'software_off'
  | 'other_dns'
  | 'router_restart'
  | 'bypass_router'
  | 'other_router'
  | 'other_network';

export type Expect = 'same_network' | 'different_network';
export type NetworkRelation = 'same' | 'different' | 'unknown';
export type Verdict = 'fault' | 'ok' | 'not_usable';
export type ConclusionKind = 'ruled_out' | 'cause' | 'note' | 'advice';
export type InterfaceKind =
  | 'ethernet'
  | 'wifi'
  | 'cellular'
  | 'tunnel'
  | 'ppp'
  | 'bridge'
  | 'loopback'
  | 'peer-to-peer'
  | 'other';

export interface ExperimentItem {
  id: ExperimentId;
  name: string;
  created: number;
  runs: number;
}

export interface Part {
  part: number;
  whole: number;
}

export interface Measures {
  interface: string | null;
  interfaceKind: InterfaceKind | null;
  gateway: string | null;
  firstPublicHop: string | null;
  asn: number | null;
  asName: string | null;
  dnsFlows: Part | null;
  tcpFlows: Part | null;
  icmpFlows: Part | null;
  pingTargets: Part | null;
  systemDns: Part | null;
  deadFlows: Part | null;
}

export interface FindingRef {
  id: string;
  kind: string;
  level: string;
  titleId: string;
  levelId: string;
}

export interface Column {
  letter: string;
  runId: RunId | null;
  started: number;
  durationMs: number | null;
  change: Change;
  changeId: string;
  network: NetworkRelation;
  unexpectedNetwork: boolean;
  unexpectedInterface: boolean;
  afterRestart: boolean;
  verdict: Verdict;
  mainFinding: FindingRef | null;
  measures: Measures;
}

export interface Conclusion {
  id: string;
  kind: ConclusionKind;
  textId: string;
  runs: string[];
  others: string[];
  changeId: string | null;
}

export interface ChangeView {
  change: Change;
  titleId: string;
  expect: Expect | null;
  expectInterface: InterfaceKind | null;
  waitsForNetwork: boolean;
  wipesState: boolean;
  recommended: boolean;
}

export interface ComparisonsView {
  experiment: { id: ExperimentId | null; name: string; created: number };
  demo: boolean;
  home: { gateway: string | null; asn: number | null; asName: string | null } | null;
  columns: Column[];
  conclusions: Conclusion[];
  catalog: ChangeView[];
  restarted: boolean;
}

export interface CheckView {
  relation: NetworkRelation;
  expect: Expect | null;
  interface: string | null;
  interfaceKind: InterfaceKind | null;
  gateway: string | null;
  networkOk: boolean;
  interfaceOk: boolean;
}

export type Phase =
  | { phase: 'waiting'; watching: boolean; noNetwork: boolean }
  | { phase: 'settling' }
  | { phase: 'checked'; check: CheckView }
  | { phase: 'running'; runId: RunId };

export type StepView = {
  experimentId: ExperimentId;
  change: Change;
  changeId: string;
  started: number;
} & Phase;
