import {
  Alert,
  Autocomplete,
  Badge,
  Group,
  NumberInput,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import { useT } from '../../i18n';
import { ms, num, statusText } from './format';
import { useDnsServers } from './queries';
import { useToolsStore } from './store';
import { ToolFrame } from './ToolFrame';
import type { DnsProtocol, DnsRecordType, DnsResult, RecordView } from './types';

const RECORD_TYPES: DnsRecordType[] = [
  'A',
  'AAAA',
  'CNAME',
  'MX',
  'NS',
  'PTR',
  'SOA',
  'TXT',
  'DNSKEY',
];
const ENCRYPTED: DnsProtocol[] = ['dot', 'doh', 'doq'];
/** Public resolvers offered next to the system's (the same as the Quick scan's, ADR 013). */
const PUBLIC_SERVERS = ['1.1.1.1', '8.8.8.8', '9.9.9.9'];

function Records({ title, records }: { title: string; records: RecordView[] }) {
  const t = useT();
  if (records.length === 0) return null;
  return (
    <Stack gap={4}>
      <Text size="sm" fw={500}>
        {title}
      </Text>
      <Table striped aria-label={title} fz="sm">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t('tools-col-name')}</Table.Th>
            <Table.Th>{t('tools-col-ttl-seconds')}</Table.Th>
            <Table.Th>{t('tools-col-type')}</Table.Th>
            <Table.Th>{t('tools-col-data')}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {records.map((r, i) => (
            <Table.Tr key={i}>
              <Table.Td>{r.name}</Table.Td>
              <Table.Td>{r.ttl}</Table.Td>
              <Table.Td>{r.recordType}</Table.Td>
              <Table.Td style={{ wordBreak: 'break-all' }}>{r.data}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Stack>
  );
}

function DnsAnswer({ result }: { result: DnsResult }) {
  const t = useT();
  if (result.status !== 'ok') {
    return (
      <Alert color="orange" variant="light">
        <Stack gap={4}>
          <Text size="sm">{statusText(t, result)}</Text>
          {result.errorDetail && (
            <Text size="xs" c="dimmed" style={{ wordBreak: 'break-word' }}>
              {result.errorDetail}
            </Text>
          )}
        </Stack>
      </Alert>
    );
  }
  const flags: [boolean, string][] = [
    [result.flags.authoritative, t('tools-dns-flag-aa')],
    [result.flags.truncated, t('tools-dns-flag-tc')],
    [result.flags.recursionDesired, t('tools-dns-flag-rd')],
    [result.flags.recursionAvailable, t('tools-dns-flag-ra')],
    [result.flags.authenticData, t('tools-dns-flag-ad')],
    [result.flags.checkingDisabled, t('tools-dns-flag-cd')],
  ];
  const empty = result.answers.length + result.authority.length + result.additional.length === 0;
  return (
    <Stack gap="sm">
      <Group gap="lg">
        <div>
          <Text size="xs" c="dimmed">
            {t('tools-dns-rcode')}
          </Text>
          <Text size="sm" fw={500}>
            {result.rcodeName ?? t('tools-none')}
          </Text>
        </div>
        <div>
          <Text size="xs" c="dimmed">
            {t('tools-dns-time')}
          </Text>
          <Text size="sm" fw={500}>
            {ms(t, result.rttMs)}
          </Text>
        </div>
        {result.connectMs !== null && (
          <div>
            <Text size="xs" c="dimmed">
              {t('tools-dns-connect')}
            </Text>
            <Text size="sm" fw={500}>
              {ms(t, result.connectMs)}
            </Text>
          </div>
        )}
        {result.handshakeMs !== null && (
          <div>
            <Text size="xs" c="dimmed">
              {t('tools-dns-handshake')}
            </Text>
            <Text size="sm" fw={500}>
              {ms(t, result.handshakeMs)}
            </Text>
          </div>
        )}
        {result.tlsVersion !== null && (
          <div>
            <Text size="xs" c="dimmed">
              {t('tools-dns-tls')}
            </Text>
            <Text size="sm" fw={500}>
              {[result.tlsVersion, result.tlsCipher].filter(Boolean).join(' · ')}
            </Text>
          </div>
        )}
        <div>
          <Text size="xs" c="dimmed">
            {t('tools-dns-size')}
          </Text>
          <Text size="sm" fw={500}>
            {t('tools-bytes', { bytes: result.bytes })}
          </Text>
        </div>
        <div>
          <Text size="xs" c="dimmed">
            {t('tools-dns-flags')}
          </Text>
          <Group gap={4}>
            {flags
              .filter(([on]) => on)
              .map(([, label]) => (
                <Badge key={label} size="sm" variant="light" color="gray">
                  {label}
                </Badge>
              ))}
          </Group>
        </div>
      </Group>
      {result.flags.truncated && result.protocol === 'udp' && (
        <Alert color="yellow" variant="light">
          {t('tools-dns-truncated')}
        </Alert>
      )}
      {empty && <Text size="sm">{t('tools-dns-no-records')}</Text>}
      <Records title={t('tools-dns-answers')} records={result.answers} />
      <Records title={t('tools-dns-authority')} records={result.authority} />
      <Records title={t('tools-dns-additional')} records={result.additional} />
    </Stack>
  );
}

export function DnsTool() {
  const t = useT();
  const form = useToolsStore((s) => s.forms.dns);
  const edit = useToolsStore((s) => s.edit);
  const system = useDnsServers().data ?? [];
  const servers = [
    ...system.map((address) => ({ value: address, label: t('tools-server-system', { address }) })),
    ...PUBLIC_SERVERS.filter((s) => !system.includes(s)).map((s) => ({ value: s, label: s })),
  ];
  return (
    <ToolFrame
      tool="dns"
      help={t('tools-dns-help')}
      result={(run) => run.result?.tool === 'dns' && <DnsAnswer result={run.result} />}
    >
      <TextInput
        label={t('tools-field-name')}
        placeholder={t('tools-field-name-placeholder')}
        value={form.name}
        onChange={(e) => edit('dns', { name: e.currentTarget.value })}
        required
        w={240}
      />
      <Select
        label={t('tools-field-record-type')}
        value={form.recordType}
        data={RECORD_TYPES}
        onChange={(v) => v && edit('dns', { recordType: v as DnsRecordType })}
        allowDeselect={false}
        w={100}
      />
      <Autocomplete
        label={t('tools-field-server')}
        placeholder={t('tools-field-server-placeholder')}
        value={form.server}
        data={servers.map((s) => s.value)}
        renderOption={({ option }) =>
          servers.find((s) => s.value === option.value)?.label ?? option.value
        }
        onChange={(server) => edit('dns', { server })}
        required
        w={220}
      />
      <Select
        label={t('tools-field-protocol')}
        value={form.protocol}
        data={[
          { value: 'udp', label: t('tools-protocol-udp') },
          { value: 'tcp', label: t('tools-protocol-tcp') },
          { value: 'dot', label: t('tools-protocol-dot') },
          { value: 'doh', label: t('tools-protocol-doh') },
          { value: 'doq', label: t('tools-protocol-doq') },
        ]}
        onChange={(v) => v && edit('dns', { protocol: v as DnsProtocol })}
        allowDeselect={false}
        w={150}
      />
      {ENCRYPTED.includes(form.protocol) && (
        <TextInput
          label={t('tools-field-tls-name')}
          description={t('tools-field-tls-name-help')}
          placeholder="dns.example.com"
          value={form.tlsName ?? ''}
          onChange={(e) => edit('dns', { tlsName: e.currentTarget.value })}
          w={220}
        />
      )}
      {form.protocol === 'doh' && (
        <TextInput
          label={t('tools-field-doh-path')}
          placeholder="/dns-query"
          value={form.dohPath ?? ''}
          onChange={(e) => edit('dns', { dohPath: e.currentTarget.value })}
          w={150}
        />
      )}
      <NumberInput
        label={t('tools-field-timeout')}
        value={form.timeoutMs}
        min={100}
        max={10000}
        step={100}
        onChange={(v) => edit('dns', { timeoutMs: num(v, form.timeoutMs) })}
        w={120}
      />
    </ToolFrame>
  );
}
