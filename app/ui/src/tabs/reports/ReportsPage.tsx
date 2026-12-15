import {
  Alert,
  Button,
  Checkbox,
  Grid,
  Group,
  Loader,
  Paper,
  Select,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import {
  IconClipboardText,
  IconFileTypePdf,
  IconFileZip,
  IconFolderOpen,
  IconMarkdown,
  IconWorldWww,
  IconX,
} from '@tabler/icons-react';
import { useState } from 'react';
import { languageName, selectableLanguages, useFormatDateTime, useI18n, useT } from '../../i18n';
import { useRuns } from '../../state/queries';
import { useExperiments } from '../comparisons/queries';
import { DocumentView } from './DocumentView';
import { reportsError } from './errors';
import { useImport, usePreview, useSave } from './queries';
import { useReportsStore } from './store';
import type {
  AnonymizeOptions,
  ImportedBundle,
  ReportRequest,
  ReportSource,
  SaveFormat,
} from './types';

function sourceKey(source: ReportSource): string {
  return source.kind === 'demo' ? 'demo' : `${source.kind}:${source.id}`;
}

function parseKey(key: string): ReportSource {
  if (key === 'demo') return { kind: 'demo' };
  const [kind, id] = key.split(':');
  return kind === 'experiment' ? { kind, id: Number(id) } : { kind: 'run', id: Number(id) };
}

/** Copies text; `false` where the WebView refuses. */
async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function CopyButton({ text }: { text: string | null }) {
  const t = useT();
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  return (
    <Stack gap={4}>
      <Button
        leftSection={<IconClipboardText size={16} />}
        disabled={!text}
        onClick={async () => setState((await copy(text ?? '')) ? 'copied' : 'failed')}
      >
        {t('reports-copy-text')}
      </Button>
      {state === 'copied' && (
        <Text size="xs" c="green" role="status">
          {t('reports-copied')}
        </Text>
      )}
      {state === 'failed' && (
        <Text size="xs" c="red" role="alert">
          {t('reports-copy-failed')}
        </Text>
      )}
    </Stack>
  );
}

const ANONYMIZE_LABELS: { key: keyof AnonymizeOptions; label: string }[] = [
  { key: 'localAddresses', label: 'reports-anonymize-local' },
  { key: 'macAddresses', label: 'reports-anonymize-mac' },
  { key: 'ssid', label: 'reports-anonymize-ssid' },
  { key: 'publicAddress', label: 'reports-anonymize-public' },
];

function anonymizedClasses(t: ReturnType<typeof useT>, a: AnonymizeOptions): string[] {
  const out: string[] = [];
  if (a.localAddresses) out.push(t('reports-anonymize-local'));
  if (a.macAddresses) out.push(t('reports-anonymize-mac'));
  if (a.ssid) out.push(t('reports-anonymize-ssid'));
  if (a.publicAddress) out.push(t('reports-anonymize-public'));
  return out;
}

/** A bundle from someone else: shown as it is, never added to the user's data. */
function ImportedView({ imported, onClose }: { imported: ImportedBundle; onClose: () => void }) {
  const t = useT();
  const formatDateTime = useFormatDateTime();
  const { manifest } = imported;
  const classes = anonymizedClasses(t, manifest.anonymized);
  return (
    <Stack>
      <Alert
        color="blue"
        title={t('reports-imported-title')}
        withCloseButton
        closeButtonLabel={t('reports-imported-close')}
        onClose={onClose}
      >
        <Stack gap={4}>
          <Text size="sm">
            {t('reports-imported-body', {
              app: manifest.app,
              version: manifest.appVersion,
              date: formatDateTime(manifest.created),
            })}
          </Text>
          <Text size="sm">
            {classes.length > 0
              ? t('reports-imported-anonymized', { classes: classes.join(', ') })
              : t('reports-imported-not-anonymized')}
          </Text>
          {imported.ignored.length > 0 && (
            <Text size="sm">
              {t('reports-imported-ignored', { count: imported.ignored.length })}
            </Text>
          )}
        </Stack>
      </Alert>
      <Group>
        <CopyButton text={imported.ticket} />
      </Group>
      <DocumentView document={imported.document} />
    </Stack>
  );
}

export function ReportsPage() {
  const t = useT();
  const formatDateTime = useFormatDateTime();
  const { catalog, language: appLanguage } = useI18n();
  const store = useReportsStore();
  const experiments = useExperiments();
  const runs = useRuns(20);
  const save = useSave();
  const importBundle = useImport();
  const [saved, setSaved] = useState<string | null>(null);

  const finishedRuns = (runs.data ?? []).filter((r) => r.outcome !== null);
  const fallback: ReportSource | null = experiments.data?.length
    ? { kind: 'experiment', id: experiments.data[0]!.id }
    : finishedRuns.length
      ? { kind: 'run', id: finishedRuns[0]!.id }
      : null;
  const source = store.source ?? fallback;
  const languages = selectableLanguages(catalog, false);
  const language =
    store.language ??
    (languages.some((l) => l.code === appLanguage) ? appLanguage : catalog.defaultLanguage);

  // TanStack Query compares keys by value, so a new object with the same options is the same
  // report.
  const request: ReportRequest | null = source && {
    source,
    language,
    anonymize: store.anonymize,
    rawData: store.rawData,
    utcOffsetMinutes: -new Date().getTimezoneOffset(),
  };
  const preview = usePreview(store.imported ? null : request);

  const sourceOptions = [
    ...(experiments.data?.length
      ? [
          {
            group: t('reports-source-experiments'),
            items: experiments.data.map((e) => ({
              value: sourceKey({ kind: 'experiment', id: e.id }),
              label: t('reports-source-experiment', {
                name: e.name,
                date: formatDateTime(e.created),
              }),
            })),
          },
        ]
      : []),
    ...(finishedRuns.length
      ? [
          {
            group: t('reports-source-runs'),
            items: finishedRuns.map((r) => ({
              value: sourceKey({ kind: 'run', id: r.id }),
              label: r.mainFinding?.titleId
                ? t('reports-source-run', {
                    date: formatDateTime(r.started),
                    finding: t(r.mainFinding.titleId),
                  })
                : formatDateTime(r.started),
            })),
          },
        ]
      : []),
    {
      group: t('reports-source-other'),
      items: [{ value: 'demo', label: t('reports-source-demo') }],
    },
  ];

  const onSave = (format: SaveFormat) => {
    if (!request) return;
    setSaved(null);
    save.mutate({ request, format }, { onSuccess: (name) => setSaved(name) });
  };

  const onImport = () =>
    importBundle.mutate(undefined, {
      onSuccess: (imported) => {
        if (imported) store.setImported(imported);
      },
    });

  return (
    <Stack>
      <Group justify="space-between" align="flex-start">
        <div>
          <Title order={2}>{t('reports-tab')}</Title>
          <Text c="dimmed" size="sm">
            {t('reports-description')}
          </Text>
        </div>
        <Button
          variant="default"
          leftSection={<IconFolderOpen size={16} />}
          loading={importBundle.isPending}
          onClick={onImport}
        >
          {t('reports-import')}
        </Button>
      </Group>
      {importBundle.isError && (
        <Alert color="red" role="alert">
          {reportsError(t, importBundle.error)}
        </Alert>
      )}

      {store.imported ? (
        <ImportedView imported={store.imported} onClose={() => store.setImported(null)} />
      ) : (
        <Grid>
          <Grid.Col span={{ base: 12, md: 4 }}>
            <Paper withBorder p="md">
              <Stack>
                <Select
                  label={t('reports-source')}
                  data={sourceOptions}
                  value={source ? sourceKey(source) : null}
                  placeholder={t('reports-source-none')}
                  onChange={(v) => v && store.setSource(parseKey(v))}
                  allowDeselect={false}
                />
                <Select
                  label={t('reports-language')}
                  data={languages.map((l) => ({ value: l.code, label: languageName(l) }))}
                  value={language}
                  onChange={(v) => v && store.setLanguage(v)}
                  allowDeselect={false}
                />
                <Stack gap={6}>
                  <Text size="sm" fw={500}>
                    {t('reports-anonymize-title')}
                  </Text>
                  {ANONYMIZE_LABELS.map(({ key, label }) => (
                    <Checkbox
                      key={key}
                      label={t(label)}
                      checked={store.anonymize[key]}
                      onChange={(e) => store.setAnonymize({ [key]: e.currentTarget.checked })}
                    />
                  ))}
                  <Text size="xs" c="dimmed">
                    {t('reports-anonymize-hint')}
                  </Text>
                </Stack>
                <Checkbox
                  label={t('reports-raw-data')}
                  checked={store.rawData}
                  onChange={(e) => store.setRawData(e.currentTarget.checked)}
                />
                <CopyButton text={preview.data?.ticket ?? null} />
                <Stack gap={6}>
                  <Text size="sm" fw={500}>
                    {t('reports-save-title')}
                  </Text>
                  <Group gap="xs">
                    <Button
                      variant="default"
                      size="xs"
                      leftSection={<IconFileTypePdf size={14} />}
                      disabled={!request}
                      loading={save.isPending && save.variables?.format === 'pdf'}
                      onClick={() => onSave('pdf')}
                    >
                      {t('reports-save-pdf')}
                    </Button>
                    <Button
                      variant="default"
                      size="xs"
                      leftSection={<IconWorldWww size={14} />}
                      disabled={!request}
                      loading={save.isPending && save.variables?.format === 'html'}
                      onClick={() => onSave('html')}
                    >
                      {t('reports-save-html')}
                    </Button>
                    <Button
                      variant="default"
                      size="xs"
                      leftSection={<IconMarkdown size={14} />}
                      disabled={!request}
                      loading={save.isPending && save.variables?.format === 'markdown'}
                      onClick={() => onSave('markdown')}
                    >
                      {t('reports-save-markdown')}
                    </Button>
                  </Group>
                  <Button
                    variant="default"
                    size="xs"
                    leftSection={<IconFileZip size={14} />}
                    disabled={!request}
                    loading={save.isPending && save.variables?.format === 'bundle'}
                    onClick={() => onSave('bundle')}
                  >
                    {t('reports-save-bundle')}
                  </Button>
                  <Text size="xs" c="dimmed">
                    {t('reports-bundle-hint')}
                  </Text>
                  {saved && (
                    <Text size="xs" c="green" role="status">
                      {t('reports-saved', { name: saved })}
                    </Text>
                  )}
                  {save.isError && (
                    <Alert color="red" role="alert" p="xs">
                      {reportsError(t, save.error)}
                    </Alert>
                  )}
                </Stack>
              </Stack>
            </Paper>
          </Grid.Col>
          <Grid.Col span={{ base: 12, md: 8 }}>
            {!request ? (
              <Paper withBorder p="lg">
                <Stack align="flex-start">
                  <Title order={3}>{t('reports-empty-title')}</Title>
                  <Text size="sm">{t('reports-empty-body')}</Text>
                  <Button variant="light" onClick={() => store.setSource({ kind: 'demo' })}>
                    {t('reports-demo-show')}
                  </Button>
                </Stack>
              </Paper>
            ) : preview.isError ? (
              <Alert color="red" role="alert" icon={<IconX size={16} />}>
                {reportsError(t, preview.error)}
              </Alert>
            ) : preview.data ? (
              <DocumentView document={preview.data.document} />
            ) : (
              <Group justify="center" p="xl">
                <Loader aria-label={t('reports-loading')} />
              </Group>
            )}
          </Grid.Col>
        </Grid>
      )}
    </Stack>
  );
}
