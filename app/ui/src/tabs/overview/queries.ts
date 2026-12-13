import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppEvent, useBackend } from '../../api';
import type { OverviewSummary } from './types';

export const overviewKeys = {
  summary: ['overview', 'summary'] as const,
};

/**
 * The Overview's data. Read when the tab opens and again when a scan finishes; nothing polls
 * (ADR 015), the page has a refresh button.
 */
export function useOverviewSummary() {
  const backend = useBackend();
  const client = useQueryClient();
  useAppEvent('scanFinished', () => {
    void client.invalidateQueries({ queryKey: overviewKeys.summary });
  });
  return useQuery({
    queryKey: overviewKeys.summary,
    queryFn: () => backend.invoke<OverviewSummary>('overview_summary'),
  });
}
