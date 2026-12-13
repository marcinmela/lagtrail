import {
  Alert,
  Group,
  NumberInput,
  Progress,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import { useT } from '../../i18n';
import { httpErrorText, httpPhases, ms, num, phaseText } from './format';
import { useToolsStore } from './store';
import { ToolFrame } from './ToolFrame';
import type { HttpMethod, HttpView } from './types';

const PHASE_COLORS = ['grape', 'blue', 'cyan', 'teal', 'lime'];

function Timing({ http }: { http: HttpView }) {
  const t = useT();
  const phases = httpPhases(t, http);
  const total = Math.max(http.totalMs, 1);
  const rows: [string, string | null][] = [
    [
      t('tools-http-status'),
      http.status !== null ? `${http.version ?? ''} ${http.status}`.trim() : null,
    ],
    [
      t('tools-http-address'),
      http.address !== null
        ? http.address.includes(':')
          ? `[${http.address}]:${http.port}`
          : `${http.address}:${http.port}`
        : null,
    ],
    [t('tools-http-tls'), [http.tlsVersion, http.tlsCipher].filter(Boolean).join(' · ') || null],
    [t('tools-http-server'), http.server],
    [t('tools-http-location'), http.location],
    [t('tools-http-content-type'), http.contentType],
    [
      t('tools-http-body'),
      http.bodyTruncated
        ? t('tools-http-body-truncated', { bytes: http.bodyBytes })
        : http.status !== null
          ? t('tools-bytes', { bytes: http.bodyBytes })
          : null,
    ],
  ];
  return (
    <Stack gap="sm">
      {/* A request the user stopped is not a failure: the run's state already says so. */}
      {http.error && http.error.kind !== 'cancelled' && (
        <Alert color="orange" variant="light">
          {t('tools-http-failed', {
            phase: phaseText(t, http.error.phase),
            reason: httpErrorText(t, http.error.kind),
          })}
          {http.error.detail && (
            <Text size="xs" c="dimmed" mt={4}>
              {http.error.detail}
            </Text>
          )}
        </Alert>
      )}
      <Progress.Root size={20} aria-label={t('tools-http-total')}>
        {phases.map((phase, i) =>
          phase.ms !== null && phase.ms > 0 ? (
            <Progress.Section
              key={phase.label}
              value={(phase.ms / total) * 100}
              color={PHASE_COLORS[i]}
              title={`${phase.label}: ${ms(t, phase.ms)}`}
            />
          ) : null,
        )}
      </Progress.Root>
      <Table fz="sm" aria-label={t('tools-http')}>
        <Table.Tbody>
          {phases.map((phase, i) => (
            <Table.Tr key={phase.label}>
              <Table.Td>
                <Group gap={6}>
                  <span
                    style={{
                      display: 'inline-block',
                      width: 10,
                      height: 10,
                      borderRadius: 2,
                      background: `var(--mantine-color-${PHASE_COLORS[i]}-filled)`,
                    }}
                  />
                  {phase.label}
                </Group>
              </Table.Td>
              <Table.Td>{ms(t, phase.ms)}</Table.Td>
            </Table.Tr>
          ))}
          <Table.Tr>
            <Table.Td fw={500}>{t('tools-http-total')}</Table.Td>
            <Table.Td fw={500}>{ms(t, http.totalMs)}</Table.Td>
          </Table.Tr>
        </Table.Tbody>
      </Table>
      <Table fz="sm">
        <Table.Tbody>
          {rows
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <Table.Tr key={label}>
                <Table.Td c="dimmed" w={160}>
                  {label}
                </Table.Td>
                <Table.Td style={{ wordBreak: 'break-all' }}>{value}</Table.Td>
              </Table.Tr>
            ))}
        </Table.Tbody>
      </Table>
    </Stack>
  );
}

export function HttpTool() {
  const t = useT();
  const form = useToolsStore((s) => s.forms.http);
  const edit = useToolsStore((s) => s.edit);
  return (
    <ToolFrame
      tool="http"
      help={t('tools-http-help')}
      result={(run) => run.result?.tool === 'http' && <Timing http={run.result} />}
    >
      <TextInput
        label={t('tools-field-url')}
        placeholder={t('tools-field-url-placeholder')}
        value={form.url}
        onChange={(e) => edit('http', { url: e.currentTarget.value })}
        required
        w={360}
      />
      <Select
        label={t('tools-field-method')}
        value={form.method}
        data={[
          { value: 'get', label: 'GET' },
          { value: 'head', label: 'HEAD' },
        ]}
        onChange={(v) => v && edit('http', { method: v as HttpMethod })}
        allowDeselect={false}
        w={100}
      />
      <NumberInput
        label={t('tools-field-timeout')}
        value={form.timeoutMs}
        min={1000}
        max={60000}
        step={1000}
        onChange={(v) => edit('http', { timeoutMs: num(v, form.timeoutMs) })}
        w={120}
      />
    </ToolFrame>
  );
}
