import { create } from 'zustand';
import type { RunId } from '../../api';

/** Which run the tab shows. Tab-local (ADR 015): no other tab reads it. */
export interface DiagnosticsState {
  /** Demo mode: the S10 fixture instead of a stored run. Nothing of it is saved. */
  demo: boolean;
  /** The run picked in the list; `null` follows the newest finished run. */
  runId: RunId | null;
  showDemo(): void;
  closeDemo(): void;
  select(runId: RunId | null): void;
  /** Show the newest finished run again, without leaving the demo. */
  followLatest(): void;
}

export const useDiagnosticsStore = create<DiagnosticsState>()((set) => ({
  demo: false,
  runId: null,
  showDemo: () => set({ demo: true }),
  closeDemo: () => set({ demo: false }),
  select: (runId) => set({ runId, demo: false }),
  followLatest: () => set({ runId: null }),
}));
