// Sidebar tabs in display order (DESIGN §11.1). Adding a tab = one line here,
// a folder tabs/<id>/, files locales/<lang>/<id>.ftl and app/src-tauri/src/commands/<id>.rs.
import { comparisonsTab } from './comparisons';
import { connectionTab } from './connection';
import { diagnosticsTab } from './diagnostics';
import { historyTab } from './history';
import { monitorsTab } from './monitors';
import { overviewTab } from './overview';
import { reportsTab } from './reports';
import { settingsTab } from './settings';
import { toolsTab } from './tools';
import type { TabDefinition } from './types';
import { wifiTab } from './wifi';

export const TABS: readonly TabDefinition[] = [
  overviewTab,
  diagnosticsTab,
  monitorsTab,
  toolsTab,
  connectionTab,
  wifiTab,
  historyTab,
  comparisonsTab,
  reportsTab,
  settingsTab,
];
