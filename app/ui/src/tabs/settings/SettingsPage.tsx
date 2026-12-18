import {
  Alert,
  Button,
  Code,
  Group,
  List,
  Paper,
  SegmentedControl,
  Select,
  Stack,
  Text,
  Title,
  useMantineColorScheme,
  type MantineColorScheme,
} from '@mantine/core';
import { FluentNumber } from '@fluent/bundle';
import { IconRefresh } from '@tabler/icons-react';
import { useState } from 'react';
import {
  completion,
  findLanguage,
  languageName,
  selectableLanguages,
  useI18n,
  useT,
  type PackIssueKind,
} from '../../i18n';
import { PermissionsSection } from './PermissionsSection';
import { SpeedSection } from './SpeedSection';
import { UpdatesSection } from './UpdatesSection';

function packIssueText(t: ReturnType<typeof useT>, kind: PackIssueKind): string {
  switch (kind) {
    case 'invalid-folder-name':
      return t('settings-translations-issue-folder-name');
    case 'invalid-manifest':
      return t('settings-translations-issue-manifest');
    case 'unreadable-file':
      return t('settings-translations-issue-unreadable');
    case 'no-ftl-files':
      return t('settings-translations-issue-empty');
  }
}

export function SettingsPage() {
  const t = useT();
  return (
    <Stack gap="lg" maw={720}>
      <div>
        <Title order={2}>{t('settings-tab')}</Title>
        <Text c="dimmed">{t('settings-description')}</Text>
      </div>
      <PermissionsSection />
      <SpeedSection />
      <UpdatesSection />
      <AppearanceSection />
      <LanguageSection />
      <TranslationPacksSection />
    </Stack>
  );
}

function AppearanceSection() {
  const t = useT();
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  return (
    <Paper withBorder p="md">
      <Title order={3} size="h4" mb="sm">
        {t('settings-appearance')}
      </Title>
      <Text size="sm" fw={500} mb={4} id="settings-theme-label">
        {t('settings-theme')}
      </Text>
      <SegmentedControl
        aria-labelledby="settings-theme-label"
        value={colorScheme}
        onChange={(value) => setColorScheme(value as MantineColorScheme)}
        data={[
          { value: 'light', label: t('settings-theme-light') },
          { value: 'dark', label: t('settings-theme-dark') },
          { value: 'auto', label: t('settings-theme-system') },
        ]}
      />
    </Paper>
  );
}

function LanguageSection() {
  const t = useT();
  const { catalog, preference, language, setPreference } = useI18n();

  const label = (code: string) => {
    const entry = findLanguage(catalog, code);
    if (!entry) return code;
    const name = languageName(entry);
    const { ratio } = completion(catalog, code);
    return ratio < 1
      ? t('settings-language-partial', {
          language: name,
          completion: new FluentNumber(ratio, { style: 'percent', maximumFractionDigits: 0 }),
        })
      : name;
  };

  const system = findLanguage(catalog, catalog.systemLanguage);
  const options = [
    {
      value: 'system',
      label: t('settings-language-system', {
        language: system ? languageName(system) : catalog.systemLanguage,
      }),
    },
    ...selectableLanguages(catalog, import.meta.env.DEV).map((entry) => ({
      value: entry.code,
      label: label(entry.code),
    })),
  ];
  const { missing } = completion(catalog, language);

  return (
    <Paper withBorder p="md">
      <Title order={3} size="h4" mb="sm">
        {t('settings-language')}
      </Title>
      <Select
        label={t('settings-language')}
        description={t('settings-language-help')}
        data={options}
        value={findLanguage(catalog, preference) ? preference : 'system'}
        onChange={(value) => value && setPreference(value)}
        allowDeselect={false}
        maw={360}
        comboboxProps={{ withinPortal: false }}
      />
      {missing > 0 && (
        <Text size="sm" c="dimmed" mt="xs">
          {t('settings-language-missing', { count: missing })}
        </Text>
      )}
    </Paper>
  );
}

function TranslationPacksSection() {
  const t = useT();
  const { catalog, reload } = useI18n();
  const [busy, setBusy] = useState(false);

  return (
    <Paper withBorder p="md">
      <Title order={3} size="h4" mb="sm">
        {t('settings-translations')}
      </Title>
      {catalog.translationsDir === null ? (
        <Text size="sm">{t('settings-translations-unavailable')}</Text>
      ) : (
        <Stack gap="sm">
          <Text size="sm">{t('settings-translations-help')}</Text>
          <div>
            <Text size="sm" fw={500}>
              {t('settings-translations-folder')}
            </Text>
            <Code block style={{ userSelect: 'all' }}>
              {catalog.translationsDir}
            </Code>
          </div>
          <Group>
            <Button
              variant="default"
              leftSection={<IconRefresh size={16} />}
              loading={busy}
              onClick={() => {
                setBusy(true);
                void reload().finally(() => setBusy(false));
              }}
            >
              {t('settings-translations-reload')}
            </Button>
          </Group>
          {catalog.packIssues.length > 0 && (
            <Alert
              color="yellow"
              title={t('settings-translations-issues', { count: catalog.packIssues.length })}
            >
              <List size="sm">
                {catalog.packIssues.map((issue) => (
                  <List.Item key={issue.path + issue.kind}>
                    <Code>{issue.path}</Code> {packIssueText(t, issue.kind)}
                    {issue.detail && <Code block>{issue.detail}</Code>}
                  </List.Item>
                ))}
              </List>
            </Alert>
          )}
        </Stack>
      )}
    </Paper>
  );
}
