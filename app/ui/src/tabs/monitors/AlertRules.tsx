import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Checkbox,
  Group,
  NumberInput,
  Select,
  Stack,
  Text,
} from '@mantine/core';
import { IconPencil, IconPlus, IconTrash } from '@tabler/icons-react';
import { useState } from 'react';
import { errorText } from '../../api';
import { useFormatDateTime, useT } from '../../i18n';
import { isActive, metricText, metricUnit, PHASE_COLORS, phaseText, ruleSummary } from './format';
import { useAlertRules, useDeleteAlertRule, useSaveAlertRule } from './queries';
import {
  alertMetrics,
  type AlertMetric,
  type AlertRuleInput,
  type AlertRuleView,
  type MonitorKind,
  type MonitorView,
} from './types';

/**
 * Mockup 03's rule: timeouts and errors above 5 % for 3 minutes, a notification. For a Wi-Fi
 * monitor, DESIGN §10.3's "RSSI < −75 dBm".
 */
export function defaultRule(monitorId: number, kind: MonitorKind = 'icmp'): AlertRuleInput {
  const metric = alertMetrics(kind)[0]!;
  return {
    id: null,
    monitorId,
    metric,
    threshold: thresholdFor(metric),
    triggerMin: 3,
    clearMin: 5,
    notify: true,
    diagnose: false,
    enabled: true,
  };
}

/** A sensible threshold when the metric changes. */
function thresholdFor(metric: AlertMetric): number {
  switch (metric) {
    case 'failures':
      return 5;
    case 'latency-p50':
      return 100;
    case 'latency-p95':
      return 200;
    case 'signal-p50':
      return -75;
  }
}

function RuleForm({
  initial,
  kind,
  onDone,
}: {
  initial: AlertRuleInput;
  kind: MonitorKind;
  onDone: () => void;
}) {
  const t = useT();
  const save = useSaveAlertRule();
  const [rule, setRule] = useState(initial);
  const set = (patch: Partial<AlertRuleInput>) => setRule((r) => ({ ...r, ...patch }));
  const field = (save.error as { code?: string; detail?: string } | null)?.detail;
  return (
    <Stack
      gap={6}
      p="xs"
      style={{ border: '1px solid var(--mantine-color-default-border)', borderRadius: 6 }}
    >
      <Group gap="xs" align="flex-end" wrap="wrap">
        <Select
          label={t('monitors-alert-field-metric')}
          data={alertMetrics(kind).map((m) => ({ value: m, label: metricText(t, m) }))}
          value={rule.metric}
          onChange={(v) =>
            v && set({ metric: v as AlertMetric, threshold: thresholdFor(v as AlertMetric) })
          }
          allowDeselect={false}
          w={220}
          size="xs"
        />
        <NumberInput
          label={t('monitors-alert-field-threshold', { unit: metricUnit(t, rule.metric) })}
          value={rule.threshold}
          onChange={(v) => set({ threshold: typeof v === 'number' ? v : Number(v) })}
          min={rule.metric === 'signal-p50' ? -120 : 0}
          max={rule.metric === 'failures' ? 99 : rule.metric === 'signal-p50' ? -1 : 59_999}
          decimalScale={1}
          w={110}
          size="xs"
          error={field === 'threshold' ? t('monitors-alert-invalid-threshold') : undefined}
        />
        <NumberInput
          label={t('monitors-alert-field-trigger')}
          value={rule.triggerMin}
          onChange={(v) => set({ triggerMin: Number(v) || 0 })}
          min={1}
          max={120}
          allowDecimal={false}
          w={110}
          size="xs"
          error={field === 'minutes' ? t('monitors-alert-invalid-minutes') : undefined}
        />
        <NumberInput
          label={t('monitors-alert-field-clear')}
          value={rule.clearMin}
          onChange={(v) => set({ clearMin: Number(v) || 0 })}
          min={1}
          max={120}
          allowDecimal={false}
          w={110}
          size="xs"
        />
      </Group>
      <Group gap="md">
        <Checkbox
          size="xs"
          label={t('monitors-alert-field-notify')}
          checked={rule.notify}
          onChange={(e) => set({ notify: e.currentTarget.checked })}
        />
        <Checkbox
          size="xs"
          label={t('monitors-alert-field-diagnose')}
          checked={rule.diagnose}
          onChange={(e) => set({ diagnose: e.currentTarget.checked })}
        />
      </Group>
      <Text size="xs" c="dimmed">
        {t('monitors-alert-hysteresis-hint', { trigger: rule.triggerMin, clear: rule.clearMin })}
      </Text>
      {save.isError && !field && (
        <Alert color="red" variant="light" p="xs">
          {errorText(t, save.error)}
        </Alert>
      )}
      <Group gap="xs">
        <Button
          size="xs"
          loading={save.isPending}
          onClick={() => save.mutate(rule, { onSuccess: onDone })}
        >
          {t('monitors-alert-save')}
        </Button>
        <Button size="xs" variant="default" onClick={onDone}>
          {t('monitors-cancel')}
        </Button>
      </Group>
    </Stack>
  );
}

