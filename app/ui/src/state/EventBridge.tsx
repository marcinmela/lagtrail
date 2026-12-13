import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { dispatchAppEvent, useBackend, type ScanStatus } from '../api';
import { useI18n } from '../i18n';
import { keys } from './queries';
import { useScanStore } from './scanStore';
import { useShellStore } from './shellStore';

/**
 * The app's one subscription to the core's events (ADR 015). It feeds the shared stores,
 * invalidates the queries an event changes and passes every event on to `useAppEvent`. After
 * subscribing it reads `scan_status`, so a reloaded window shows a scan already running.
 */
export function EventBridge() {
  const backend = useBackend();
  const client = useQueryClient();
  const { language } = useI18n();

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;
    let cancelled = false;
    void backend
      .subscribe((event) => {
        useScanStore.getState().apply(event);
        if (event.kind === 'scanFinished') {
          void client.invalidateQueries({ queryKey: keys.runs });
          void client.invalidateQueries({ queryKey: keys.permissions });
        }
        if (event.kind === 'navigate') useShellStore.getState().navigate(event.tab);
        dispatchAppEvent(event);
      })
      .then((stop) => {
        if (cancelled) stop();
        else unsubscribe = stop;
        return backend.invoke<ScanStatus | null>('scan_status');
      })
      .then((status) => {
        if (!cancelled) useScanStore.getState().resync(status ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [backend, client]);

  // Texts made in Rust (the tray menu) follow the UI's language.
  useEffect(() => {
    backend.invoke('shell_set_language', { language }).catch(() => {});
  }, [backend, language]);

  return null;
}
