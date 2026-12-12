// Translations bundled into the UI at build time. Used by tests and when the UI runs in a
// plain browser (`npm run dev`); the desktop app reads them from Rust instead (tauri.ts),
// which also adds translation packs.

import { parse } from 'smol-toml';
import languagesToml from '@locales/languages.toml?raw';
import { negotiate } from './core';
import type { Catalog, CatalogSource, Direction, Language } from './types';

const files = import.meta.glob<string>('@locales/*/*.ftl', {
  query: '?raw',
  import: 'default',
  eager: true,
});

interface ManifestEntry {
  code: string;
  name: string;
  dir?: Direction;
  required?: boolean;
  pseudo?: string;
}

export function bundledCatalog(systemLocales: readonly string[]): Catalog {
  const manifest = parse(languagesToml) as unknown as {
    default: string;
    language: ManifestEntry[];
  };
  const languages: Language[] = manifest.language.map((entry) => ({
    code: entry.code,
    name: entry.name,
    dir: entry.dir ?? 'ltr',
    required: entry.required ?? false,
    pseudoOf: entry.pseudo ?? null,
    resources: [],
  }));
  for (const [path, source] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b))) {
    const [code, file] = path.split('/').slice(-2) as [string, string];
    const language = languages.find((l) => l.code === code && !l.pseudoOf);
    language?.resources.push({ file, origin: 'builtin', source });
  }
  const codes = languages.filter((l) => !l.pseudoOf).map((l) => l.code);
  return {
    defaultLanguage: manifest.default,
    languages,
    systemLocales: [...systemLocales],
    systemLanguage: negotiate(systemLocales, codes, manifest.default),
    translationsDir: null,
    packIssues: [],
  };
}

export const bundledSource: CatalogSource = {
  kind: 'bundled',
  load: () => Promise.resolve(bundledCatalog(navigator.languages)),
};
