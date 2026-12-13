import { IconNetwork } from '@tabler/icons-react';
import type { TabDefinition } from '../types';
import { ConnectionPage } from './ConnectionPage';

export const connectionTab: TabDefinition = {
  id: 'connection',
  labelId: 'connection-tab',
  descriptionId: 'connection-description',
  icon: IconNetwork,
  Page: ConnectionPage,
};
