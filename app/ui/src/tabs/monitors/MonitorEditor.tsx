import {
  Alert,
  Button,
  Checkbox,
  Group,
  NumberInput,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useState } from 'react';
import { errorText, type CommandError } from '../../api';
import { useT } from '../../i18n';
import { AlertRules } from './AlertRules';
import {
  ENCRYPTED_DNS,
  type EditorForm,
  type FieldKey,
  fieldOfError,
  formFromMonitor,
  inputFromForm,
  newForm,
} from './editorForm';
import { kindOption, monitorName } from './format';
import { useDeleteMonitor, useRunNow, useSaveMonitor, useSetEnabled } from './queries';
import { useMonitorsStore } from './store';
import { MONITOR_KINDS, type DnsProtocol, type MonitorKind, type MonitorView } from './types';

type T = ReturnType<typeof useT>;

function fieldError(t: T, field: FieldKey): string {
  switch (field) {
    case 'target':
    case 'server':
      return t('monitors-invalid-target');
    case 'port':
      return t('monitors-invalid-port');
    case 'count':
      return t('monitors-invalid-count');
    case 'timeoutMs':
      return t('monitors-invalid-timeout');
    case 'dnsName':
      return t('monitors-invalid-name');
    case 'url':
      return t('monitors-invalid-url');
    case 'maxHops':
      return t('monitors-invalid-hops');
    case 'flows':
      return t('monitors-invalid-flows');
    case 'durationS':
      return t('monitors-invalid-duration');
    case 'interval':
      return t('monitors-invalid-interval');
  }
}

const RECORD_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'TXT', 'NS', 'SOA', 'PTR', 'SRV', 'CAA'];

