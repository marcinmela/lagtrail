// The DNS tests of the Full diagnostics (S21, ADR 026; DESIGN §7 E2–E8): each resolver's
// transports, then what the other tests found on it. The findings explain what this means; the
// card shows what was measured. "Not tested" is shown as a dash, never as a failure (§5.3).
import { Badge, Group, Paper, Stack, Table, Text, Title } from '@mantine/core';
import { useT } from '../../i18n';
import type { DnsServerView, DnsTests, DnsTransport, DnsTransportView } from './types';

type T = ReturnType<typeof useT>;

const TRANSPORTS: DnsTransport[] = ['udp', 'tcp', 'dot', 'doh', 'doq'];

function transportName(t: T, transport: DnsTransport): string {
  switch (transport) {
    case 'udp':
      return t('diagnostics-dns-udp');
    case 'tcp':
      return t('diagnostics-dns-tcp');
    case 'dot':
      return t('diagnostics-dns-dot');
    case 'doh':
      return t('diagnostics-dns-doh');
    case 'doq':
      return t('diagnostics-dns-doq');
  }
}

function roleText(t: T, role: DnsServerView['role']): string {
  switch (role) {
    case 'system':
      return t('diagnostics-dns-role-system');
    case 'public':
      return t('diagnostics-dns-role-public');
    case 'router':
      return t('diagnostics-dns-role-router');
  }
}

function TransportCell({ result }: { result: DnsTransportView | undefined }) {
  const t = useT();
  if (!result) {
    return <Text c="dimmed">{t('diagnostics-dns-not-tested')}</Text>;
  }
  if (result.works === true) {
    return (
      <Badge color="teal" variant="light" tt="none">
        {result.rttMs === null
          ? t('diagnostics-dns-works')
          : t('diagnostics-dns-works-ms', { ms: result.rttMs })}
      </Badge>
    );
  }
  if (result.works === false) {
    return (
      <Badge color="red" variant="light" tt="none">
        {t('diagnostics-dns-fails')}
      </Badge>
    );
  }
  return (
    <Text size="sm">
      {result.attempts === 0
        ? t('diagnostics-dns-not-tested')
        : t('diagnostics-dns-mixed', { answered: result.answered, attempts: result.attempts })}
    </Text>
  );
}

function identityText(t: T, s: DnsServerView): string | null {
  switch (s.identity) {
    case 'same':
      return t('diagnostics-dns-identity-same');
    case 'different':
      return t('diagnostics-dns-identity-different');
    case 'plain_failed':
      return t('diagnostics-dns-identity-plain-failed');
    case 'undetermined':
    case null:
      return null;
  }
}

function dnssecText(t: T, s: DnsServerView): string | null {
  switch (s.dnssec) {
    case 'validating':
      return t('diagnostics-dns-dnssec-validating');
    case 'not_validating':
      return t('diagnostics-dns-dnssec-not-validating');
    case 'undetermined':
    case null:
      return null;
  }
}

function largeText(t: T, s: DnsServerView): string | null {
  switch (s.large) {
    case 'ok':
      return t('diagnostics-dns-large-ok');
    case 'udp_lost':
      return t('diagnostics-dns-large-udp-lost');
    case 'tcp_fallback_broken':
      return t('diagnostics-dns-large-tcp-broken');
    case 'undetermined':
    case null:
      return null;
  }
}

/** One line per test that measured something on `s`. */
function details(t: T, s: DnsServerView): string[] {
  const lines: string[] = [];
  if (s.cachedMs !== null && s.uncachedMs !== null) {
    lines.push(t('diagnostics-dns-cache', { cached: s.cachedMs, uncached: s.uncachedMs }));
  }
  if (s.late !== null && s.lateSent !== null) {
    lines.push(t('diagnostics-dns-late', { late: s.late, sent: s.lateSent }));
  }
  const identity = identityText(t, s);
  if (identity) lines.push(identity);
  if (s.nxdomainRewritten !== null && s.nxdomainQueries !== null) {
    lines.push(
      s.nxdomainRewritten === 0
        ? t('diagnostics-dns-nxdomain-kept')
        : t('diagnostics-dns-nxdomain-rewritten', {
            rewritten: s.nxdomainRewritten,
            queries: s.nxdomainQueries,
          }),
    );
  }
  for (const text of [dnssecText(t, s), largeText(t, s)]) {
    if (text) lines.push(text);
  }
  return lines;
}

export function DnsTestsCard({ dnsTests }: { dnsTests: DnsTests }) {
  const t = useT();
  return (
    <Paper withBorder p="md" id="diagnostics-section-dns">
      <Stack gap="sm">
        <Title order={3} size="h4">
          {t('diagnostics-dns-title')}
        </Title>
        <Table.ScrollContainer minWidth={520}>
          <Table aria-label={t('diagnostics-dns-title')} verticalSpacing={4}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('diagnostics-dns-server')}</Table.Th>
                {TRANSPORTS.map((transport) => (
                  <Table.Th key={transport}>{transportName(t, transport)}</Table.Th>
                ))}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {dnsTests.servers.map((s) => (
                <Table.Tr key={s.address}>
                  <Table.Td>
                    <Text size="sm" ff="monospace">
                      {s.address}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {roleText(t, s.role)}
                    </Text>
                  </Table.Td>
                  {TRANSPORTS.map((transport) => (
                    <Table.Td key={transport}>
                      <TransportCell result={s.transports.find((r) => r.transport === transport)} />
                    </Table.Td>
                  ))}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
        {dnsTests.servers.map((s) => {
          const lines = details(t, s);
          if (lines.length === 0) return null;
          return (
            <Stack key={s.address} gap={2} aria-label={s.address} role="list">
              <Group gap="xs">
                <Text size="sm" fw={600} ff="monospace">
                  {s.address}
                </Text>
              </Group>
              {lines.map((line) => (
                <Text key={line} size="sm" role="listitem">
                  {line}
                </Text>
              ))}
            </Stack>
          );
        })}
      </Stack>
    </Paper>
  );
}
