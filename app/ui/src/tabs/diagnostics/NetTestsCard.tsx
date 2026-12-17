// The network tests of the Full diagnostics (S21 part 2, ADR 026; DESIGN §7 C5–C7, D7, D9,
// F5–F7, G4): what the router said about itself and how the services answered. The findings
// explain what this means; the card shows what was measured. Red only where the finding is a
// problem (a rejected certificate, a stalled download, a login page, IPv6 carrying nothing);
// filters that are notes (QUIC, ports) stay neutral; "not tested" is a dash (§5.3).
import { Badge, Paper, Stack, Table, Text, Title } from '@mantine/core';
import type { ReactNode } from 'react';
import { useT } from '../../i18n';
import type { NetRouterView, NetTests } from './types';

type T = ReturnType<typeof useT>;

function Good({ children }: { children: ReactNode }) {
  return (
    <Badge color="teal" variant="light" tt="none">
      {children}
    </Badge>
  );
}

function Bad({ children }: { children: ReactNode }) {
  return (
    <Badge color="red" variant="light" tt="none">
      {children}
    </Badge>
  );
}

function Neutral({ children }: { children: ReactNode }) {
  return (
    <Badge color="gray" variant="light" tt="none">
      {children}
    </Badge>
  );
}

function Plain({ children }: { children: ReactNode }) {
  return <Text size="sm">{children}</Text>;
}

function Dash() {
  const t = useT();
  return <Text c="dimmed">{t('diagnostics-net-not-tested')}</Text>;
}

function uptimeText(t: T, seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  if (hours < 24) return t('diagnostics-net-uptime-hours', { hours });
  return t('diagnostics-net-uptime-days', { days: Math.floor(hours / 24), hours: hours % 24 });
}

function wanText(t: T, wan: NetRouterView['wan']): string | null {
  switch (wan) {
    case 'public':
      return t('diagnostics-net-wan-public');
    case 'shared':
      return t('diagnostics-net-wan-shared');
    case 'private':
      return t('diagnostics-net-wan-private');
    case null:
      return null;
  }
}

function RouterCell({ router }: { router: NetRouterView }) {
  const t = useT();
  const protocols = [router.upnp && 'UPnP', router.natpmp && 'NAT-PMP', router.pcp && 'PCP'].filter(
    (p): p is string => typeof p === 'string',
  );
  if (protocols.length === 0) {
    return <Plain>{t('diagnostics-net-router-silent')}</Plain>;
  }
  const wan = wanText(t, router.wan);
  return (
    <Stack gap={2}>
      <Plain>{router.model ?? t('diagnostics-net-router-unnamed')}</Plain>
      <Text size="xs" c="dimmed">
        {t('diagnostics-net-router-protocols', { protocols: protocols.join(', ') })}
      </Text>
      {wan && <Text size="sm">{wan}</Text>}
      {router.uptimeS !== null && <Text size="sm">{uptimeText(t, router.uptimeS)}</Text>}
    </Stack>
  );
}

interface Row {
  key: string;
  test: string;
  /** What the test ran against (a URL, an address), if any. */
  target?: string;
  result: ReactNode;
}

