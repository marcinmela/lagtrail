import { IconStethoscope } from '@tabler/icons-react';
import type { TabDefinition } from '../types';
import { DiagnosticsPage } from './DiagnosticsPage';

export const diagnosticsTab: TabDefinition = {
  id: 'diagnostics',
  labelId: 'diagnostics-tab',
  descriptionId: 'diagnostics-description',
  icon: IconStethoscope,
  Page: DiagnosticsPage,
};
