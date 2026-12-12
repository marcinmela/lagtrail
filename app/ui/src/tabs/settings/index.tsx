import { IconSettings } from '@tabler/icons-react';
import type { TabDefinition } from '../types';
import { SettingsPage } from './SettingsPage';

export const settingsTab: TabDefinition = {
  id: 'settings',
  labelId: 'settings-tab',
  descriptionId: 'settings-description',
  icon: IconSettings,
  Page: SettingsPage,
};
