import { describe, expect, it } from 'vitest';
import { bundledCatalog } from './bundled';
import {
  completion,
  createBundles,
  fallbackChain,
  languageName,
  messageIds,
  negotiate,
  selectableLanguages,
} from './core';
import { pseudolocalize } from './pseudo';
import type { Catalog } from './types';

function format(catalog: Catalog, code: string, id: string, args?: Record<string, number>) {
  for (const bundle of createBundles(catalog, code)) {
    const message = bundle.getMessage(id);
    if (message?.value) return bundle.formatPattern(message.value, args);
  }
  return id;
}

/** The shipped catalog plus a partial German pack, as Rust would merge it. */
function withGerman(): Catalog {
  const catalog = bundledCatalog(['en-US']);
  catalog.languages.push({
    code: 'de',
    name: null,
    dir: 'ltr',
    required: false,
    pseudoOf: null,
    resources: [{ file: 'overview.ftl', origin: 'pack', source: 'overview-tab = Übersicht\n' }],
  });
  return catalog;
}

describe('negotiate', () => {
  const available = ['en', 'pl', 'pt-BR'];
  it('matches exactly, by language and falls back', () => {
    expect(negotiate(['pl-PL'], available, 'en')).toBe('pl');
    expect(negotiate(['pt'], available, 'en')).toBe('pt-BR');
    expect(negotiate(['fr-FR', 'ja'], available, 'en')).toBe('en');
    expect(negotiate(['fr', 'pl_PL.UTF-8'], available, 'en')).toBe('pl');
    expect(negotiate([], available, 'en')).toBe('en');
  });
});

describe('bundled catalog', () => {
  it('is built from languages.toml and locales/*', () => {
    const catalog = bundledCatalog(['pl-PL', 'en']);
    expect(catalog.defaultLanguage).toBe('en');
    expect(catalog.systemLanguage).toBe('pl');
    expect(catalog.languages.map((l) => l.code)).toEqual(['en', 'pl', 'en-XA']);
    expect(selectableLanguages(catalog, false).map((l) => l.code)).toEqual(['en', 'pl']);
    const en = messageIds(catalog.languages[0]!.resources);
    const pl = messageIds(catalog.languages[1]!.resources);
    expect([...en].sort()).toEqual([...pl].sort());
    expect(completion(catalog, 'pl')).toEqual({ ratio: 1, missing: 0 });
  });

  it('falls back to English for an unknown system language', () => {
    expect(bundledCatalog(['fr-FR']).systemLanguage).toBe('en');
  });
});

describe('fallback', () => {
  it('uses English for texts missing in a partial language', () => {
    const catalog = withGerman();
    expect(fallbackChain(catalog, 'de')).toEqual(['de', 'en']);
    expect(format(catalog, 'de', 'overview-tab')).toBe('Übersicht');
    expect(format(catalog, 'de', 'settings-tab')).toBe('Settings');
    const { ratio, missing } = completion(catalog, 'de');
    expect(ratio).toBeGreaterThan(0);
    expect(ratio).toBeLessThan(0.1);
    expect(missing).toBeGreaterThan(30);
  });

  it('names a pack without language.toml through Intl', () => {
    expect(languageName(withGerman().languages.at(-1)!)).toBe('Deutsch');
  });

  it('lets a pack override a built-in text', () => {
    const catalog = bundledCatalog(['pl']);
    catalog.languages[1]!.resources.push({
      file: 'overview.ftl',
      origin: 'pack',
      source: 'overview-tab = Pulpit\n',
    });
    expect(format(catalog, 'pl', 'overview-tab')).toBe('Pulpit');
    expect(format(catalog, 'pl', 'tools-tab')).toBe('Narzędzia');
  });
});

describe('Polish plurals', () => {
  it('chooses one / few / many', () => {
    const catalog = bundledCatalog(['pl']);
    const missing = (count: number) =>
      format(catalog, 'pl', 'settings-language-missing', { count });
    expect(missing(1)).toMatch(/^1 tekst nie jest/);
    expect(missing(3)).toMatch(/^3 teksty nie są/);
    expect(missing(5)).toMatch(/^5 tekstów nie jest/);
  });
});

describe('pseudo-language en-XA', () => {
  it('accents and lengthens English', () => {
    expect(pseudolocalize('Settings')).toBe('Şḗḗŧŧīīƞɠş');
    const catalog = bundledCatalog(['en']);
    expect(fallbackChain(catalog, 'en-XA')).toEqual(['en']);
    expect(format(catalog, 'en-XA', 'settings-tab')).toBe('Şḗḗŧŧīīƞɠş');
  });
});

describe('language label', () => {
  it('formats the completion as a percentage', async () => {
    const { FluentNumber } = await import('@fluent/bundle');
    const catalog = bundledCatalog(['en']);
    const [bundle] = createBundles(catalog, 'pl');
    const message = bundle!.getMessage('settings-language-partial')!;
    const text = bundle!.formatPattern(message.value!, {
      language: 'Deutsch',
      completion: new FluentNumber(0.09, { style: 'percent', maximumFractionDigits: 0 }),
    });
    expect(text).toBe('Deutsch (przetłumaczono 9%)');
  });
});
