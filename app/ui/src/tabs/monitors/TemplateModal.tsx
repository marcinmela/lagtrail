import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Group,
  Modal,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { useState } from 'react';
import { errorText } from '../../api';
import { useT } from '../../i18n';
import {
  autoName,
  intervalText,
  kindLabel,
  missingText,
  monitorName,
  templateDescription,
  templateName,
} from './format';
import { useApplyTemplate, useTemplatePlan, useTemplates } from './queries';
import type { MonitorConfig, TemplateId, TemplatePlanItem } from './types';

/** `{host}` in a template's configuration, shown as the host typed so far. */
function withHost(config: MonitorConfig, host: string): MonitorConfig {
  const shown = host.trim() || 'example.com';
  return JSON.parse(JSON.stringify(config).replaceAll('{host}', shown)) as MonitorConfig;
}

/** The existing monitor runs at another interval or is off: the dialog asks what to do. */
function differs(item: TemplatePlanItem): boolean {
  const e = item.existing;
  return e !== null && (e.intervalMs !== item.intervalMs || !e.enabled);
}

/** One monitor of the template: new, already there, or there with other settings (a choice,
 *  "keep mine" by default). */
function PlanRow({
  item,
  checked,
  onChange,
}: {
  item: TemplatePlanItem;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const t = useT();
  const existing = item.existing;
  const name = existing ? monitorName(t, existing) : autoName(t, item.config);
  return (
    <Stack gap={2}>
      <Group gap="xs" wrap="nowrap">
        <Text size="sm">
          {name} · {kindLabel(t, item.config)} · {intervalText(t, item.intervalMs)}
        </Text>
        {existing && !differs(item) && (
          <Badge size="xs" variant="light" color="gray">
            {t('monitors-template-have')}
          </Badge>
        )}
      </Group>
      {existing && differs(item) && (
        <Stack gap={4} pl="md">
          <Text size="xs" c="dimmed">
            {t('monitors-template-yours', {
              interval: intervalText(t, existing.intervalMs),
              enabled: existing.enabled ? 'on' : 'off',
            })}
          </Text>
          <Checkbox
            size="xs"
            checked={checked}
            onChange={(e) => onChange(e.currentTarget.checked)}
            label={t('monitors-template-adopt', {
              interval: intervalText(t, item.intervalMs),
              enabled: existing.enabled ? 'on' : 'off',
            })}
          />
        </Stack>
      )}
    </Stack>
  );
}

/** What a template adds, its parameter, the monitors you already have, and "Add"
 *  (DESIGN §10.1, ADR 020). */
function TemplateBody({ id, onClose }: { id: TemplateId; onClose: () => void }) {
  const t = useT();
  const templates = useTemplates();
  const apply = useApplyTemplate();
  const [host, setHost] = useState('');
  const [update, setUpdate] = useState<ReadonlySet<number>>(new Set());
  const template = templates.data?.find((x) => x.id === id);
  const param = template?.param ? host.trim() : null;
  const plan = useTemplatePlan(
    id,
    param,
    template !== undefined && (param === null || param.includes('.')),
  );
  if (!template) return null;
  const result = apply.data;
  // The host was refused: shown at the field, not as a general error.
  const hostRefused =
    template.param === 'host' &&
    (apply.error as { code?: string } | null)?.code === 'monitor-invalid';
  // Until the plan is read (or while the host is incomplete), the template's own list.
  const items: TemplatePlanItem[] =
    plan.data ??
    template.monitors.map((m) => ({
      config: withHost(m.config, host),
      intervalMs: m.intervalMs,
      existing: null,
    }));
  // Only monitors still offered for a change are sent.
  const chosen = items
    .filter(differs)
    .map((item) => item.existing!.id)
    .filter((monitor) => update.has(monitor));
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
      <Stack gap={6}>
        {items.map((item, i) => (
          <PlanRow
            key={i}
            item={item}
            checked={item.existing !== null && update.has(item.existing.id)}
            onChange={(checked) => {
              apply.reset();
              const monitor = item.existing!.id;
              setUpdate((current) => {
                const next = new Set(current);
                if (checked) next.add(monitor);
                else next.delete(monitor);
                return next;
              });
            }}
          />
        ))}
      </Stack>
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
      {result && (
        <Alert
          color={result.created.length + result.updated.length > 0 ? 'green' : 'gray'}
          variant="light"
          p="xs"
        >
          {result.created.length > 0 && (
            <div>{t('monitors-template-added', { count: result.created.length })}</div>
          )}
          {result.updated.length > 0 && (
            <div>{t('monitors-template-updated', { count: result.updated.length })}</div>
          )}
          {result.created.length + result.updated.length === 0 && t('monitors-template-nothing')}
        </Alert>
      )}
      <Group justify="flex-end">
        <Button variant="default" onClick={onClose}>
          {result ? t('monitors-close') : t('monitors-cancel')}
        </Button>
        {!result && (
          <Button
            loading={apply.isPending}
            disabled={template.param === 'host' && host.trim() === ''}
            onClick={() =>
              apply.mutate({ id, param: template.param ? host : null, update: chosen })
            }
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
