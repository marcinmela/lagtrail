import { IconFileReport } from '@tabler/icons-react';
import type { TabDefinition } from '../types';
import { ReportsPage } from './ReportsPage';

export const reportsTab: TabDefinition = {
  id: 'reports',
  labelId: 'reports-tab',
  descriptionId: 'reports-description',
  icon: IconFileReport,
  Page: ReportsPage,
};
