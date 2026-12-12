import { IconActivityHeartbeat } from '@tabler/icons-react';
import { EmptyTab } from '../../components/EmptyTab';
import type { TabDefinition } from '../types';

export const monitorsTab: TabDefinition = {
  id: 'monitors',
  labelId: 'monitors-tab',
  descriptionId: 'monitors-description',
  icon: IconActivityHeartbeat,
  Page: () => <EmptyTab tab={monitorsTab} />,
};
