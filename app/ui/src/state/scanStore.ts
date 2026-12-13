import { create } from 'zustand';
import type { AppEvent, OutcomeKind, RunId, ScanStatus } from '../api';

/** Live state of scans, fed by events (Zustand: changes many times a second at most). */
export interface ScanState {
  /** The running scan, or null. */
  running: ScanStatus | null;
  /** The last scan that ended while the app was open. */
  finished: { runId: RunId; outcome: OutcomeKind; saved: boolean } | null;
  /** Applies a scan event. */
  apply(event: AppEvent): void;
  /** Replaces the state with what `scan_status` returned (at startup and after a reload). */
  resync(status: ScanStatus | null): void;
}

export const useScanStore = create<ScanState>()((set) => ({
  running: null,
  finished: null,
  apply: (event) => {
    switch (event.kind) {
      case 'scanProgress':
        set({ running: { runId: event.runId, progress: event.progress } });
        break;
      case 'scanFinished':
        set((state) => ({
          running: state.running?.runId === event.runId ? null : state.running,
          finished: { runId: event.runId, outcome: event.outcome, saved: event.saved },
        }));
        break;
      default:
        break;
    }
  },
  resync: (status) => set({ running: status }),
}));

/** Share of the run done, 0–1, from its phase (stages count equally). */
export function scanFraction(status: ScanStatus): number {
  const { phase, stage, stages } = status.progress;
  switch (phase) {
    case 'starting':
      return 0.02;
    case 'fingerprint':
      return 0.05;
    case 'stage':
      return 0.1 + (0.85 * (stage ?? 0)) / Math.max(stages, 1);
    case 'final_check':
      return 0.97;
  }
}
