import { Anchor, Loader, Paper, Stack, Text, Title } from '@mantine/core';
import { errorText } from '../../api';
import { useFormatDateTime, useT } from '../../i18n';
import { usePermissions } from '../../state/queries';
import { useShellStore } from '../../state/shellStore';
import { Facts } from './Facts';
import { permissionText } from './format';

/** The permissions that limit what can be measured (A10); fixing them is in Settings. */
export function PermissionsCard() {
  const t = useT();
  const formatDateTime = useFormatDateTime();
  const navigate = useShellStore((s) => s.navigate);
  const permissions = usePermissions();
  const status = permissions.data;

  return (
    <Paper withBorder p="md">
      <Title order={3} size="h4" mb="sm">
        {t('connection-permissions-title')}
      </Title>
      {permissions.isPending && <Loader size="sm" />}
      {permissions.isError && (
        <Text size="sm" c="red">
          {errorText(t, permissions.error)}
        </Text>
      )}
      {status && (
        <Stack gap="xs">
          <Facts
            label={t('connection-permissions-title')}
            rows={[
              [
                t('connection-permission-local-network'),
                status.localNetwork
                  ? t('connection-permission-checked', {
                      state: permissionText(t, status.localNetwork.state),
                      time: formatDateTime(status.localNetwork.checkedAt),
                    })
                  : status.os === 'macos'
                    ? t('connection-permission-not-checked')
                    : permissionText(t, 'not-required'),
              ],
              [t('connection-permission-location'), permissionText(t, status.location)],
              [t('connection-permission-icmp'), permissionText(t, status.icmp)],
            ]}
          />
          <Anchor component="button" size="sm" onClick={() => navigate('settings')} ta="left">
            {t('connection-permissions-settings')}
          </Anchor>
        </Stack>
      )}
    </Paper>
  );
}
