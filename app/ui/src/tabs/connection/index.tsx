import { IconNetwork } from '@tabler/icons-react';
import { EmptyTab } from '../../components/EmptyTab';
import type { TabDefinition } from '../types';

export const connectionTab: TabDefinition = {
  id: 'connection',
  labelId: 'connection-tab',
  descriptionId: 'connection-description',
  icon: IconNetwork,
  Page: () => <EmptyTab tab={connectionTab} />,
};
