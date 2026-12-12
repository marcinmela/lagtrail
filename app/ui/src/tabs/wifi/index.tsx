import { IconWifi } from '@tabler/icons-react';
import { EmptyTab } from '../../components/EmptyTab';
import type { TabDefinition } from '../types';

export const wifiTab: TabDefinition = {
  id: 'wifi',
  labelId: 'wifi-tab',
  descriptionId: 'wifi-description',
  icon: IconWifi,
  Page: () => <EmptyTab tab={wifiTab} />,
};
