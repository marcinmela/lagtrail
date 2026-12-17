import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useBackend } from '../../api';
import { useToolsStore } from './store';
import type {
  ServerChoice,
  ServerKind,
  SpeedSettings,
  SpeedSettingsView,
  SpeedTestSummary,
  SpeedView,
} from './speedTypes';
import type { ToolRunId } from './types';

/** Query keys of the speed test (settings live under `settings`, tests under `tools`). */
export const speedKeys = {
  settings: ['settings', 'speed'] as const,
  tests: ['tools', 'speed-tests'] as const,
  test: (id: number) => ['tools', 'speed-test', id] as const,
};

/** The kind of consent a server needs. */
export function serverKind(server: ServerChoice): ServerKind {
  return server.kind === 'mlab' || server.kind === 'cloudflare' ? server.kind : 'own';
}

/** Whether the current consent text for `kind` was accepted. */
export function consentGiven(view: SpeedSettingsView, kind: ServerKind): boolean {
  switch (kind) {
    case 'mlab':
      return view.mlabConsent;
    case 'cloudflare':
      return view.cloudflareConsent;
    case 'own':
      return view.ownConsent;
  }
}

export function useSpeedSettings() {
  const backend = useBackend();
  return useQuery({
    queryKey: speedKeys.settings,
    queryFn: () => backend.invoke<SpeedSettingsView>('settings_speed'),
  });
}

export function useSaveSpeedSettings() {
  const backend = useBackend();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (settings: SpeedSettings) =>
      backend.invoke<SpeedSettingsView>('settings_speed_save', { settings }),
    onSuccess: (view) => client.setQueryData(speedKeys.settings, view),
  });
}

export function useSpeedConsent() {
  const backend = useBackend();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ server, given }: { server: ServerKind; given: boolean }) =>
      backend.invoke<SpeedSettingsView>('settings_speed_consent', { server, given }),
    onSuccess: (view) => client.setQueryData(speedKeys.settings, view),
  });
}

/** Opens one of the servers' policy pages in the system's browser. */
export function useOpenLink() {
  const backend = useBackend();
  return useMutation({
    mutationFn: (link: 'mlab-privacy' | 'mlab-aup' | 'cloudflare-privacy') =>
      backend.invoke<null>('settings_open_link', { link }),
  });
}

/** Starts a speed test; the core refuses it without consent or on a metered connection. */
export function useStartSpeed() {
  const backend = useBackend();
  const show = useToolsStore((s) => s.show);
  const client = useQueryClient();
  return useMutation({
    mutationFn: (allowMetered: boolean) =>
      backend.invoke<ToolRunId>('tools_speed_start', { allowMetered }),
    onSuccess: (id) => {
      show('speed', id);
      void client.invalidateQueries({ queryKey: speedKeys.settings });
    },
  });
}

export function useSpeedTests(limit = 10) {
  const backend = useBackend();
  return useQuery({
    queryKey: speedKeys.tests,
    queryFn: () => backend.invoke<SpeedTestSummary[]>('tools_speed_tests', { limit }),
  });
}

export function useSpeedTest(id: number | null) {
  const backend = useBackend();
  return useQuery({
    queryKey: speedKeys.test(id ?? -1),
    queryFn: () => backend.invoke<SpeedView | null>('tools_speed_test', { id }),
    enabled: id !== null,
  });
}
