import { QueryClient } from '@tanstack/react-query';

/**
 * TanStack Query holds snapshots read from the core (stored runs, permission states). A command
 * that fails is not retried: the error is shown and the user decides. Events from the core
 * invalidate what they change (`EventBridge`), so nothing polls.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false, staleTime: 30_000 },
      mutations: { retry: false },
    },
  });
}
