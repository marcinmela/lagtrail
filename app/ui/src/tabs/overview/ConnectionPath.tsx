import { Box, Group, Paper, SimpleGrid, Text, Title, UnstyledButton } from '@mantine/core';
import { IconChevronRight } from '@tabler/icons-react';
import { useT } from '../../i18n';
import { useShellStore } from '../../state/shellStore';
import { duplexText, kindText, speedText } from '../connection/format';
import {
  HEALTH_COLORS,
  healthText,
  lossFraction,
  msText,
  osText,
  percentText,
  skipText,
  timeoutFraction,
} from './format';
import type { PathNode } from './types';

type T = ReturnType<typeof useT>;

interface NodeText {
  title: string;
  main: string;
  detail: string;
  /** The tab with the details. */
  tab: 'connection' | 'diagnostics';
}

/** The title and two lines of one box (mockup 01). */
export function nodeText(t: T, node: PathNode): NodeText {
  const none = t('overview-no-value');
  switch (node.segment) {
    case 'computer':
      return {
        title: t('overview-path-computer'),
        main: [osText(t, node.os), node.osVersion].filter(Boolean).join(' '),
        detail:
          node.watchdogOverruns === null
            ? t('overview-path-not-measured')
            : t('overview-path-stalls', { count: node.watchdogOverruns }),
        tab: 'connection',
      };
    case 'connection': {
      const main = node.kind
        ? [kindText(t, node.kind), node.speedBps ? speedText(t, node.speedBps) : null]
            .filter(Boolean)
            .join(' ')
        : t('overview-path-offline');
      const detail = [
        node.errors === null ? null : t('overview-path-errors', { count: node.errors }),
        node.duplex ? duplexText(t, node.duplex) : null,
      ].filter(Boolean);
      return {
        title: t('overview-path-connection'),
        main,
        detail: detail.length > 0 ? detail.join(' · ') : (node.interface ?? none),
        tab: 'connection',
      };
    }
    case 'router':
      return {
        title: t('overview-path-router'),
        main: node.gateway ?? t('overview-path-no-gateway'),
        detail: node.stats
          ? t('overview-path-latency-loss', {
              latency: msText(t, node.stats.medianMs),
              loss: percentText(t, lossFraction(node.stats)),
            })
          : node.skipped
            ? skipText(t, node.skipped)
            : t('overview-path-not-measured'),
        tab: 'connection',
      };
    case 'isp':
      return {
        title: t('overview-path-isp'),
        main: node.hop ?? none,
        detail:
          [
            node.hopRttMs === null ? null : msText(t, node.hopRttMs),
            node.asn === null ? null : t('overview-as', { asn: String(node.asn) }),
          ]
            .filter(Boolean)
            .join(' · ') || t('overview-path-not-measured'),
        tab: 'diagnostics',
      };
    case 'internet':
      return {
        title: t('overview-path-internet'),
        main: t('overview-path-targets', { count: node.targets }),
        detail: node.stats
          ? t('overview-path-latency-loss', {
              latency: msText(t, node.stats.medianMs),
              loss: percentText(t, lossFraction(node.stats)),
            })
          : t('overview-path-not-measured'),
        tab: 'diagnostics',
      };
    case 'dns':
      return {
        title: t('overview-path-dns'),
        main: node.servers.length > 0 ? node.servers.slice(0, 2).join(' / ') : none,
        detail: node.stats
          ? t('overview-path-latency-timeouts', {
              latency: msText(t, node.stats.medianMs),
              timeouts: percentText(t, timeoutFraction(node.stats)),
            })
          : t('overview-path-not-measured'),
        tab: 'connection',
      };
  }
}

function PathBox({ node }: { node: PathNode }) {
  const t = useT();
  const navigate = useShellStore((s) => s.navigate);
  const text = nodeText(t, node);
  return (
    <UnstyledButton
      onClick={() => navigate(text.tab)}
      aria-label={`${text.title}: ${healthText(t, node.health)}`}
      style={{ flex: 1, minWidth: 0 }}
    >
      <Paper withBorder p="sm" bg="var(--mantine-color-default-hover)" h="100%">
        <Group gap={8} wrap="nowrap">
          <Box
            w={12}
            h={12}
            style={{ borderRadius: '50%', flexShrink: 0 }}
            bg={`var(--mantine-color-${HEALTH_COLORS[node.health]}-6)`}
            title={healthText(t, node.health)}
          />
          <Text fw={650} size="sm" truncate>
            {text.title}
          </Text>
        </Group>
        <Text size="sm" mt={8} truncate title={text.main}>
          {text.main}
        </Text>
        <Text size="xs" c="dimmed" mt={4} truncate title={text.detail}>
          {text.detail}
        </Text>
      </Paper>
    </UnstyledButton>
  );
}

/** Computer → connection → router → ISP → internet → DNS, coloured by the last scan. */
export function ConnectionPath({ path }: { path: PathNode[] }) {
  const t = useT();
  return (
    <Paper withBorder p="md">
      <Group justify="space-between" mb="sm">
        <Title order={3} size="h5">
          {t('overview-path-title')}
        </Title>
        <Text size="xs" c="dimmed">
          {t('overview-path-hint')}
        </Text>
      </Group>
      <SimpleGrid cols={{ base: 2, md: 6 }} spacing={0} verticalSpacing="sm">
        {path.map((node, i) => (
          <Group key={node.segment} gap={0} wrap="nowrap" align="stretch">
            <PathBox node={node} />
            {i < path.length - 1 && (
              <Box c="dimmed" style={{ alignSelf: 'center' }} aria-hidden>
                <IconChevronRight size={18} />
              </Box>
            )}
          </Group>
        ))}
      </SimpleGrid>
    </Paper>
  );
}
