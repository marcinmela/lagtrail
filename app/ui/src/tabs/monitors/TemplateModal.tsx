import { Alert, Button, Group, List, Modal, Stack, Text, TextInput } from '@mantine/core';
import { useState } from 'react';
import { errorText } from '../../api';
import { useT } from '../../i18n';
import {
  autoName,
  intervalText,
  kindLabel,
  missingText,
  templateDescription,
  templateName,
} from './format';
import { useApplyTemplate, useTemplates } from './queries';
import type { MonitorConfig, TemplateId } from './types';

/** `{host}` in a template's configuration, shown as the host typed so far. */
function withHost(config: MonitorConfig, host: string): MonitorConfig {
  const shown = host.trim() || 'example.com';
  return JSON.parse(JSON.stringify(config).replaceAll('{host}', shown)) as MonitorConfig;
}

/** What a template adds, its parameter, and "Add" (DESIGN §10.1). */
function TemplateBody({ id, onClose }: { id: TemplateId; onClose: () => void }) {
  const t = useT();
  const templates = useTemplates();
  const apply = useApplyTemplate();
  const [host, setHost] = useState('');
  const template = templates.data?.find((x) => x.id === id);
  if (!template) return null;
  const added = apply.data;
  // The host was refused: shown at the field, not as a general error.
  const hostRefused =
    template.param === 'host' &&
    (apply.error as { code?: string } | null)?.code === 'monitor-invalid';
  return (
    <Stack gap="sm">
      <Text size="sm">{templateDescription(t, id)}</Text>
      {template.param === 'host' && (
        <TextInput
          label={t('monitors-template-host')}
          description={t('monitors-template-host-hint')}
          placeholder="intranet.example.com"
          value={host}
          onChange={(e) => {
            apply.reset();
            setHost(e.currentTarget.value);
          }}
          error={hostRefused ? t('monitors-invalid-target') : undefined}
        />
      )}
      <List size="sm" spacing={2}>
        {template.monitors.map((m, i) => {
          const config = withHost(m.config, host);
          return (
            <List.Item key={i}>
              {autoName(t, config)} · {kindLabel(t, config)} · {intervalText(t, m.intervalMs)}
            </List.Item>
          );
        })}
      </List>
      {template.missing.map((m) => (
        <Text key={m} size="xs" c="dimmed">
          {missingText(t, m)}
        </Text>
      ))}
      <Text size="xs" c="dimmed">
        {t('monitors-template-existing')}
      </Text>
      {apply.isError && !hostRefused && (
        <Alert color="red" variant="light" p="xs">
          {errorText(t, apply.error)}
        </Alert>
      )}
      {added && (
        <Alert color={added.length > 0 ? 'green' : 'gray'} variant="light" p="xs">
          {added.length > 0
            ? t('monitors-template-added', { count: added.length })
            : t('monitors-template-nothing')}
        </Alert>
      )}
      <Group justify="flex-end">
        <Button variant="default" onClick={onClose}>
          {added ? t('monitors-close') : t('monitors-cancel')}
        </Button>
        {!added && (
          <Button
            loading={apply.isPending}
            disabled={template.param === 'host' && host.trim() === ''}
            onClick={() => apply.mutate({ id, param: template.param ? host : null })}
          >
            {t('monitors-template-apply')}
          </Button>
        )}
      </Group>
    </Stack>
  );
}

export function TemplateModal({ id, onClose }: { id: TemplateId | null; onClose: () => void }) {
  const t = useT();
  return (
    <Modal opened={id !== null} onClose={onClose} title={id ? templateName(t, id) : ''} size="lg">
      {id && <TemplateBody key={id} id={id} onClose={onClose} />}
    </Modal>
  );
}
