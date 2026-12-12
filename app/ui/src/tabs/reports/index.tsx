import { IconFileReport } from '@tabler/icons-react';
import { EmptyTab } from '../../components/EmptyTab';
import type { TabDefinition } from '../types';

export const reportsTab: TabDefinition = {
  id: 'reports',
  labelId: 'reports-tab',
  descriptionId: 'reports-description',
  icon: IconFileReport,
  Page: () => <EmptyTab tab={reportsTab} />,
};
