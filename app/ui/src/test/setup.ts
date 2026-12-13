import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { useScanStore } from '../state/scanStore';
import { useShellStore } from '../state/shellStore';

// jsdom lacks APIs that Mantine uses.
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
});

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.ResizeObserver ??= ResizeObserverStub;
window.HTMLElement.prototype.scrollIntoView ??= () => {};

afterEach(() => {
  cleanup();
  localStorage.clear();
  // The stores are module singletons: start every test from the app's initial state.
  window.history.replaceState(null, '', '/');
  useShellStore.setState({ activeTab: 'overview' });
  useScanStore.setState({ running: null, finished: null });
});
