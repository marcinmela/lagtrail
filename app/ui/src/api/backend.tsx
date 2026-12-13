import { Channel, invoke, isTauri } from '@tauri-apps/api/core';
import { createContext, useContext, type ReactNode } from 'react';
import type { AppEvent, CommandError } from './types';

/**
 * How the UI talks to the core: commands and the live event stream (ADR 015). The desktop app
 * uses Tauri; tests and a plain browser use `fakeBackend`, so no component imports Tauri.
 */
export interface Backend {
  kind: 'tauri' | 'fake';
  /** Calls a Rust command; rejects with a `CommandError`. Arguments are camelCase. */
  invoke<T>(command: string, args?: Record<string, unknown>): Promise<T>;
  /** Receives every `AppEvent` until the returned function is called. */
  subscribe(onEvent: (event: AppEvent) => void): Promise<() => void>;
}

export const tauriBackend: Backend = {
  kind: 'tauri',
  invoke: (command, args) => invoke(command, args),
  async subscribe(onEvent) {
    const channel = new Channel<AppEvent>();
    let active = true;
    channel.onmessage = (event) => {
      if (active) onEvent(event);
    };
    await invoke('shell_subscribe', { onEvent: channel });
    return () => {
      active = false;
    };
  },
};

type Handler = (args: Record<string, unknown>) => unknown;

export interface FakeBackend extends Backend {
  /** Sends an event to the subscribers, as Rust would. */
  emit(event: AppEvent): void;
  /** Commands called so far, in order. */
  calls: { command: string; args: Record<string, unknown> }[];
}

const notSupported: CommandError = { code: 'not-supported' };

/** Default answers of the fake backend: an empty app where measuring is not available. */
const defaults: Record<string, Handler> = {
  shell_info: () => ({ version: 'browser', storageProblem: null }),
  shell_set_language: () => null,
  scan_status: () => null,
  scan_runs: () => [],
  scan_run: () => null,
  scan_cancel: () => false,
};

/** A backend in memory, for tests and for the UI in a plain browser (`npm run dev`). */
export function fakeBackend(handlers: Record<string, Handler> = {}): FakeBackend {
  const all = { ...defaults, ...handlers };
  const subscribers = new Set<(event: AppEvent) => void>();
  const backend: FakeBackend = {
    kind: 'fake',
    calls: [],
    invoke<T>(command: string, args: Record<string, unknown> = {}) {
      backend.calls.push({ command, args });
      const handler = all[command];
      if (!handler) return Promise.reject(notSupported);
      try {
        return Promise.resolve(handler(args) as T);
      } catch (error) {
        return Promise.reject(error as CommandError);
      }
    },
    subscribe(onEvent) {
      subscribers.add(onEvent);
      return Promise.resolve(() => subscribers.delete(onEvent));
    },
    emit(event) {
      for (const s of subscribers) s(event);
    },
  };
  return backend;
}

export function defaultBackend(): Backend {
  return isTauri() ? tauriBackend : fakeBackend();
}

const BackendContext = createContext<Backend | null>(null);

export function BackendProvider({ backend, children }: { backend: Backend; children: ReactNode }) {
  return <BackendContext.Provider value={backend}>{children}</BackendContext.Provider>;
}

export function useBackend(): Backend {
  const backend = useContext(BackendContext);
  if (!backend) throw new Error('useBackend outside BackendProvider');
  return backend;
}
