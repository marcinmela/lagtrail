import { create } from 'zustand';
import { TABS } from '../tabs/registry';

/** The active tab, kept in the URL hash (`#/diagnostics`) so a reload stays on it. */
export interface ShellState {
  activeTab: string;
  navigate(tab: string): void;
}

function tabFromHash(): string {
  const id = window.location.hash.replace(/^#\/?/, '');
  return TABS.some((tab) => tab.id === id) ? id : TABS[0]!.id;
}

export const useShellStore = create<ShellState>()((set) => ({
  activeTab: tabFromHash(),
  navigate: (tab) => {
    if (!TABS.some((t) => t.id === tab)) return;
    window.history.replaceState(null, '', `#/${tab}`);
    set({ activeTab: tab });
  },
}));
