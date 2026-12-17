import { IconWifi } from '@tabler/icons-react';
import type { TabDefinition } from '../types';
import { WifiPage } from './WifiPage';

export const wifiTab: TabDefinition = {
  id: 'wifi',
  labelId: 'wifi-tab',
  descriptionId: 'wifi-description',
  icon: IconWifi,
  Page: WifiPage,
};
