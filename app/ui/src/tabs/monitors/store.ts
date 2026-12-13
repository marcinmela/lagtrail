import { create } from 'zustand';

/** The time ranges of the header. */
export const RANGES = {
  '1h': 3_600_000,
  '6h': 6 * 3_600_000,
  '24h': 24 * 3_600_000,
  '7d': 7 * 24 * 3_600_000,
} as const;

export type RangeId = keyof typeof RANGES;

/** What the editor shows: a monitor, a new one, or nothing. */
export type Editing = { mode: 'none' } | { mode: 'edit'; id: number } | { mode: 'new' };

export interface MonitorsState {
  selected: number | null;
  range: RangeId;
  editing: Editing;
  select(id: number | null): void;
  setRange(range: RangeId): void;
  edit(editing: Editing): void;
}

/** State of the Monitors tab that outlives switching tabs. */
export const useMonitorsStore = create<MonitorsState>()((set) => ({
  selected: null,
  range: '6h',
  editing: { mode: 'none' },
  select: (id) =>
    set({ selected: id, editing: id === null ? { mode: 'none' } : { mode: 'edit', id } }),
  setRange: (range) => set({ range }),
  edit: (editing) => set({ editing }),
}));
