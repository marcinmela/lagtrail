import { MantineProvider, localStorageColorSchemeManager } from '@mantine/core';
import { App } from './App';
import { I18nProvider, type CatalogSource } from './i18n';
import { theme } from './theme';

const colorSchemeManager = localStorageColorSchemeManager({ key: 'mynetdiag.color-scheme' });

/** Providers around the app; tests pass the bundled catalog source. */
export function Root({ source }: { source: CatalogSource }) {
  return (
    <MantineProvider
      theme={theme}
      defaultColorScheme="auto"
      colorSchemeManager={colorSchemeManager}
    >
      <I18nProvider source={source}>
        <App />
      </I18nProvider>
    </MantineProvider>
  );
}
