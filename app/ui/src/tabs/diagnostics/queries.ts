import { useQuery } from '@tanstack/react-query';
import { useBackend, type RunId } from '../../api';
import type { DiagnosticsView } from './types';

export const diagnosticsKeys = {
  demo: ['diagnostics', 'demo'] as const,
  run: (id: RunId) => ['diagnostics', 'run', id] as const,
};

/** The demo view (S10 fixture). It never changes while the app runs. */
export function useDemoView(enabled: boolean) {
  const backend = useBackend();
  return useQuery({
    queryKey: diagnosticsKeys.demo,
    queryFn: () => backend.invoke<DiagnosticsView>('diagnostics_demo'),
    enabled,
    staleTime: Infinity,
  });
}

/** A stored run as the tab shows it. A finished run never changes. */
export function useRunView(id: RunId | null) {
  const backend = useBackend();
  return useQuery({
    queryKey: diagnosticsKeys.run(id ?? -1),
    queryFn: () => backend.invoke<DiagnosticsView | null>('diagnostics_run', { id }),
    enabled: id !== null,
    staleTime: Infinity,
  });
}
