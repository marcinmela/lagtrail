import { useEffect, useRef } from 'react';
import type { AppEvent } from './types';

type Listener = (event: AppEvent) => void;

const listeners = new Set<Listener>();

/** Called by `EventBridge` for every event from the core. */
export function dispatchAppEvent(event: AppEvent): void {
  for (const listener of listeners) listener(event);
}

/**
 * Runs `handler` for every event of `kind` while the component is mounted. Tabs use this
 * instead of subscribing themselves: the app holds one subscription (ADR 015).
 */
export function useAppEvent<K extends AppEvent['kind']>(
  kind: K,
  handler: (event: Extract<AppEvent, { kind: K }>) => void,
): void {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    const listener: Listener = (event) => {
      if (event.kind === kind) ref.current(event as Extract<AppEvent, { kind: K }>);
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, [kind]);
}
