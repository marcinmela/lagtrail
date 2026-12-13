import type { ComparisonsView } from './types';

/** How long a run counts as the current state, before a restart wipes it. */
export const FRESH_MS = 30 * 60 * 1000;

/**
 * The evidence before a step that wipes the state (a router restart, DESIGN §9.2 "Save
 * evidence"): the newest run on the home network, if it shows the fault.
 *
 * - `saved`: it is recent; it stays stored as evidence.
 * - `stale`: it is older than {@link FRESH_MS}: run the tests once more first.
 * - `none`: the newest home run shows no fault, so there is nothing to save.
 */
export type Evidence =
  { kind: 'saved'; letter: string } | { kind: 'stale'; letter: string } | { kind: 'none' };

export function evidenceBeforeRestart(view: ComparisonsView, now: number): Evidence {
  const home = view.columns.filter((c) => c.network === 'same' && c.verdict !== 'not_usable');
  const last = home.at(-1);
  if (!last || last.verdict !== 'fault') return { kind: 'none' };
  return now - last.started <= FRESH_MS
    ? { kind: 'saved', letter: last.letter }
    : { kind: 'stale', letter: last.letter };
}
