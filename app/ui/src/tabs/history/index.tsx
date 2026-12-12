import { IconHistory } from '@tabler/icons-react';
import { EmptyTab } from '../../components/EmptyTab';
import type { TabDefinition } from '../types';

export const historyTab: TabDefinition = {
  id: 'history',
  labelId: 'history-tab',
  descriptionId: 'history-description',
  icon: IconHistory,
  Page: () => <EmptyTab tab={historyTab} />,
};
