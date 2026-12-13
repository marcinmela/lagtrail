import { Alert, Button, Group, Paper, Stack, Text, TextInput, Title } from '@mantine/core';
import { useState } from 'react';
import { errorText } from '../../api';
import { useFormatDateTime, useT } from '../../i18n';
import { Facts } from './Facts';
import { dhcpText, kindText, lookupText, permissionText } from './format';
import { useNameNetwork } from './queries';
import type { ConnectionView, Fingerprint } from './types';

type T = ReturnType<typeof useT>;

/** Keep in step with `MAX_LABEL_CHARS` in commands/connection.rs. */
const MAX_LABEL = 64;

function vpnText(t: T, vpn: Fingerprint['local']['vpn']): string {
  if (!vpn) return t('connection-value-unknown');
  if (!vpn.active) return t('connection-vpn-off');
  return vpn.full_tunnel ? t('connection-vpn-full') : t('connection-vpn-split');
}

function proxyText(t: T, proxy: boolean | null): string {
  if (proxy === null) return t('connection-value-unknown');
  return proxy ? t('connection-proxy-on') : t('connection-proxy-off');
}

/** The name of the current network, and a field to give or change it. */
function NameForm({ view }: { view: ConnectionView }) {
  const t = useT();
  const name = useNameNetwork();
  const current = view.network?.label ?? '';
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? current;

  if (!view.recognizable) {
    return (
      <Text size="sm" c="dimmed">
        {t('connection-name-unavailable')}
      </Text>
    );
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        name.mutate(value, { onSuccess: () => setDraft(null) });
      }}
    >
      <Group align="flex-end" gap="sm">
        <TextInput
          label={t('connection-name-label')}
          description={view.network ? null : t('connection-name-help')}
          placeholder={t('connection-name-placeholder')}
          value={value}
          maxLength={MAX_LABEL}
          onChange={(event) => setDraft(event.currentTarget.value)}
          style={{ flex: 1, maxWidth: 360 }}
        />
        <Button type="submit" loading={name.isPending} disabled={value.trim() === current}>
          {t('connection-name-save')}
        </Button>
      </Group>
      {name.isError && (
        <Text size="sm" c="red" mt="xs" role="alert">
          {errorText(t, name.error)}
        </Text>
      )}
    </form>
  );
}

/** The network fingerprint (DESIGN §9.1, ADR 013) and the network's name. */
export function NetworkCard({ view }: { view: ConnectionView }) {
  const t = useT();
  const formatDateTime = useFormatDateTime();
  const { local, public: pub } = view.fingerprint;
  const none = t('connection-value-none');
  const origin = pub.origin.lookup === 'found' ? pub.origin.value : null;

  return (
    <Paper withBorder p="md">
      <Stack gap="md">
        <Title order={3} size="h4">
          {view.network?.label
            ? t('connection-network-title-named', { name: view.network.label })
            : t('connection-network-title')}
        </Title>
        <NameForm view={view} />
        <Facts
          label={t('connection-fingerprint-title')}
          rows={[
            [
              t('connection-fp-interface'),
              local.interface
                ? `${local.interface.name} (${kindText(t, local.interface.kind)})`
                : t('connection-offline'),
            ],
            [t('connection-fp-gateway'), local.gateways.join(', ') || none],
            [
              t('connection-fp-gateway-mac'),
              local.gateway_mac ?? t('connection-fp-gateway-mac-hidden'),
            ],
            [t('connection-fp-dhcp'), dhcpText(t, local.dhcp)],
            [t('connection-fp-dns'), local.dns_servers.join(', ') || none],
            [t('connection-fp-vpn'), vpnText(t, local.vpn)],
            [t('connection-fp-proxy'), proxyText(t, local.proxy)],
            [t('connection-fp-local-network'), permissionText(t, local.local_network)],
            [
              t('connection-fp-public-address'),
              pub.address.lookup === 'found' ? pub.address.value : lookupText(t, pub.address),
            ],
            [
              t('connection-fp-origin'),
              origin
                ? [
                    t('connection-as', { asn: String(origin.asn) }),
                    origin.name,
                    origin.prefix,
                    origin.country,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                : lookupText(t, pub.origin),
            ],
            [t('connection-fp-first-hop'), pub.first_public_hop ?? none],
          ]}
        />
        {view.publicMeasured ? (
          <Text size="xs" c="dimmed">
            {t('connection-public-source', { time: formatDateTime(view.publicMeasured.at) })}
          </Text>
        ) : (
          view.recognizable && (
            <Alert color="gray" p="xs">
              <Text size="sm">{t('connection-public-none')}</Text>
            </Alert>
          )
        )}
      </Stack>
    </Paper>
  );
}
