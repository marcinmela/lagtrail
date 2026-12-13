// What the Diagnostics tab shows of one run: the twin of `commands::diagnostics::view` (Rust,
// ADR 017). `demo-view.json` is that type serialized from the S10 fixture; a Rust test keeps it
// current and the tests here render it, so the two stay in step.
import type { OutcomeKind, RunId } from '../../api';

/** `mynetdiag_diagnosis::Level`. */
export type Level = 'certain' | 'strong' | 'circumstantial' | 'cannot_determine';

/** `mynetdiag_diagnosis::Segment`. */
export type Segment =
  'computer' | 'local_link' | 'router_lan' | 'router_wan_nat' | 'isp' | 'internet' | 'services';

/** `mynetdiag_diagnosis::Kind`. */
export type FindingKind = 'problem' | 'location' | 'note' | 'warning' | 'healthy';

/** `view::Arg`: counts as numbers, everything else formatted. */
export type Arg = number | string;

/** `view::EvidenceView`. */
export interface Evidence {
  factId: string;
  value: Arg;
  step: number | null;
}

/** `view::NextView`. */
export interface NextStep {
  next: string;
  textId: string;
  experiment: boolean;
}

/** `view::FindingView`. Message ids come from Rust (`mynetdiag_diagnosis::messages`). */
export interface FindingView {
  id: string;
  kind: FindingKind;
  level: Level;
  titleId: string;
  detailId: string;
  levelId: string;
  suspects: Segment[];
  suspectIds: string[];
  cleared: Segment[];
  clearedIds: string[];
  next: NextStep[];
  evidence: Evidence[];
}

/** `view::SegmentRow`. */
export interface SegmentRow {
  segment: Segment;
  status: 'suspect' | 'cleared' | 'not_implicated';
  level: Level | null;
  levelId: string | null;
  findingTitleId: string | null;
}

/** `view::WizardStepId`. */
export type WizardStepId =
  'quick_scan' | 'path_segments' | 'flow_test' | 'loss_direction' | 'experiments' | 'isp_report';

/** `view::StepState`. */
export type StepState =
  'done' | 'partial' | 'skipped' | 'failed' | 'not_needed' | 'current' | 'pending';

/** `view::WizardStep`. */
export interface WizardStep {
  id: WizardStepId;
  state: StepState;
}

/** `mynetdiag_probe::flow::Attempt`. */
export type Attempt = 'answered' | 'late' | 'lost' | 'rejected' | 'not_measured';

/** `mynetdiag_probe::flow::FlowVerdict`. */
export type FlowVerdict = 'alive' | 'dead' | 'mixed' | 'insufficient';

/** `mynetdiag_probe::flow::GroupVerdict`. */
export type GroupVerdict =
  'no_loss' | 'random_loss' | 'flow_dependent' | 'all_flows_dead' | 'inconclusive';

/** `view::FlowStatsView`. */
export interface FlowStats {
  flows: number;
  alive: number;
  dead: number;
  mixed: number;
  insufficient: number;
  attempts: number;
  failed: number;
  /** Formatted (`2·10⁻¹⁵`). */
  pValue: string | null;
  verdict: GroupVerdict;
}

/** `view::FlowRow`. */
export interface FlowRow {
  sourcePort: number;
  target: string;
  attempts: Attempt[];
  verdict: FlowVerdict;
}

/** `view::FlowGroupView`. */
export interface FlowGroup {
  protocol: 'dns' | 'udp' | 'tcp' | 'icmp';
  port: number | null;
  targets: string[];
  repetitions: number;
  stats: FlowStats;
  flows: FlowRow[];
}

/** `view::FlowTestView`. */
export interface FlowTest {
  groups: FlowGroup[];
  overall: FlowStats;
  flowDependentGroups: number;
  cancelled: boolean;
  initial: number;
}

/** `mynetdiag_platform::local::interfaces::InterfaceKind`. */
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

/** `view::DiagnosticsView`. */
export interface DiagnosticsView {
  /** `null` in demo mode. */
  runId: RunId | null;
  demo: boolean;
  /** Unix milliseconds. */
  started: number;
  durationMs: number | null;
  outcome: OutcomeKind | null;
  interface: { name: string; kind: InterfaceKind } | null;
  probesSent: number | null;
  fingerprint: 'match' | 'changed' | 'not_checked';
  wizard: WizardStep[];
  segments: SegmentRow[];
  flowTest: FlowTest | null;
  main: FindingView | null;
  problems: FindingView[];
  locations: FindingView[];
  warnings: FindingView[];
  notes: FindingView[];
  nextSteps: NextStep[];
  /** Arguments of the finding texts. */
  args: Record<string, Arg>;
}
