import { IconTool } from '@tabler/icons-react';
import type { TabDefinition } from '../types';
import { ToolsPage } from './ToolsPage';

export const toolsTab: TabDefinition = {
  id: 'tools',
  labelId: 'tools-tab',
  descriptionId: 'tools-description',
  icon: IconTool,
  Page: ToolsPage,
};
