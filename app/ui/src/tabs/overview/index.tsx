import { IconLayoutDashboard } from '@tabler/icons-react';
import type { TabDefinition } from '../types';
import { OverviewPage } from './OverviewPage';

export const overviewTab: TabDefinition = {
  id: 'overview',
  labelId: 'overview-tab',
  descriptionId: 'overview-description',
  icon: IconLayoutDashboard,
  Page: OverviewPage,
};
