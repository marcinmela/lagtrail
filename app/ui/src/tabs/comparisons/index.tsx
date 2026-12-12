import { IconArrowsDiff } from '@tabler/icons-react';
import { EmptyTab } from '../../components/EmptyTab';
import type { TabDefinition } from '../types';

export const comparisonsTab: TabDefinition = {
  id: 'comparisons',
  labelId: 'comparisons-tab',
  descriptionId: 'comparisons-description',
  icon: IconArrowsDiff,
  Page: () => <EmptyTab tab={comparisonsTab} />,
};
