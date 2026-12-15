import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppEvent, useBackend } from '../../api';
import type { MonitorView, MonitorsStatus } from '../monitors/types';
import type { AnnotationInput, HourView, Timeline, TimelineEntry } from './types';

export const historyKeys = {
  all: ['history'] as const,
  timeline: (from: number, to: number) => ['history', 'timeline', from, to] as const,
  availability: (from: number, to: number, monitor: number | null) =>
    ['history', 'availability', from, to, monitor] as const,
  monitors: ['history', 'monitors'] as const,
  status: ['history', 'status'] as const,
};

/** How often the timeline and the calendar are read again. */
export const REFRESH_MS = 60_000;

export function useTimeline(from: number, to: number) {
  const backend = useBackend();
  const client = useQueryClient();
  useAppEvent('alertChanged', () => {
    void client.invalidateQueries({ queryKey: historyKeys.all });
  });
  useAppEvent('scanFinished', () => {
    void client.invalidateQueries({ queryKey: historyKeys.all });
  });
  return useQuery({
    queryKey: historyKeys.timeline(from, to),
    queryFn: () => backend.invoke<Timeline>('history_timeline', { from, to }),
    refetchInterval: REFRESH_MS,
    placeholderData: (previous) => previous,
  });
}

export function useAvailability(from: number, to: number, monitor: number | null) {
  const backend = useBackend();
  return useQuery({
    queryKey: historyKeys.availability(from, to, monitor),
    queryFn: () =>
      backend.invoke<HourView[]>('history_availability', {
        from,
        to,
        monitorIds: monitor === null ? null : [monitor],
      }),
    refetchInterval: REFRESH_MS,
    placeholderData: (previous) => previous,
  });
}

/** The monitors, for names and the calendar's choice (the Monitors tab's command). */
export function useMonitorList() {
  const backend = useBackend();
  return useQuery({
    queryKey: historyKeys.monitors,
    queryFn: () => backend.invoke<MonitorView[]>('monitors_list'),
    refetchInterval: REFRESH_MS,
  });
}

/** Whether the database is the synthetic week (its range ends at the newest sample). */
export function useMonitorsStatus() {
  const backend = useBackend();
  return useQuery({
    queryKey: historyKeys.status,
    queryFn: () => backend.invoke<MonitorsStatus>('monitors_status'),
    staleTime: 60_000,
  });
}

export function useSaveAnnotation() {
  const backend = useBackend();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, annotation }: { id: number | null; annotation: AnnotationInput }) =>
      id === null
        ? backend.invoke<TimelineEntry>('history_add_annotation', { annotation })
        : backend.invoke<TimelineEntry>('history_update_annotation', { id, annotation }),
    onSuccess: () => client.invalidateQueries({ queryKey: historyKeys.all }),
  });
}

export function useDeleteAnnotation() {
  const backend = useBackend();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => backend.invoke<boolean>('history_delete_annotation', { id }),
    onSuccess: () => client.invalidateQueries({ queryKey: historyKeys.all }),
  });
}
