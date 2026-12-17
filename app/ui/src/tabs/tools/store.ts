import { create } from 'zustand';
import type { ToolId, ToolRequest, ToolRunId } from './types';

type RequestOf<K extends ToolId> = Extract<ToolRequest, { tool: K }>;
export type Forms = { [K in ToolId]: RequestOf<K> };

/** What each tool's form starts with. */
export const DEFAULT_FORMS: Forms = {
  ping: { tool: 'ping', target: '', count: 10, intervalMs: 1000, timeoutMs: 2000, payload: 24 },
  trace: {
    tool: 'trace',
    target: '',
    protocol: 'icmp',
    port: 33434,
    maxHops: 30,
    rounds: 3,
    timeoutMs: 1000,
  },
  dns: { tool: 'dns', server: '', protocol: 'udp', name: '', recordType: 'A', timeoutMs: 2000 },
  tcp: { tool: 'tcp', target: '', port: 443, count: 3, timeoutMs: 2000 },
  http: { tool: 'http', url: '', method: 'get', timeoutMs: 15000 },
  whoami: { tool: 'whoami' },
  speed: { tool: 'speed', allowMetered: false },
};

/**
 * The Tools tab's state that outlives the page (Zustand): each tool's form and the run it
 * shows, so leaving the tab and coming back keeps both.
 */
export interface ToolsState {
  tool: ToolId;
  forms: Forms;
  /** The run each tool shows (running or the last one). */
  runs: Partial<Record<ToolId, ToolRunId>>;
  select(tool: ToolId): void;
  edit<K extends ToolId>(tool: K, change: Partial<RequestOf<K>>): void;
  show(tool: ToolId, run: ToolRunId): void;
}

export const useToolsStore = create<ToolsState>()((set) => ({
  tool: 'ping',
  forms: DEFAULT_FORMS,
  runs: {},
  select: (tool) => set({ tool }),
  edit: (tool, change) =>
    set((state) => ({ forms: { ...state.forms, [tool]: { ...state.forms[tool], ...change } } })),
  show: (tool, run) => set((state) => ({ runs: { ...state.runs, [tool]: run } })),
}));
