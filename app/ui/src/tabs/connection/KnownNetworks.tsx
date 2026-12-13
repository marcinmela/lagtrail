import {
  ActionIcon,
  Badge,
  Group,
  Paper,
  Table,
  Text,
  TextInput,
  Title,
  Tooltip,
} from '@mantine/core';
import { IconCheck, IconPencil, IconX } from '@tabler/icons-react';
import { useState } from 'react';
import { errorText } from '../../api';
import { useFormatDateTime, useT } from '../../i18n';
import { useNetworks, useRenameNetwork } from './queries';
import type { NetworkView } from './types';

function NameCell({ network }: { network: NetworkView }) {
  const t = useT();
  const rename = useRenameNetwork();
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null) {
    return (
      <Group gap="xs" wrap="nowrap">
        <Text
          size="sm"
          fs={network.label ? undefined : 'italic'}
          c={network.label ? undefined : 'dimmed'}
        >
          {network.label ?? t('connection-networks-unnamed')}
        </Text>
        <Tooltip label={t('connection-networks-rename')}>
          <ActionIcon
            variant="subtle"
            size="sm"
            aria-label={t('connection-networks-rename')}
            onClick={() => setDraft(network.label ?? '')}
          >
            <IconPencil size={14} />
          </ActionIcon>
        </Tooltip>
      </Group>
    );
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        rename.mutate({ id: network.id, label: draft }, { onSuccess: () => setDraft(null) });
      }}
    >
      <Group gap="xs" wrap="nowrap">
        <TextInput
          size="xs"
          value={draft}
          maxLength={64}
          aria-label={t('connection-name-label')}
          onChange={(event) => setDraft(event.currentTarget.value)}
          autoFocus
        />
        <ActionIcon
          type="submit"
          size="sm"
          loading={rename.isPending}
          aria-label={t('connection-name-save')}
        >
          <IconCheck size={14} />
        </ActionIcon>
        <ActionIcon
          variant="subtle"
          size="sm"
          aria-label={t('connection-networks-cancel')}
          onClick={() => setDraft(null)}
        >
          <IconX size={14} />
        </ActionIcon>
      </Group>
      {rename.isError && (
        <Text size="xs" c="red" role="alert">
          {errorText(t, rename.error)}
        </Text>
      )}
    </form>
  );
}

/** Networks the user has named; the current one is marked. */
export function KnownNetworks({ currentId }: { currentId: number | null }) {
  const t = useT();
  const formatDateTime = useFormatDateTime();
  const networks = useNetworks();
  return (
    <Paper withBorder p="md">
      <Title order={3} size="h4" mb="sm">
        {t('connection-networks-title')}
      </Title>
      {networks.isError && (
        <Text size="sm" c="red">
          {errorText(t, networks.error)}
        </Text>
      )}
      {networks.data?.length === 0 && (
        <Text size="sm" c="dimmed">
          {t('connection-networks-empty')}
        </Text>
      )}
      {networks.data && networks.data.length > 0 && (
        <Table aria-label={t('connection-networks-title')} verticalSpacing={6}>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t('connection-networks-name')}</Table.Th>
              <Table.Th>{t('connection-fp-gateway')}</Table.Th>
              <Table.Th>{t('connection-fp-origin')}</Table.Th>
              <Table.Th>{t('connection-networks-first-seen')}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {networks.data.map((network) => (
              <Table.Tr key={network.id}>
                <Table.Td>
                  <Group gap="xs" wrap="nowrap">
                    <NameCell network={network} />
                    {network.id === currentId && (
                      <Badge size="xs" variant="light">
                        {t('connection-networks-current')}
                      </Badge>
                    )}
                  </Group>
                </Table.Td>
                <Table.Td>{network.gateway ?? '—'}</Table.Td>
                <Table.Td>
                  {network.asn === null
                    ? '—'
                    : [t('connection-as', { asn: String(network.asn) }), network.asName]
                        .filter(Boolean)
                        .join(' ')}
                </Table.Td>
                <Table.Td>{formatDateTime(network.firstSeen)}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Paper>
  );
}
