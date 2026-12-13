import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useBackend, type RunId } from '../../api';
import { useShellStore } from '../../state/shellStore';
import { useComparisonsStore } from './store';
import type { Change, ComparisonsView, ExperimentId, ExperimentItem, StepView } from './types';

export const comparisonsKeys = {
  all: ['comparisons'] as const,
  list: ['comparisons', 'list'] as const,
  demo: ['comparisons', 'demo'] as const,
  view: (id: ExperimentId) => ['comparisons', 'view', id] as const,
  step: ['comparisons', 'step'] as const,
};

export function useExperiments() {
  const backend = useBackend();
  return useQuery({
    queryKey: comparisonsKeys.list,
    queryFn: () => backend.invoke<ExperimentItem[]>('comparisons_list'),
  });
}

/** The demo view (the original session's experiment). It never changes. */
export function useDemo(enabled: boolean) {
  const backend = useBackend();
  return useQuery({
    queryKey: comparisonsKeys.demo,
    queryFn: () => backend.invoke<ComparisonsView>('comparisons_demo'),
    enabled,
    staleTime: Infinity,
  });
}

export function useExperimentView(id: ExperimentId | null) {
  const backend = useBackend();
  return useQuery({
    queryKey: comparisonsKeys.view(id ?? -1),
    queryFn: () => backend.invoke<ComparisonsView | null>('comparisons_view', { id }),
    enabled: id !== null,
  });
}

/** The experiment step in progress (one at a time, like scans). */
export function useStep() {
  const backend = useBackend();
  return useQuery({
    queryKey: comparisonsKeys.step,
    queryFn: () => backend.invoke<StepView | null>('comparisons_step'),
  });
}

/** Invalidates everything the tab reads (after a change it made, or an event). */
export function useRefresh() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ queryKey: comparisonsKeys.all });
}

/** A command of the tab that changes something; refreshes the tab afterwards. */
export function useCommand<A extends Record<string, unknown>, R = unknown>(command: string) {
  const backend = useBackend();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (args: A) => backend.invoke<R>(command, args),
    onSettled: () => refresh(),
  });
}

/**
 * Starts an experiment from a stored run (the Diagnostics tab's "Start"): the run becomes the
 * first column, `change` the step shown, and the Comparisons tab opens. A run that already
 * belongs to an experiment opens that one. `runId === null` is the Diagnostics demo: it opens
 * this tab's demo.
 */
export function useStartFromRun() {
  const backend = useBackend();
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (args: { runId: RunId | null; change: Change; name: string }) => {
      if (args.runId === null) return null;
      const id = await backend.invoke<ExperimentId>('comparisons_create', {
        name: args.name,
        runId: args.runId,
      });
      await backend.invoke<StepView>('comparisons_begin', { id, change: args.change });
      return id;
    },
    onSuccess: (id) => {
      const store = useComparisonsStore.getState();
      if (id === null) store.showDemo();
      else store.select(id);
      useShellStore.getState().navigate('comparisons');
    },
    onSettled: () => refresh(),
  });
}
