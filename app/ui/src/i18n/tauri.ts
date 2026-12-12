import { invoke, isTauri } from '@tauri-apps/api/core';
import { bundledSource } from './bundled';
import type { Catalog, CatalogSource } from './types';

/** Built-in languages plus translation packs, read by Rust on every call. */
export const tauriSource: CatalogSource = {
  kind: 'tauri',
  load: () => invoke<Catalog>('i18n_catalog'),
};

export function defaultSource(): CatalogSource {
  return isTauri() ? tauriSource : bundledSource;
}
