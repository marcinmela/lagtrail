// Texts of the tab's enums and values. Literal message ids in exhaustive switches, so `cargo
// xtask i18n check` sees each one (ADR 001) and TypeScript catches a new variant.
import type { useT } from '../../i18n';
import type { Column, ConclusionKind, InterfaceKind, Part, Verdict } from './types';

type T = ReturnType<typeof useT>;

export function linkLabel(t: T, kind: InterfaceKind | null): string {
  switch (kind) {
    case 'ethernet':
      return t('comparisons-link-cable');
    case 'wifi':
      return t('comparisons-link-wifi');
    case 'cellular':
      return t('comparisons-link-cellular');
    case null:
    case 'tunnel':
    case 'ppp':
    case 'bridge':
    case 'loopback':
    case 'peer-to-peer':
    case 'other':
      return t('comparisons-link-other');
  }
}

export function verdictLabel(t: T, verdict: Verdict): string {
  switch (verdict) {
    case 'fault':
      return t('comparisons-verdict-fault');
    case 'ok':
      return t('comparisons-verdict-ok');
    case 'not_usable':
      return t('comparisons-verdict-not-usable');
  }
}

export function verdictColor(verdict: Verdict): string {
  switch (verdict) {
    case 'fault':
      return 'red';
    case 'ok':
      return 'green';
    case 'not_usable':
      return 'gray';
  }
}

export function conclusionColor(kind: ConclusionKind): string {
  switch (kind) {
    case 'ruled_out':
      return 'green';
    case 'cause':
      return 'orange';
    case 'note':
      return 'gray';
    case 'advice':
      return 'blue';
  }
}

/** "A · Cable", or "C · Other network" for a run from a different network (mockup 04). */
export function columnTitle(t: T, c: Column): string {
  const what =
    c.network === 'different'
      ? t('comparisons-column-other-network')
      : linkLabel(t, c.measures.interfaceKind);
  return `${c.letter} · ${what}`;
}

/** The line under the title: the network warning first, else before / after the restart. */
export function columnSubtitle(t: T, c: Column, restarted: boolean): string | null {
  if (c.network === 'different') return t('comparisons-column-different');
  if (c.network === 'unknown') return t('comparisons-column-unknown');
  if (restarted) {
    return c.afterRestart
      ? t('comparisons-column-after-restart')
      : t('comparisons-column-before-restart');
  }
  return null;
}

/** A share as a whole percentage ("50%"), for flows. */
export function percent(p: Part): string {
  return `${Math.round((100 * p.part) / p.whole)}%`;
}

/** A count of a whole ("6 / 13"), for addresses. */
export function ofWhole(p: Part): string {
  return `${p.part} / ${p.whole}`;
}
