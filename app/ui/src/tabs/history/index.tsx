import { IconHistory } from '@tabler/icons-react';
import type { TabDefinition } from '../types';
import { HistoryPage } from './HistoryPage';

export const historyTab: TabDefinition = {
  id: 'history',
  labelId: 'history-tab',
  descriptionId: 'history-description',
  icon: IconHistory,
  Page: HistoryPage,
};
