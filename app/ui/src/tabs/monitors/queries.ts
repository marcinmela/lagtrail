import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppEvent, useBackend } from '../../api';
import { decodeSeries, type Resolution, type Series } from './series';
import type {
  AlertRuleInput,
  AlertRuleView,
  GapView,
  MonitorInput,
  MonitorView,
  MonitorsStatus,
  Template,
  TemplateId,
  TemplatePlanItem,
  TemplateResult,
} from './types';

/** Query keys of the tab. */
export const monitorKeys = {
  all: ['monitors'] as const,
  list: ['monitors', 'list'] as const,
  status: ['monitors', 'status'] as const,
  templates: ['monitors', 'templates'] as const,
  templatePlan: (id: TemplateId, param: string | null) =>
    ['monitors', 'template-plan', id, param] as const,
  series: (id: number, from: number, to: number, resolution: Resolution) =>
    ['monitors', 'series', id, from, to, resolution] as const,
  gaps: (from: number, to: number) => ['monitors', 'gaps', from, to] as const,
  alerts: ['monitors', 'alerts'] as const,
};

/** How often the list, the state and the sparklines are read again. */
export const REFRESH_MS = 15_000;

export function useMonitors() {
  const backend = useBackend();
  return useQuery({
    queryKey: monitorKeys.list,
    queryFn: () => backend.invoke<MonitorView[]>('monitors_list'),
    refetchInterval: REFRESH_MS,
  });
}

export function useMonitorsStatus() {
  const backend = useBackend();
  return useQuery({
    queryKey: monitorKeys.status,
    queryFn: () => backend.invoke<MonitorsStatus>('monitors_status'),
    refetchInterval: REFRESH_MS,
  });
}

export function useTemplates() {
  const backend = useBackend();
  return useQuery({
    queryKey: monitorKeys.templates,
    queryFn: () => backend.invoke<Template[]>('monitors_templates'),
    staleTime: Infinity,
  });
}

/** What a template would add and which of its monitors you have already. Not read until the
 *  template's parameter looks complete (`ready`). */
export function useTemplatePlan(id: TemplateId, param: string | null, ready: boolean) {
  const backend = useBackend();
  return useQuery({
    queryKey: monitorKeys.templatePlan(id, param),
    queryFn: () => backend.invoke<TemplatePlanItem[]>('monitors_template_plan', { id, param }),
    enabled: ready,
    retry: false,
  });
}

export interface SeriesRequest {
  id: number;
  from: number;
  to: number;
  resolution: Resolution;
}

/** A decoded series with the window it was read for. */
export interface SeriesData {
  /** The monitor it belongs to: a placeholder may still be another monitor's. */
  id: number;
  series: Series;
  from: number;
  to: number;
}

/**
 * Binary series (ADR 019), one query per request. While a new window loads, the previous data
 * stays, with its own window, so a chart never splices data into the wrong place.
 */
export function useSeries(requests: readonly SeriesRequest[], refetchInterval?: number) {
  const backend = useBackend();
  return useQueries({
    queries: requests.map((r) => ({
      queryKey: monitorKeys.series(r.id, r.from, r.to, r.resolution),
      queryFn: async (): Promise<SeriesData> => ({
        series: decodeSeries(
          await backend.invoke<ArrayBuffer>('monitors_series', {
            id: r.id,
            from: r.from,
            to: r.to,
            resolution: r.resolution,
          }),
        ),
        id: r.id,
        from: r.from,
        to: r.to,
      }),
      staleTime: 60_000,
      gcTime: 120_000,
      refetchInterval,
      placeholderData: (previous: SeriesData | undefined) => previous,
    })),
    // Stable while nothing changed, so charts redraw only when data arrives.
    combine: (results) => ({
      data: results.map((r) => r.data),
      fetching: results.some((r) => r.isFetching),
    }),
  });
}

export function useGaps(from: number, to: number) {
  const backend = useBackend();
  return useQuery({
    queryKey: monitorKeys.gaps(from, to),
    queryFn: () => backend.invoke<GapView[]>('monitors_gaps', { from, to }),
    staleTime: 60_000,
    placeholderData: (previous) => previous,
  });
}

function useInvalidate() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: monitorKeys.all });
}

export function useSaveMonitor() {
  const backend = useBackend();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, monitor }: { id: number | null; monitor: MonitorInput }) =>
      id === null
        ? backend.invoke<MonitorView>('monitors_create', { monitor })
        : backend.invoke<MonitorView>('monitors_update', { id, monitor }),
    onSuccess: invalidate,
  });
}

export function useSetEnabled() {
  const backend = useBackend();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, enabled }: { id: number; enabled: boolean }) =>
      backend.invoke<MonitorView>('monitors_set_enabled', { id, enabled }),
    onSuccess: invalidate,
  });
}

export function useDeleteMonitor() {
  const backend = useBackend();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: number) => backend.invoke<boolean>('monitors_delete', { id }),
    onSuccess: invalidate,
  });
}

export function useRunNow() {
  const backend = useBackend();
  return useMutation({
    mutationFn: (id: number) => backend.invoke<null>('monitors_run_now', { id }),
  });
}

export function usePause() {
  const backend = useBackend();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (paused: boolean) => backend.invoke<null>('monitors_pause', { paused }),
    onSuccess: invalidate,
  });
}

export function useApplyTemplate() {
  const backend = useBackend();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({
      id,
      param,
      update,
    }: {
      id: TemplateId;
      param: string | null;
      update: number[];
    }) => backend.invoke<TemplateResult>('monitors_apply_template', { id, param, update }),
    onSuccess: invalidate,
  });
}

/** Every alert rule with its state (S17). Read again when an alert changes. */
export function useAlertRules() {
  const backend = useBackend();
  const client = useQueryClient();
  useAppEvent('alertChanged', () => {
    void client.invalidateQueries({ queryKey: monitorKeys.alerts });
  });
  return useQuery({
    queryKey: monitorKeys.alerts,
    queryFn: () => backend.invoke<AlertRuleView[]>('monitors_alert_rules'),
    refetchInterval: REFRESH_MS,
  });
}

export function useSaveAlertRule() {
  const backend = useBackend();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (rule: AlertRuleInput) =>
      backend.invoke<AlertRuleView>('monitors_save_alert_rule', { rule }),
    onSuccess: () => client.invalidateQueries({ queryKey: monitorKeys.alerts }),
  });
}

export function useDeleteAlertRule() {
  const backend = useBackend();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => backend.invoke<boolean>('monitors_delete_alert_rule', { id }),
    onSuccess: () => client.invalidateQueries({ queryKey: monitorKeys.alerts }),
  });
}
