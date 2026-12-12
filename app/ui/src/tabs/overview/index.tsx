import { IconLayoutDashboard } from '@tabler/icons-react';
import { EmptyTab } from '../../components/EmptyTab';
import type { TabDefinition } from '../types';

export const overviewTab: TabDefinition = {
  id: 'overview',
  labelId: 'overview-tab',
  descriptionId: 'overview-description',
  icon: IconLayoutDashboard,
  Page: () => <EmptyTab tab={overviewTab} />,
};
