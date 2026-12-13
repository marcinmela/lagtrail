import { Paper, SimpleGrid, Text } from '@mantine/core';
import { useT } from '../../i18n';
import { lossFraction, msText, percentText, timeoutFraction } from './format';
import type { PathNode, SeriesStats } from './types';

function Tile({
  label,
  value,
  note,
  color,
}: {
  label: string;
  value: string;
  note: string;
  color?: string;
}) {
  return (
    <Paper withBorder p="md" role="group" aria-label={label}>
      <Text size="sm" c="dimmed">
        {label}
      </Text>
      <Text fz={26} fw={700} c={color} mt={4}>
        {value}
      </Text>
      <Text size="xs" c="dimmed" mt={2}>
        {note}
      </Text>
    </Paper>
  );
}

/** Loss of 1 % or more is worth a colour, 5 % or more is a problem. */
function lossColor(fraction: number | null): string | undefined {
  if (fraction === null || fraction < 0.01) return undefined;
  return fraction < 0.05 ? 'orange' : 'red';
}

function stats(path: PathNode[], segment: 'internet' | 'dns'): SeriesStats | null {
  const node = path.find((n) => n.segment === segment);
  return node && (node.segment === 'internet' || node.segment === 'dns') ? node.stats : null;
}

/** The key figures of mockup 01, from the last scan. Availability needs monitoring (S15, S16). */
export function KpiTiles({ path }: { path: PathNode[] }) {
  const t = useT();
  const internet = stats(path, 'internet');
  const dns = stats(path, 'dns');
  const loss = lossFraction(internet);
  return (
    <SimpleGrid cols={{ base: 2, sm: 3, lg: 5 }}>
      <Tile
        label={t('overview-kpi-latency')}
        value={msText(t, internet?.medianMs)}
        note={t('overview-kpi-latency-note', { p95: msText(t, internet?.p95Ms) })}
      />
      <Tile
        label={t('overview-kpi-loss')}
        value={percentText(t, loss)}
        color={lossColor(loss)}
        note={
          internet
            ? t('overview-kpi-loss-note', { lost: internet.lost, sent: internet.sent })
            : t('overview-path-not-measured')
        }
      />
      <Tile
        label={t('overview-kpi-jitter')}
        value={msText(t, internet?.jitterMs)}
        note={t('overview-kpi-jitter-note')}
      />
      <Tile
        label={t('overview-kpi-dns')}
        value={msText(t, dns?.medianMs)}
        note={t('overview-kpi-dns-note', { timeouts: percentText(t, timeoutFraction(dns)) })}
      />
      <Tile
        label={t('overview-kpi-availability')}
        value={t('overview-no-value')}
        note={t('overview-kpi-availability-note')}
      />
    </SimpleGrid>
  );
}
