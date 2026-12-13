import { create } from 'zustand';
import type { ExperimentId } from './types';

/** Which experiment the tab shows. Other tabs open one through `openExperiment` / `openDemo`. */
export interface ComparisonsState {
  /** Demo mode: the original session's five runs. Nothing of it is saved. */
  demo: boolean;
  /** The experiment picked; `null` follows the newest. */
  experimentId: ExperimentId | null;
  select(id: ExperimentId | null): void;
  showDemo(): void;
  closeDemo(): void;
}

export const useComparisonsStore = create<ComparisonsState>()((set) => ({
  demo: false,
  experimentId: null,
  select: (experimentId) => set({ experimentId, demo: false }),
  showDemo: () => set({ demo: true }),
  closeDemo: () => set({ demo: false }),
}));