/** The kind's fields. */
function KindFields({
  form,
  set,
  error,
}: {
  form: EditorForm;
  set: (patch: Partial<EditorForm>) => void;
  error: (field: FieldKey) => string | undefined;
}) {
  const t = useT();
  const number = (key: keyof EditorForm) => (v: string | number) =>
    set({ [key]: v === '' ? '' : Number(v) } as Partial<EditorForm>);
  const target = (
    <TextInput
      label={t('monitors-field-target')}
      description={t('monitors-field-target-hint')}
      value={form.target}
      onChange={(e) => set({ target: e.currentTarget.value })}
      error={error('target')}
    />
  );
  const timeout = (
    <NumberInput
      label={t('monitors-field-timeout')}
      placeholder={t('monitors-field-default')}
      value={form.timeoutMs}
      onChange={number('timeoutMs')}
      min={1}
      max={30_000}
      step={500}
      suffix=" ms"
      error={error('timeoutMs')}
    />
  );
  switch (form.kind) {
    case 'icmp':
      return (
        <>
          {target}
          <SimpleGrid cols={2}>
            <NumberInput
              label={t('monitors-field-count')}
              placeholder="1"
              value={form.count}
              onChange={number('count')}
              min={1}
              max={10}
              error={error('count')}
            />
            {timeout}
          </SimpleGrid>
        </>
      );
    case 'tcp':
      return (
        <>
          {target}
          <SimpleGrid cols={2}>
            <NumberInput
              label={t('monitors-field-port')}
              value={form.port}
              onChange={number('port')}
              min={1}
              max={65_535}
              error={error('port')}
            />
            {timeout}
          </SimpleGrid>
        </>
      );
    case 'dns':
      return (
        <>
          <TextInput
            label={t('monitors-field-dns-server')}
            description={t('monitors-field-dns-server-hint')}
            value={form.server}
            onChange={(e) => set({ server: e.currentTarget.value })}
            error={error('server')}
          />
          <SimpleGrid cols={2}>
            <TextInput
              label={t('monitors-field-dns-name')}
              value={form.dnsName}
              onChange={(e) => set({ dnsName: e.currentTarget.value })}
              error={error('dnsName')}
            />
            <Select
              label={t('monitors-field-record-type')}
              data={RECORD_TYPES}
              value={form.recordType}
              onChange={(v) => set({ recordType: v ?? 'A' })}
              allowDeselect={false}
            />
          </SimpleGrid>
          <Checkbox
            label={t('monitors-field-random-subdomain')}
            description={t('monitors-field-random-subdomain-hint')}
            checked={form.randomSubdomain}
            onChange={(e) => set({ randomSubdomain: e.currentTarget.checked })}
          />
          <SimpleGrid cols={2}>
            <Select
              label={t('monitors-field-dns-protocol')}
              data={[
                { value: 'udp', label: t('monitors-dns-protocol-udp') },
                { value: 'tcp', label: t('monitors-dns-protocol-tcp') },
                { value: 'dot', label: t('monitors-dns-protocol-dot') },
                { value: 'doh', label: t('monitors-dns-protocol-doh') },
                { value: 'doq', label: t('monitors-dns-protocol-doq') },
              ]}
              value={form.dnsProtocol}
              onChange={(v) => set({ dnsProtocol: (v ?? 'udp') as DnsProtocol })}
              allowDeselect={false}
            />
            {ENCRYPTED_DNS.includes(form.dnsProtocol) && (
              <TextInput
                label={t('monitors-field-tls-name')}
                description={t('monitors-field-tls-name-hint')}
                placeholder="dns.example.com"
                value={form.tlsName}
                onChange={(e) => set({ tlsName: e.currentTarget.value })}
              />
            )}
          </SimpleGrid>
          {form.dnsProtocol === 'doh' && (
            <TextInput
              label={t('monitors-field-doh-path')}
              placeholder="/dns-query"
              value={form.dohPath}
              onChange={(e) => set({ dohPath: e.currentTarget.value })}
            />
          )}
          {timeout}
        </>
      );
    case 'http':
      return (
        <>
          <TextInput
            label={t('monitors-field-url')}
            value={form.url}
            onChange={(e) => set({ url: e.currentTarget.value })}
            error={error('url')}
          />
          <SimpleGrid cols={2}>
            <NumberInput
              label={t('monitors-field-expect-status')}
              placeholder={t('monitors-field-expect-status-any')}
              value={form.expectStatus}
              onChange={number('expectStatus')}
              min={100}
              max={599}
            />
            {timeout}
          </SimpleGrid>
        </>
      );
    case 'mtr':
      return (
        <>
          {target}
          <NumberInput
            label={t('monitors-field-max-hops')}
            placeholder="30"
            value={form.maxHops}
            onChange={number('maxHops')}
            min={1}
            max={64}
            error={error('maxHops')}
          />
        </>
      );
    case 'flowTest':
      return (
        <>
          {target}
          <SimpleGrid cols={3}>
            <NumberInput
              label={t('monitors-field-flows')}
              placeholder="8"
              value={form.flows}
              onChange={number('flows')}
              min={2}
              error={error('flows')}
            />
            <NumberInput
              label={t('monitors-field-repetitions')}
              placeholder="5"
              value={form.repetitions}
              onChange={number('repetitions')}
              min={2}
            />
            <NumberInput
              label={t('monitors-field-flow-port')}
              placeholder={t('monitors-field-flow-port-icmp')}
              value={form.port}
              onChange={number('port')}
              min={1}
              max={65_535}
              error={error('port')}
            />
          </SimpleGrid>
        </>
      );
    case 'ntp':
      return (
        <TextInput
          label={t('monitors-field-ntp-server')}
          value={form.server}
          onChange={(e) => set({ server: e.currentTarget.value })}
          error={error('server')}
        />
      );
    case 'publicIp':
      return (
        <Text size="sm" c="dimmed">
          {t('monitors-field-public-ip-hint')}
        </Text>
      );
    case 'wifi':
      return (
        <Text size="sm" c="dimmed">
          {t('monitors-field-wifi-hint')}
        </Text>
      );
    case 'speed':
    case 'bufferbloat':
      return (
        <>
          <Text size="sm" c="dimmed">
            {t('monitors-field-load-hint')}
          </Text>
          <NumberInput
            label={t('monitors-field-load-duration')}
            placeholder={form.kind === 'speed' ? '10' : '5'}
            value={form.durationS}
            onChange={number('durationS')}
            min={3}
            max={15}
            suffix=" s"
            error={error('durationS')}
            w={200}
          />
        </>
      );
  }
}

