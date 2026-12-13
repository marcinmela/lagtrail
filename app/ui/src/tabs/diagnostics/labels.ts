// Texts of the tab's enums. Literal message ids in exhaustive switches, so `cargo xtask i18n
// check` sees each one (ADR 001) and TypeScript catches a new variant.
import type { useT } from '../../i18n';
import type {
  Attempt,
  FlowGroup,
  GroupVerdict,
  InterfaceKind,
  Level,
  Segment,
  StepState,
  WizardStepId,
} from './types';

type T = ReturnType<typeof useT>;

export function segmentLabel(t: T, segment: Segment): string {
  switch (segment) {
    case 'computer':
      return t('diagnostics-segment-computer');
    case 'local_link':
      return t('diagnostics-segment-local-link');
    case 'router_lan':
      return t('diagnostics-segment-router-lan');
    case 'router_wan_nat':
      return t('diagnostics-segment-router-wan-nat');
    case 'isp':
      return t('diagnostics-segment-isp');
    case 'internet':
      return t('diagnostics-segment-internet');
    case 'services':
      return t('diagnostics-segment-services');
  }
}

export function wizardStepLabel(t: T, id: WizardStepId): string {
  switch (id) {
    case 'quick_scan':
      return t('diagnostics-step-quick-scan');
    case 'path_segments':
      return t('diagnostics-step-path-segments');
    case 'flow_test':
      return t('diagnostics-step-flow-test');
    case 'loss_direction':
      return t('diagnostics-step-loss-direction');
    case 'experiments':
      return t('diagnostics-step-experiments');
    case 'isp_report':
      return t('diagnostics-step-isp-report');
  }
}

export function stepStateLabel(t: T, state: StepState): string {
  switch (state) {
    case 'done':
      return t('diagnostics-state-done');
    case 'partial':
      return t('diagnostics-state-partial');
    case 'skipped':
      return t('diagnostics-state-skipped');
    case 'failed':
      return t('diagnostics-state-failed');
    case 'not_needed':
      return t('diagnostics-state-not-needed');
    case 'current':
      return t('diagnostics-state-current');
    case 'pending':
      return t('diagnostics-state-pending');
  }
}

export function linkLabel(t: T, kind: InterfaceKind): string {
  switch (kind) {
    case 'ethernet':
      return t('diagnostics-link-cable');
    case 'wifi':
      return t('diagnostics-link-wifi');
    case 'cellular':
      return t('diagnostics-link-cellular');
    case 'tunnel':
      return t('diagnostics-link-tunnel');
    case 'ppp':
    case 'bridge':
    case 'loopback':
    case 'peer-to-peer':
    case 'other':
      return t('diagnostics-link-other');
  }
}

export function attemptLabel(t: T, attempt: Attempt): string {
  switch (attempt) {
    case 'answered':
      return t('diagnostics-attempt-answered');
    case 'late':
      return t('diagnostics-attempt-late');
    case 'lost':
      return t('diagnostics-attempt-lost');
    case 'rejected':
      return t('diagnostics-attempt-rejected');
    case 'not_measured':
      return t('diagnostics-attempt-not-measured');
  }
}

export function groupVerdictLabel(t: T, verdict: GroupVerdict): string {
  switch (verdict) {
    case 'no_loss':
      return t('diagnostics-flow-verdict-no-loss');
    case 'random_loss':
      return t('diagnostics-flow-verdict-random-loss');
    case 'flow_dependent':
      return t('diagnostics-flow-verdict-flow-dependent');
    case 'all_flows_dead':
      return t('diagnostics-flow-verdict-all-flows-dead');
    case 'inconclusive':
      return t('diagnostics-flow-verdict-inconclusive');
  }
}

/** "UDP/53 (DNS)", "TCP/443", "ICMP". */
export function protocolLabel(t: T, group: FlowGroup): string {
  // A string: Fluent would group the digits of a number ("49,152").
  const port = String(group.port ?? '');
  switch (group.protocol) {
    case 'dns':
      return t('diagnostics-protocol-dns', { port });
    case 'udp':
      return t('diagnostics-protocol-udp', { port });
    case 'tcp':
      return t('diagnostics-protocol-tcp', { port });
    case 'icmp':
      return t('diagnostics-protocol-icmp');
  }
}

/** Mantine colours of the evidence levels: the surer a problem, the redder. */
export function levelColor(level: Level | null): string {
  switch (level) {
    case 'certain':
    case 'strong':
      return 'red';
    case 'circumstantial':
      return 'orange';
    case 'cannot_determine':
      return 'yellow';
    case null:
      return 'gray';
  }
}

/** Colours of the heat map cells; the text of each cell is in its label, not only its colour. */
export function attemptColor(attempt: Attempt): string {
  switch (attempt) {
    case 'answered':
      return 'var(--mantine-color-green-6)';
    case 'late':
      return 'var(--mantine-color-yellow-5)';
    case 'lost':
      return 'var(--mantine-color-red-6)';
    case 'rejected':
      return 'var(--mantine-color-grape-6)';
    case 'not_measured':
      return 'var(--mantine-color-gray-4)';
  }
}
