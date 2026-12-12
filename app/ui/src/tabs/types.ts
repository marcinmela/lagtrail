import type { ComponentType } from 'react';
import type { Icon } from '@tabler/icons-react';

/** One sidebar tab. Each tab lives in its own folder: tabs/<id>/ + locales/<lang>/<id>.ftl. */
export interface TabDefinition {
  /** English slug, also the .ftl file name and the Rust module commands/<id>.rs. */
  id: string;
  /** Message id of the sidebar label and page title (literal, so `i18n check` sees it). */
  labelId: string;
  /** Message id of the one-line description. */
  descriptionId: string;
  icon: Icon;
  Page: ComponentType;
}