/** The editor of one monitor, or of a new one (mockup 03, "Monitor settings"). */
function Editor({ monitor }: { monitor: MonitorView | null }) {
  const t = useT();
  const edit = useMonitorsStore((s) => s.edit);
  const select = useMonitorsStore((s) => s.select);
  const [form, setForm] = useState<EditorForm>(() =>
    monitor ? formFromMonitor(monitor) : newForm('icmp'),
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const save = useSaveMonitor();
  const setEnabled = useSetEnabled();
  const remove = useDeleteMonitor();
  const runNow = useRunNow();
  const set = (patch: Partial<EditorForm>) => {
    save.reset();
    setForm((f) => ({ ...f, ...patch }));
  };
  const failure = (save.error ?? setEnabled.error) as CommandError | null;
  const badField =
    failure?.code === 'monitor-invalid' ? fieldOfError(form.kind, failure.detail) : null;
  const error = (field: FieldKey) => (badField === field ? fieldError(t, field) : undefined);
  const generalError = failure && !badField ? errorText(t, failure) : null;

  const submit = () =>
    save.mutate(
      { id: monitor?.id ?? null, monitor: inputFromForm(form) },
      {
        onSuccess: (saved) => {
          select(saved.id);
        },
      },
    );

  const title = monitor
    ? t('monitors-editor-title', { name: monitorName(t, monitor) })
    : t('monitors-editor-new');

  return (
    <Paper withBorder radius="md" p="md">
      <Stack gap="sm">
        <Group justify="space-between">
          <Title order={4}>{title}</Title>
          {monitor && (
            <Switch
              label={t('monitors-field-enabled')}
              checked={monitor.enabled}
              disabled={setEnabled.isPending}
              onChange={(e) =>
                setEnabled.mutate({ id: monitor.id, enabled: e.currentTarget.checked })
              }
            />
          )}
        </Group>
        <SimpleGrid cols={2}>
          <Select
            label={t('monitors-field-type')}
            data={MONITOR_KINDS.map((k) => ({ value: k, label: kindOption(t, k) }))}
            value={form.kind}
            onChange={(v) => v && setForm({ ...newForm(v as MonitorKind), name: form.name })}
            disabled={monitor !== null}
            allowDeselect={false}
          />
          <TextInput
            label={t('monitors-field-name')}
            placeholder={t('monitors-field-name-automatic')}
            value={form.name}
            onChange={(e) => set({ name: e.currentTarget.value })}
            maxLength={100}
          />
        </SimpleGrid>
        <KindFields form={form} set={set} error={error} />
        <Group align="flex-end" gap="xs">
          <NumberInput
            label={t('monitors-field-interval')}
            value={form.interval}
            onChange={(v) => set({ interval: v === '' ? '' : Number(v) })}
            min={1}
            w={120}
            error={error('interval')}
          />
          <Select
            aria-label={t('monitors-field-interval-unit')}
            data={[
              { value: 's', label: t('monitors-unit-seconds') },
              { value: 'min', label: t('monitors-unit-minutes') },
              { value: 'h', label: t('monitors-unit-hours') },
            ]}
            value={form.unit}
            onChange={(v) => v && set({ unit: v as EditorForm['unit'] })}
            allowDeselect={false}
            w={110}
          />
          {!monitor && (
            <Switch
              label={t('monitors-field-start-now')}
              checked={form.enabled}
              onChange={(e) => set({ enabled: e.currentTarget.checked })}
              mb={8}
            />
          )}
        </Group>
        <Text size="xs" c="dimmed">
          {t('monitors-retention')}
        </Text>
        <AlertRules monitor={monitor} />
        {generalError && (
          <Alert color="red" variant="light" p="xs">
            {generalError}
          </Alert>
        )}
        <Group justify="space-between">
          <Group gap="xs">
            <Button size="xs" onClick={submit} loading={save.isPending}>
              {monitor ? t('monitors-save') : t('monitors-create')}
            </Button>
            {monitor ? (
              <Button
                size="xs"
                variant="default"
                onClick={() => setForm(formFromMonitor(monitor))}
                disabled={save.isPending}
              >
                {t('monitors-revert')}
              </Button>
            ) : (
              <Button size="xs" variant="default" onClick={() => edit({ mode: 'none' })}>
                {t('monitors-cancel')}
              </Button>
            )}
          </Group>
          {monitor && (
            <Group gap="xs">
              <Button
                size="xs"
                variant="light"
                disabled={!monitor.enabled}
                loading={runNow.isPending}
                onClick={() => runNow.mutate(monitor.id)}
              >
                {t('monitors-run-now')}
              </Button>
              <Button
                size="xs"
                color="red"
                variant={confirmDelete ? 'filled' : 'subtle'}
                loading={remove.isPending}
                onClick={() => {
                  if (!confirmDelete) {
                    setConfirmDelete(true);
                    return;
                  }
                  remove.mutate(monitor.id, { onSuccess: () => select(null) });
                }}
                onBlur={() => setConfirmDelete(false)}
              >
                {confirmDelete ? t('monitors-delete-confirm') : t('monitors-delete')}
              </Button>
            </Group>
          )}
        </Group>
      </Stack>
    </Paper>
  );
}

/** The editor of the selected monitor, of a new one, or nothing. */
export function MonitorEditor({ monitors }: { monitors: readonly MonitorView[] }) {
  const editing = useMonitorsStore((s) => s.editing);
  if (editing.mode === 'none') return null;
  if (editing.mode === 'new') return <Editor key="new" monitor={null} />;
  const monitor = monitors.find((m) => m.id === editing.id);
  if (!monitor) return null;
  // A new key after every save, so the form shows what was stored.
  return <Editor key={`${monitor.id}:${monitor.updated}`} monitor={monitor} />;
}
