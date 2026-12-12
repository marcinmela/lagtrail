import { IconTool } from '@tabler/icons-react';
import { EmptyTab } from '../../components/EmptyTab';
import type { TabDefinition } from '../types';

export const toolsTab: TabDefinition = {
  id: 'tools',
  labelId: 'tools-tab',
  descriptionId: 'tools-description',
  icon: IconTool,
  Page: () => <EmptyTab tab={toolsTab} />,
};
