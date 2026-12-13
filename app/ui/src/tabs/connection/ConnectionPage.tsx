import { ActionIcon, Alert, Grid, Group, Loader, Stack, Text, Title, Tooltip } from '@mantine/core';
import { IconRefresh } from '@tabler/icons-react';
import { errorText } from '../../api';
import { useFormatDateTime, useT } from '../../i18n';
import { KnownNetworks } from './KnownNetworks';
import { LocalSections } from './LocalSections';
import { NetworkCard } from './NetworkCard';
import { PermissionsCard } from './PermissionsCard';
import { useConnection } from './queries';

/** Everything about the local connection (DESIGN §11.1), read without sending anything. */
export function ConnectionPage() {
  const t = useT();
  const formatDateTime = useFormatDateTime();
  const connection = useConnection();
  const view = connection.data;

  return (
    <Stack gap="md">
      <Group justify="space-between" wrap="nowrap">
        <Stack gap={0}>
          <Title order={2}>{t('connection-tab')}</Title>
          {view && (
            <Text size="sm" c="dimmed">
              {t('connection-read-at', { time: formatDateTime(view.snapshot.taken_at_unix_ms) })}
            </Text>
          )}
        </Stack>
        <Tooltip label={t('connection-refresh')}>
          <ActionIcon
            variant="default"
            onClick={() => void connection.refetch()}
            loading={connection.isFetching}
            aria-label={t('connection-refresh')}
          >
            <IconRefresh size={16} />
          </ActionIcon>
        </Tooltip>
      </Group>
      {connection.isPending && <Loader size="sm" />}
      {connection.isError && (
        <Alert color="red" role="alert">
          {errorText(t, connection.error)}
        </Alert>
      )}
      {view && (
        <Grid>
          <Grid.Col span={{ base: 12, lg: 6 }}>
            <Stack gap="md">
              <NetworkCard view={view} />
              <PermissionsCard />
              <KnownNetworks currentId={view.network?.id ?? null} />
            </Stack>
          </Grid.Col>
          <Grid.Col span={{ base: 12, lg: 6 }}>
            <Stack gap="md">
              <LocalSections snapshot={view.snapshot} />
            </Stack>
          </Grid.Col>
        </Grid>
      )}
    </Stack>
  );
}
