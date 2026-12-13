import { IconArrowsDiff } from '@tabler/icons-react';
import type { TabDefinition } from '../types';
import { ComparisonsPage } from './ComparisonsPage';

export const comparisonsTab: TabDefinition = {
  id: 'comparisons',
  labelId: 'comparisons-tab',
  descriptionId: 'comparisons-description',
  icon: IconArrowsDiff,
  Page: ComparisonsPage,
};
