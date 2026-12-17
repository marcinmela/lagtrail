import { Alert, Badge, Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { errorText, type SettingsPane } from '../../api';
import { useT, useTAttr } from '../../i18n';
import { useOpenSettings, useRequestLocation } from '../../state/queries';
import { Facts } from '../connection/Facts';
import {
  channelText,
  dbm,
  QUALITY_COLORS,
  qualityText,
  securityText,
  standardText,
  stateText,
} from './format';
import { wifiKeys } from './queries';
import type { WifiStatus } from './types';

/** The fix a Location notice offers: the system prompt, or the settings pane. */
function noticeAction(id: string): { pane: SettingsPane } | { requestLocation: true } | null {
  switch (id) {
    case 'permissions-location-not-determined-macos':
      return { requestLocation: true };
    case 'permissions-location-denied-macos':
    case 'permissions-location-services-off-macos':
      return { pane: 'location' };
    default:
      return null;
  }
}

/** Why the network's name is hidden, and how to show it (ADR 005: denial is a mode, not a fault). */
function LocationNotice({ id }: { id: string }) {
  const t = useT();
  const ta = useTAttr();
  const client = useQueryClient();
  const open = useOpenSettings();
  const request = useRequestLocation();
  const action = noticeAction(id);
  const error = open.error ?? request.error;
  const run = () => {
    if (!action) return;
    if ('pane' in action) {
      open.mutate(action.pane);
      return;
    }
    // The answer comes when the user clicks the system prompt: read again a little later.
    request.mutate(undefined, {
      onSettled: () =>
        setTimeout(() => void client.invalidateQueries({ queryKey: wifiKeys.status }), 3_000),
    });
  };
  return (
    <Alert color="yellow" title={t(id)}>
      <Stack gap="xs">
        <Text size="sm">{ta(id, 'body')}</Text>
        <Text size="sm">{t('wifi-limited-explained')}</Text>
        {action && (
          <Group>
            <Button
              size="xs"
              variant="default"
              loading={open.isPending || request.isPending}
              onClick={run}
            >
              {ta(id, 'action')}
            </Button>
          </Group>
        )}
        {error && (
          <Text size="sm" c="red">
            {errorText(t, error)}
          </Text>
        )}
      </Stack>
    </Alert>
  );
}

/** The connection now (B1, B2). */
export function ConnectionCard({ status }: { status: WifiStatus }) {
  const t = useT();
  const c = status.connection;
  return (
    <Paper withBorder radius="md" p="md">
      <Group justify="space-between" mb="xs">
        <Title order={3} size="h4">
          {t('wifi-connection-title')}
        </Title>
        <Group gap="xs">
          {status.demo && (
            <Badge color="gray" variant="light">
              {t('wifi-demo')}
            </Badge>
          )}
          {c?.quality && (
            <Badge color={QUALITY_COLORS[c.quality]} variant="light">
              {qualityText(t, c.quality)}
            </Badge>
          )}
        </Group>
      </Group>
      {!c && <Text c="dimmed">{stateText(t, status.state)}</Text>}
      {c && (
        <Stack gap="xs">
          {status.notice && <LocationNotice id={status.notice} />}
          {!status.onRoute && (
            <Text size="sm" c="dimmed">
              {t('wifi-not-on-route')}
            </Text>
          )}
          <Facts
            label={t('wifi-connection-title')}
            rows={[
              [
                t('wifi-field-network'),
                c.ssid === null ? t('wifi-hidden') : <span data-mask="wifi-name">{c.ssid}</span>,
              ],
              [t('wifi-field-access-point'), c.bssid ?? t('wifi-hidden')],
              [t('wifi-field-signal'), dbm(t, c.rssiDbm)],
              [t('wifi-field-noise'), dbm(t, c.noiseDbm)],
              [t('wifi-field-snr'), c.snrDb === null ? '—' : t('wifi-db', { value: c.snrDb })],
              [
                t('wifi-field-rate'),
                c.txRateMbps === null ? '—' : t('wifi-mbps', { value: Math.round(c.txRateMbps) }),
              ],
              [t('wifi-field-channel'), channelText(t, c)],
              [t('wifi-field-standard'), c.standard ? standardText(t, c.standard) : '—'],
              [t('wifi-field-security'), c.security ? securityText(t, c.security) : '—'],
              [t('wifi-field-interface'), c.interface ?? '—'],
            ]}
          />
        </Stack>
      )}
    </Paper>
  );
}
