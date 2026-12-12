import { IconStethoscope } from '@tabler/icons-react';
import { EmptyTab } from '../../components/EmptyTab';
import type { TabDefinition } from '../types';

export const diagnosticsTab: TabDefinition = {
  id: 'diagnostics',
  labelId: 'diagnostics-tab',
  descriptionId: 'diagnostics-description',
  icon: IconStethoscope,
  Page: () => <EmptyTab tab={diagnosticsTab} />,
};