function rows(t: T, net: NetTests): Row[] {
  const out: Row[] = [];
  out.push({
    key: 'router',
    test: t('diagnostics-net-router'),
    result: net.router ? <RouterCell router={net.router} /> : <Dash />,
  });
  out.push({
    key: 'captive',
    test: t('diagnostics-net-captive'),
    result:
      net.captive === 'open' ? (
        <Good>{t('diagnostics-net-captive-open')}</Good>
      ) : net.captive === 'portal' ? (
        <Bad>{t('diagnostics-net-captive-portal')}</Bad>
      ) : (
        <Dash />
      ),
  });
  for (const h of net.https) {
    out.push({
      key: `https-${h.url}`,
      test: t('diagnostics-net-https'),
      target: h.url,
      result: h.ok ? (
        <Good>{t('diagnostics-net-ms', { ms: h.totalMs })}</Good>
      ) : h.certificateRejected ? (
        <Bad>{t('diagnostics-net-https-certificate')}</Bad>
      ) : (
        <Neutral>{t('diagnostics-net-failed')}</Neutral>
      ),
    });
  }
  out.push({
    key: 'large',
    test: t('diagnostics-net-large'),
    result:
      net.largeTransfer === 'ok' ? (
        <Good>{t('diagnostics-net-large-ok')}</Good>
      ) : net.largeTransfer === 'stalled' ? (
        <Bad>{t('diagnostics-net-large-stalled')}</Bad>
      ) : (
        <Dash />
      ),
  });
  out.push({
    key: 'ipv6',
    test: t('diagnostics-net-ipv6'),
    result: ipv6Cell(t, net),
  });
  for (const q of net.quic) {
    out.push({
      key: `quic-${q.target}`,
      test: t('diagnostics-net-quic'),
      target: q.target,
      result: q.ok ? (
        <Good>
          {q.handshakeMs === null
            ? t('diagnostics-net-works')
            : t('diagnostics-net-ms', { ms: q.handshakeMs })}
        </Good>
      ) : (
        <Neutral>{t('diagnostics-net-no-answer')}</Neutral>
      ),
    });
  }
  for (const p of net.ports) {
    out.push({
      key: `port-${p.target}`,
      test: t('diagnostics-net-port'),
      target: p.target,
      result:
        p.state === 'open' ? (
          <Good>{t('diagnostics-net-port-open')}</Good>
        ) : p.state === 'closed' ? (
          <Plain>{t('diagnostics-net-port-closed')}</Plain>
        ) : p.state === 'filtered' ? (
          <Neutral>{t('diagnostics-net-no-answer')}</Neutral>
        ) : (
          <Dash />
        ),
    });
  }
  return out;
}

function ipv6Cell(t: T, net: NetTests): ReactNode {
  if (net.ipv6Route === false) return <Plain>{t('diagnostics-net-ipv6-no-route')}</Plain>;
  const f = net.ipv6;
  if (!f || f.sent === 0) return <Dash />;
  const v4 =
    f.v4Ms === null
      ? t('diagnostics-net-ipv6-family', { family: 'IPv4', answered: f.v4Answered, sent: f.sent })
      : t('diagnostics-net-ipv6-family-ms', {
          family: 'IPv4',
          answered: f.v4Answered,
          sent: f.sent,
          ms: f.v4Ms,
        });
  const v6 =
    f.v6Ms === null
      ? t('diagnostics-net-ipv6-family', { family: 'IPv6', answered: f.v6Answered, sent: f.sent })
      : t('diagnostics-net-ipv6-family-ms', {
          family: 'IPv6',
          answered: f.v6Answered,
          sent: f.sent,
          ms: f.v6Ms,
        });
  return (
    <Stack gap={2}>
      <Plain>{v4}</Plain>
      {f.v6Answered === 0 && f.v4Answered > 0 ? <Bad>{v6}</Bad> : <Plain>{v6}</Plain>}
    </Stack>
  );
}

export function NetTestsCard({ netTests }: { netTests: NetTests }) {
  const t = useT();
  return (
    <Paper withBorder p="md" id="diagnostics-section-net">
      <Stack gap="sm">
        <Title order={3} size="h4">
          {t('diagnostics-net-title')}
        </Title>
        <Table.ScrollContainer minWidth={420}>
          <Table aria-label={t('diagnostics-net-title')} verticalSpacing={4}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('diagnostics-net-test')}</Table.Th>
                <Table.Th>{t('diagnostics-net-result')}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows(t, netTests).map((row) => (
                <Table.Tr key={row.key}>
                  <Table.Td>
                    <Text size="sm">{row.test}</Text>
                    {row.target && (
                      <Text size="xs" c="dimmed" ff="monospace">
                        {row.target}
                      </Text>
                    )}
                  </Table.Td>
                  <Table.Td>{row.result}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Stack>
    </Paper>
  );
}
