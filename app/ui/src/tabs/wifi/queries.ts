import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useBackend } from '../../api';
import type { WifiHistory, WifiScan, WifiStatus } from './types';

export const wifiKeys = {
  all: ['wifi'] as const,
  status: ['wifi', 'status'] as const,
  history: (range: number) => ['wifi', 'history', range] as const,
};

/** How often the open tab reads the connection again: read from the OS, nothing is sent. */
export const STATUS_REFRESH_MS = 5_000;
/** How often the history is read again (the monitor writes once a second at most). */
export const HISTORY_REFRESH_MS = 30_000;

export function useWifiStatus() {
  const backend = useBackend();
  return useQuery({
    queryKey: wifiKeys.status,
    queryFn: () => backend.invoke<WifiStatus>('wifi_status'),
    refetchInterval: STATUS_REFRESH_MS,
  });
}

/** The last `rangeMs` of the Wi-Fi monitor's samples. */
export function useWifiHistory(rangeMs: number, enabled: boolean) {
  const backend = useBackend();
  return useQuery({
    queryKey: wifiKeys.history(rangeMs),
    queryFn: async () => {
      const to = Date.now();
      const history = await backend.invoke<WifiHistory>('wifi_history', {
        from: to - rangeMs,
        to,
      });
      return { ...history, from: to - rangeMs, to };
    },
    enabled,
    refetchInterval: HISTORY_REFRESH_MS,
  });
}

export function useStartMonitor() {
  const backend = useBackend();
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => backend.invoke<number>('wifi_start_monitor'),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: wifiKeys.all }),
        client.invalidateQueries({ queryKey: ['monitors'] }),
      ]),
  });
}

/** A scan of the radio environment: only on the user's click (it interrupts the Wi-Fi briefly). */
export function useScan() {
  const backend = useBackend();
  return useMutation({ mutationFn: () => backend.invoke<WifiScan>('wifi_scan') });
}
