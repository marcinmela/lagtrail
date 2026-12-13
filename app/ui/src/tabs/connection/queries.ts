import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppEvent, useBackend } from '../../api';
import type { ConnectionView, NetworkView } from './types';

export const connectionKeys = {
  all: ['connection'] as const,
  read: ['connection', 'read'] as const,
  networks: ['connection', 'networks'] as const,
};

/** The Overview shows the network's name too. */
const OVERVIEW = ['overview'] as const;

/**
 * The local connection and the fingerprint. Read when the tab opens, on "Read again" and when a
 * scan finishes (its public part may be new); nothing polls (ADR 015).
 */
export function useConnection() {
  const backend = useBackend();
  const client = useQueryClient();
  useAppEvent('scanFinished', () => {
    void client.invalidateQueries({ queryKey: connectionKeys.read });
  });
  return useQuery({
    queryKey: connectionKeys.read,
    queryFn: () => backend.invoke<ConnectionView>('connection_read'),
  });
}

export function useNetworks() {
  const backend = useBackend();
  return useQuery({
    queryKey: connectionKeys.networks,
    queryFn: () => backend.invoke<NetworkView[]>('connection_networks'),
  });
}

function useInvalidate() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: connectionKeys.all }),
      client.invalidateQueries({ queryKey: OVERVIEW }),
    ]);
}

/** Names the network the computer is on now. */
export function useNameNetwork() {
  const backend = useBackend();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (label: string) =>
      backend.invoke<NetworkView>('connection_name_network', { label }),
    onSuccess: invalidate,
  });
}

/** Renames a stored network; an empty name removes it. */
export function useRenameNetwork() {
  const backend = useBackend();
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, label }: { id: number; label: string }) =>
      backend.invoke<boolean>('connection_rename_network', { id, label }),
    onSuccess: invalidate,
  });
}
