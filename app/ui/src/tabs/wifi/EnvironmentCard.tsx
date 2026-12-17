import {
  Alert,
  Button,
  Group,
  Paper,
  SegmentedControl,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { useMemo, useState } from 'react';
import { errorText } from '../../api';
import { useCaptureStore } from '../../components/export/captureStore';
import { MASKS } from '../../components/export/mask';
import { useFormatDateTime, useT } from '../../i18n';
import { channelOption } from './chartOptions';
import { EChart } from './EChart';
import { dbm } from './format';
import { useScan } from './queries';
import type { Band, WifiScan, WifiStatus } from './types';

const BANDS: Band[] = ['2.4 GHz', '5 GHz', '6 GHz'];

/** The bands a scan saw, in order. */
function bandsOf(scan: WifiScan): Band[] {
  return BANDS.filter((b) => scan.networks.some((n) => n.band === b));
}

/** The band to show: the user's choice, else the connection's, else the first one seen. */
function pickBand(bands: readonly Band[], chosen: Band | null, preferred: Band): Band | undefined {
  if (chosen && bands.includes(chosen)) return chosen;
  return bands.includes(preferred) ? preferred : bands[0];
}

/** The radio environment (B4): scanned only when the user asks. */
export function EnvironmentCard({ status }: { status: WifiStatus }) {
  const t = useT();
  const formatTime = useFormatDateTime();
  const scan = useScan();
  const masking = useCaptureStore((s) => s.masking);
  const data = scan.data;
  // A scan needs the radio on (connected or not).
  const canScan = status.state === 'associated' || status.state === 'not-associated';
  const preferred = status.connection?.band ?? '5 GHz';
  const [chosen, setChosen] = useState<Band | null>(null);
  const bands = BANDS.filter((b) => data?.networks.some((n) => n.band === b));
  const band = pickBand(bands, chosen, preferred);
  const option = useMemo(() => {
    const shownBand = data ? pickBand(bandsOf(data), chosen, preferred) : undefined;
    return data && shownBand
      ? channelOption(data.networks, shownBand, {
          hidden: t('wifi-hidden-network'),
          unit: t('wifi-chart-unit'),
          channel: t('wifi-chart-channel'),
          mask: masking ? () => MASKS.wifiName : null,
        })
      : null;
  }, [data, chosen, preferred, masking, t]);
  const shown = data?.networks.filter((n) => n.band === band) ?? [];
  return (
    <Paper withBorder radius="md" p="md">
      <Group justify="space-between" mb="xs">
        <Title order={3} size="h4">
          {t('wifi-environment-title')}
        </Title>
        <Button
          size="xs"
          variant="default"
          loading={scan.isPending}
          disabled={!canScan}
          onClick={() => scan.mutate()}
        >
          {data ? t('wifi-scan-again') : t('wifi-scan')}
        </Button>
      </Group>
      <Text size="sm" c="dimmed" mb="xs">
        {canScan ? t('wifi-scan-hint') : t('wifi-scan-unavailable')}
      </Text>
      {scan.isError && (
        <Text size="sm" c="red">
          {errorText(t, scan.error)}
        </Text>
      )}
      {data && (
        <Stack gap="sm">
          <Text size="xs" c="dimmed">
            {t('wifi-scan-time', { time: formatTime(data.scannedAt), count: data.networks.length })}
          </Text>
          {data.suggestion && data.current && (
            <Alert color="blue" variant="light" title={t('wifi-suggestion-title')}>
              {t('wifi-suggestion', {
                current: data.current.channel,
                currentNetworks: data.current.networks,
                currentLoad: Math.round(data.current.load * 10) / 10,
                channel: data.suggestion.channel,
                networks: data.suggestion.networks,
                load: Math.round(data.suggestion.load * 10) / 10,
              })}
            </Alert>
          )}
          {!data.suggestion && data.current && (
            <Text size="sm">
              {t('wifi-suggestion-none', {
                current: data.current.channel,
                currentNetworks: data.current.networks,
                currentLoad: Math.round(data.current.load * 10) / 10,
              })}
            </Text>
          )}
          {bands.length > 1 && band && (
            <SegmentedControl
              size="xs"
              value={band}
              onChange={(v) => setChosen(v as Band)}
              data={bands.map((b) => ({ value: b, label: b }))}
            />
          )}
          {option && <EChart option={option} height={240} label={t('wifi-environment-title')} />}
          <Table aria-label={t('wifi-networks-table')} verticalSpacing={4}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t('wifi-column-network')}</Table.Th>
                <Table.Th>{t('wifi-column-channel')}</Table.Th>
                <Table.Th>{t('wifi-column-width')}</Table.Th>
                <Table.Th>{t('wifi-column-signal')}</Table.Th>
                <Table.Th>{t('wifi-column-access-point')}</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {shown.map((n, i) => (
                <Table.Tr key={`${n.bssid ?? i}:${n.channel}`} fw={n.current ? 600 : undefined}>
                  <Table.Td>
                    {n.ssid === null ? (
                      t('wifi-hidden-network')
                    ) : (
                      <span data-mask="wifi-name">{n.ssid}</span>
                    )}
                    {n.current && ` · ${t('wifi-current')}`}
                  </Table.Td>
                  <Table.Td>{n.channel ?? '—'}</Table.Td>
                  <Table.Td>
                    {n.channelWidthMhz === null ? '—' : t('wifi-mhz', { value: n.channelWidthMhz })}
                  </Table.Td>
                  <Table.Td>{dbm(t, n.rssiDbm)}</Table.Td>
                  <Table.Td>{n.bssid ?? t('wifi-hidden')}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Stack>
      )}
    </Paper>
  );
}
