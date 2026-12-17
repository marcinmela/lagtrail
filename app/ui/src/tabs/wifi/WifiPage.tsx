import { Alert, Loader, SimpleGrid, Stack, Text } from '@mantine/core';
import { errorText } from '../../api';
import { useT } from '../../i18n';
import { ConnectionCard } from './ConnectionCard';
import { EnvironmentCard } from './EnvironmentCard';
import { stateText } from './format';
import { useWifiStatus } from './queries';
import { SignalCard } from './SignalCard';

/** The Wi-Fi tab (DESIGN §7 B1–B4, §11.1; S20, ADR 025). */
export function WifiPage() {
  const t = useT();
  const status = useWifiStatus();
  if (status.isPending) return <Loader />;
  if (status.isError) {
    return (
      <Text c="red" size="sm">
        {errorText(t, status.error)}
      </Text>
    );
  }
  const s = status.data;
  if (s.state === 'not-supported') {
    return (
      <Alert color="gray" title={stateText(t, s.state)}>
        {t('wifi-not-supported-body')}
      </Alert>
    );
  }
  return (
    <Stack gap="md">
      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <ConnectionCard status={s} />
        <EnvironmentCard status={s} />
      </SimpleGrid>
      <SignalCard status={s} />
    </Stack>
  );
}
