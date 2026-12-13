import { useMemo } from 'react';
import { useI18n } from './I18nProvider';

/** Formats Unix milliseconds as a date and time in the UI's language. */
export function useFormatDateTime(): (ms: number) => string {
  const { language } = useI18n();
  return useMemo(() => {
    const format = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' });
    return (ms: number) => format.format(new Date(ms));
  }, [language]);
}
