import { create } from 'zustand';
import { useShellStore } from '../../state/shellStore';
import type { AnonymizeOptions, ImportedBundle, ReportSource } from './types';

/**
 * The report's settings and an imported bundle. The default anonymisation hides what identifies
 * the home network (local addresses, MACs, Wi-Fi names) and keeps the public address, which the
 * provider needs to find the line.
 */
export const DEFAULT_ANONYMIZE: AnonymizeOptions = {
  localAddresses: true,
  macAddresses: true,
  ssid: true,
  publicAddress: false,
};

export interface ReportsState {
  /** `null` picks the newest experiment, else the newest scan. */
  source: ReportSource | null;
  /** `null` follows the app's language. */
  language: string | null;
  anonymize: AnonymizeOptions;
  rawData: boolean;
  /** A bundle from someone else, shown read-only instead of a report of yours. */
  imported: ImportedBundle | null;
  setSource(source: ReportSource): void;
  setLanguage(language: string): void;
  setAnonymize(patch: Partial<AnonymizeOptions>): void;
  setRawData(rawData: boolean): void;
  setImported(imported: ImportedBundle | null): void;
}

export const useReportsStore = create<ReportsState>()((set) => ({
  source: null,
  language: null,
  anonymize: DEFAULT_ANONYMIZE,
  rawData: false,
  imported: null,
  setSource: (source) => set({ source, imported: null }),
  setLanguage: (language) => set({ language }),
  setAnonymize: (patch) => set((s) => ({ anonymize: { ...s.anonymize, ...patch } })),
  setRawData: (rawData) => set({ rawData }),
  setImported: (imported) => set({ imported }),
}));

/** Opens the Reports tab on a run, an experiment or the demo (from Diagnostics, Comparisons). */
export function openReport(source: ReportSource) {
  useReportsStore.getState().setSource(source);
  useShellStore.getState().navigate('reports');
}