function toInput(rule: AlertRuleView): AlertRuleInput {
  const { id, monitorId, metric, threshold, triggerMin, clearMin, notify, diagnose, enabled } =
    rule;
  return { id, monitorId, metric, threshold, triggerMin, clearMin, notify, diagnose, enabled };
}

/** The alert rules of a monitor, in its editor (mockup 03's "Alert" row; DESIGN §10.3). */
export function AlertRules({ monitor }: { monitor: MonitorView | null }) {
  const t = useT();
  const formatTime = useFormatDateTime();
  const rules = useAlertRules();
  const remove = useDeleteAlertRule();
  const [editing, setEditing] = useState<AlertRuleInput | null>(null);
  if (!monitor) {
    return (
      <Text size="xs" c="dimmed">
        {t('monitors-alert-save-first')}
      </Text>
    );
  }
  const own = (rules.data ?? []).filter((r) => r.monitorId === monitor.id);
  return (
    <Stack gap={6}>
      <Group justify="space-between">
        <Text size="sm" fw={600}>
          {t('monitors-alert-title')}
        </Text>
        {!editing && (
          <Button
            size="compact-xs"
            variant="subtle"
            leftSection={<IconPlus size={12} />}
            onClick={() => setEditing(defaultRule(monitor.id, monitor.kind))}
          >
            {t('monitors-alert-add')}
          </Button>
        )}
      </Group>
      {own.length === 0 && !editing && (
        <Text size="xs" c="dimmed">
          {t('monitors-alert-none')}
        </Text>
      )}
      {own.map((rule) =>
        editing?.id === rule.id ? (
          <RuleForm
            key={rule.id}
            initial={editing}
            kind={monitor.kind}
            onDone={() => setEditing(null)}
          />
        ) : (
          <Group key={rule.id} justify="space-between" wrap="nowrap" gap="xs">
            <Stack gap={0} style={{ flex: 1, minWidth: 0 }}>
              <Text size="xs">{ruleSummary(t, rule)}</Text>
              {isActive(rule.phase) && rule.since !== null && (
                <Text size="xs" c="red">
                  {t('monitors-alert-active-since', { time: formatTime(rule.since) })}
                </Text>
              )}
            </Stack>
            <Group gap={4} wrap="nowrap" style={{ flexShrink: 0 }}>
              <Badge size="xs" variant="light" color={PHASE_COLORS[rule.phase]}>
                {phaseText(t, rule.phase)}
              </Badge>
              <ActionIcon
                size="sm"
                variant="subtle"
                aria-label={t('monitors-alert-edit')}
                onClick={() => setEditing(toInput(rule))}
              >
                <IconPencil size={14} />
              </ActionIcon>
              <ActionIcon
                size="sm"
                variant="subtle"
                color="red"
                aria-label={t('monitors-alert-delete')}
                loading={remove.isPending && remove.variables === rule.id}
                onClick={() => remove.mutate(rule.id)}
              >
                <IconTrash size={14} />
              </ActionIcon>
            </Group>
          </Group>
        ),
      )}
      {editing?.id === null && (
        <RuleForm initial={editing} kind={monitor.kind} onDone={() => setEditing(null)} />
      )}
    </Stack>
  );
}
