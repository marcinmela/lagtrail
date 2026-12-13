import { IconActivityHeartbeat } from '@tabler/icons-react';
import type { TabDefinition } from '../types';
import { MonitorsPage } from './MonitorsPage';

export const monitorsTab: TabDefinition = {
  id: 'monitors',
  labelId: 'monitors-tab',
  descriptionId: 'monitors-description',
  icon: IconActivityHeartbeat,
  Page: MonitorsPage,
};
