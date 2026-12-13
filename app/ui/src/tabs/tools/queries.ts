import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useAppEvent, useBackend } from '../../api';
import { useToolsStore } from './store';
import type { ToolId, ToolRequest, ToolRun, ToolRunId } from './types';

/** Query keys of the tab (all under `tools`). */
export const toolKeys = {
  run: (id: ToolRunId) => ['tools', 'run', id] as const,
  runs: ['tools', 'runs'] as const,
  dnsServers: ['tools', 'dns-servers'] as const,
};

/** While a run measures, it is also read this often, in case an event was missed. */
const RUNNING_POLL_MS = 2000;

/** One run; refreshed by the `toolUpdated` event (see `useToolEvents`). */
export function useToolRun(id: ToolRunId | undefined) {
  const backend = useBackend();
  return useQuery({
    queryKey: toolKeys.run(id ?? -1),
    queryFn: () => backend.invoke<ToolRun | null>('tools_run', { id }),
    enabled: id !== undefined,
    refetchInterval: (query) => (query.state.data?.state === 'running' ? RUNNING_POLL_MS : false),
  });
}

/** Refreshes a run when the core says it changed. */
export function useToolEvents() {
  const client = useQueryClient();
  useAppEvent('toolUpdated', (event) => {
    const queryKey = toolKeys.run(event.runId);
    // A first read still in flight would absorb the refetch and return the older state, so
    // it is cancelled first.
    void client.cancelQueries({ queryKey }).then(() => client.invalidateQueries({ queryKey }));
  });
}

/**
 * After a reload the store is empty: show each tool's latest kept run, so a run still
 * measuring can be watched and stopped.
 */
export function useResyncRuns() {
  const backend = useBackend();
  useEffect(() => {
    if (Object.keys(useToolsStore.getState().runs).length > 0) return;
    let cancelled = false;
    backend
      .invoke<ToolRun[]>('tools_runs')
      .then((runs) => {
        if (cancelled || !Array.isArray(runs)) return;
        const { show } = useToolsStore.getState();
        for (const run of runs) show(run.request.tool, run.id);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [backend]);
}

export function useStartTool(tool: ToolId) {
  const backend = useBackend();
  const show = useToolsStore((s) => s.show);
  return useMutation({
    mutationFn: (request: ToolRequest) => backend.invoke<ToolRunId>('tools_start', { request }),
    onSuccess: (id) => show(tool, id),
  });
}

export function useStopTool() {
  const backend = useBackend();
  return useMutation({
    mutationFn: (id: ToolRunId) => backend.invoke<boolean>('tools_stop', { id }),
  });
}

export function useSaveMonitor() {
  const backend = useBackend();
  return useMutation({
    mutationFn: (request: ToolRequest) => backend.invoke<number>('tools_save_monitor', { request }),
  });
}

/** The system's DNS servers. */
export function useDnsServers() {
  const backend = useBackend();
  return useQuery({
    queryKey: toolKeys.dnsServers,
    queryFn: () => backend.invoke<string[]>('tools_dns_servers'),
    staleTime: 60_000,
  });
}
