// The Updates section's commands (S25, ADR 028): `app/src-tauri/src/commands/updates.rs`.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useBackend } from '../../api';

export type Channel = 'stable' | 'beta';
/** How this copy can be updated: by itself, by the package manager (.deb, .rpm), or not at all. */
export type InstallKind = 'self-update' | 'package-manager' | 'unsupported';

export interface UpdateSettings {
  channel: Channel;
  autoCheck: boolean;
}

export interface LastCheck {
  atMs: number;
  available: string | null;
  error: string | null;
}

export interface UpdatesView {
  configured: boolean;
  currentVersion: string;
  settings: UpdateSettings;
  install: InstallKind;
  lastCheck: LastCheck | null;
  pending: string | null;
  installed: string | null;
  releasesPage: string;
}

export interface UpdateInfo {
  version: string;
  date: string | null;
  notes: string | null;
}

export interface CheckResult {
  update: UpdateInfo | null;
  status: UpdatesView;
}

export const updatesKey = ['settings', 'updates'] as const;

export function useUpdates() {
  const backend = useBackend();
  return useQuery({
    queryKey: updatesKey,
    queryFn: () => backend.invoke<UpdatesView>('updates_status'),
    retry: false,
  });
}

export function useSaveUpdates() {
  const backend = useBackend();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (settings: UpdateSettings) =>
      backend.invoke<UpdatesView>('updates_save', { ...settings }),
    onSuccess: (view) => client.setQueryData(updatesKey, view),
  });
}

export function useCheckUpdates() {
  const backend = useBackend();
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => backend.invoke<CheckResult>('updates_check'),
    onSuccess: (result) => client.setQueryData(updatesKey, result.status),
    // A failed check is recorded as the last check too.
    onError: () => client.invalidateQueries({ queryKey: updatesKey }),
  });
}

export function useInstallUpdate() {
  const backend = useBackend();
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => backend.invoke<UpdatesView>('updates_install'),
    onSuccess: (view) => client.setQueryData(updatesKey, view),
  });
}

export function useUpdateActions() {
  const backend = useBackend();
  return {
    restart: () => backend.invoke<null>('updates_restart'),
    openReleases: () => backend.invoke<null>('updates_open_releases'),
  };
}
