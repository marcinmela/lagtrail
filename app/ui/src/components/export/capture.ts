// A screenshot of the visible tab (DESIGN §12.3; S17, ADR 022). The page is prepared for the
// picture, Rust takes the web view's snapshot of the tab's area (`export_capture`), and the page
// is put back:
//
// - a stamp at the top with the date, the network's name and "MyNetDiag";
// - with "hide addresses", every IP and MAC address in the page's text and inputs is replaced
//   (charts redraw with masked names through `useCaptureStore`).
import { maskIdentifiers } from './mask';

/** What the stamp says. */
export interface Stamp {
  title: string;
  network: string | null;
}

/** Undoes what `prepare` changed. */
type Restore = () => void;

/** Replaces addresses in the text and inputs under `root`. */
export function maskPage(root: HTMLElement): Restore {
  const changed: { node: Text; original: string; masked: string }[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const original = node.data;
    const masked = maskIdentifiers(original);
    if (masked !== original) {
      node.data = masked;
      changed.push({ node, original, masked });
    }
  }
  const inputs: { input: HTMLInputElement | HTMLTextAreaElement; original: string }[] = [];
  for (const input of root.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
    'input, textarea',
  )) {
    const masked = maskIdentifiers(input.value);
    if (masked !== input.value) {
      inputs.push({ input, original: input.value });
      input.value = masked;
    }
  }
  return () => {
    // Only what still shows the mask: React may have redrawn a node meanwhile.
    for (const { node, original, masked } of changed)
      if (node.data === masked) node.data = original;
    for (const { input, original } of inputs) input.value = original;
  };
}

/** Puts the stamp at the top of `root`. */
export function addStamp(root: HTMLElement, stamp: Stamp): Restore {
  const banner = document.createElement('div');
  banner.setAttribute('data-capture-stamp', '');
  banner.style.cssText =
    'display:flex;justify-content:space-between;gap:16px;padding:6px 10px;margin-bottom:12px;' +
    'border-radius:6px;font-size:12px;font-weight:600;' +
    'background:var(--mantine-color-default-hover);color:var(--mantine-color-dimmed)';
  const title = document.createElement('span');
  title.textContent = stamp.title;
  banner.append(title);
  if (stamp.network) {
    const network = document.createElement('span');
    network.textContent = stamp.network;
    banner.append(network);
  }
  root.prepend(banner);
  return () => banner.remove();
}

/** The visible part of `element`, in CSS pixels from the window's top left corner. */
export function visibleRect(element: HTMLElement) {
  const r = element.getBoundingClientRect();
  const x = Math.max(0, r.left);
  const y = Math.max(0, r.top);
  const right = Math.min(window.innerWidth, r.right);
  const bottom = Math.min(window.innerHeight, r.bottom);
  return { x, y, width: Math.max(1, right - x), height: Math.max(1, bottom - y) };
}

/** Two animation frames: what was changed has been drawn (charts update lazily). */
export function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 50)));
  });
}
