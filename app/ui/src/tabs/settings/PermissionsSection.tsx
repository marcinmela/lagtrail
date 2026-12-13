import { Alert, Badge, Button, Group, Loader, Paper, Stack, Text, Title } from '@mantine/core';
import { IconRefresh } from '@tabler/icons-react';
import type { ReactNode } from 'react';
import {
  errorText,
  type PermissionState,
  type PermissionsStatus,
  type SettingsPane,
} from '../../api';
import { useFormatDateTime, useT, useTAttr } from '../../i18n';
import {
  useCheckLocalNetwork,
  useOpenSettings,
  usePermissions,
  useRequestLocation,
} from '../../state/queries';

type T = ReturnType<typeof useT>;

function stateText(t: T, state: PermissionState): string {
  switch (state) {
    case 'granted':
      return t('permissions-state-granted');
    case 'denied':
      return t('permissions-state-denied');
    case 'not-determined':
      return t('permissions-state-not-determined');
    case 'restricted':
      return t('permissions-state-restricted');
    case 'service-disabled':
      return t('permissions-state-service-disabled');
    case 'not-required':
      return t('permissions-state-not-required');
    case 'unknown':
      return t('permissions-state-unknown');
  }
}

const STATE_COLORS: Record<PermissionState, string> = {
  granted: 'teal',
  denied: 'red',
  'not-determined': 'yellow',
  restricted: 'red',
  'service-disabled': 'red',
  'not-required': 'gray',
  unknown: 'yellow',
};

/** A problem and how to fix it: a message of permissions.ftl with `.body` and `.action`. */
interface Notice {
  id: string;
  action?: { pane: SettingsPane } | { requestLocation: true };
}

function localNetworkNotice(state: PermissionState): Notice | null {
  switch (state) {
    case 'denied':
      return { id: 'permissions-local-network-blocked', action: { pane: 'local-network' } };
    case 'unknown':
      return { id: 'permissions-local-network-inconclusive', action: { pane: 'local-network' } };
    default:
      return null;
  }
}

function locationNotice(os: PermissionsStatus['os'], state: PermissionState): Notice | null {
  if (os === 'macos') {
    switch (state) {
      case 'not-determined':
        return {
          id: 'permissions-location-not-determined-macos',
          action: { requestLocation: true },
        };
      case 'denied':
        return { id: 'permissions-location-denied-macos', action: { pane: 'location' } };
      case 'service-disabled':
        return { id: 'permissions-location-services-off-macos', action: { pane: 'location' } };
      default:
        return null;
    }
  }
  if (os === 'windows' && state === 'denied') {
    return { id: 'permissions-location-denied-windows', action: { pane: 'location' } };
  }
  return null;
}

function NoticeAlert({ notice }: { notice: Notice }) {
  const t = useT();
  const ta = useTAttr();
  const open = useOpenSettings();
  const request = useRequestLocation();
  const action = notice.action;
  const pending = open.isPending || request.isPending;
  const error = open.error ?? request.error;
  return (
    <Alert color="yellow" title={t(notice.id)}>
      <Stack gap="xs">
        <Text size="sm">{ta(notice.id, 'body')}</Text>
        {action && (
          <Group>
            <Button
              size="xs"
              variant="default"
              loading={pending}
              onClick={() => ('pane' in action ? open.mutate(action.pane) : request.mutate())}
            >
              {ta(notice.id, 'action')}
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

function Row(props: {
  label: string;
  state: PermissionState | null;
  detail?: ReactNode;
  notice: Notice | null;
  extra?: ReactNode;
}) {
  const t = useT();
  return (
    <Stack gap={6}>
      <Group justify="space-between" wrap="nowrap">
        <Text fw={500}>{props.label}</Text>
        {props.state && (
          <Badge color={STATE_COLORS[props.state]} variant="light">
            {stateText(t, props.state)}
          </Badge>
        )}
      </Group>
      {props.detail}
      {props.extra}
      {props.notice && <NoticeAlert notice={props.notice} />}
    </Stack>
  );
}

function LocalNetworkRow({ status }: { status: PermissionsStatus }) {
  const t = useT();
  const formatDateTime = useFormatDateTime();
  const check = useCheckLocalNetwork();
  if (status.os !== 'macos') {
    return (
      <Row label={t('settings-permissions-local-network')} state="not-required" notice={null} />
    );
  }
  const ln = status.localNetwork;
  const detail = ln
    ? ln.source === 'scan'
      ? t('settings-permissions-checked-scan', { time: formatDateTime(ln.checkedAt) })
      : t('settings-permissions-checked', { time: formatDateTime(ln.checkedAt) })
    : t('settings-permissions-not-checked');
  return (
    <Row
      label={t('settings-permissions-local-network')}
      state={ln?.state ?? null}
      detail={
        <Text size="sm" c="dimmed">
          {detail}
        </Text>
      }
      extra={
        <Group>
          <Button
            size="xs"
            variant="default"
            loading={check.isPending}
            onClick={() => check.mutate()}
          >
            {t('settings-permissions-check')}
          </Button>
          {check.isError && (
            <Text size="sm" c="red">
              {errorText(t, check.error)}
            </Text>
          )}
        </Group>
      }
      notice={ln ? localNetworkNotice(ln.state) : null}
    />
  );
}

/** "Permission status" (DESIGN §6): what works, what is blocked, buttons to the system settings. */
export function PermissionsSection() {
  const t = useT();
  const status = usePermissions();
  const data = status.data;
  return (
    <Paper withBorder p="md">
      <Group justify="space-between" mb="sm">
        <Title order={3} size="h4">
          {t('settings-permissions')}
        </Title>
        <Button
          size="xs"
          variant="subtle"
          leftSection={<IconRefresh size={14} />}
          loading={status.isFetching}
          onClick={() => void status.refetch()}
        >
          {t('settings-permissions-refresh')}
        </Button>
      </Group>
      <Text size="sm" mb="md">
        {t('settings-permissions-help')}
      </Text>
      {status.isPending && <Loader size="sm" />}
      {status.isError && <Alert color="red">{errorText(t, status.error)}</Alert>}
      {data && (
        <Stack gap="lg">
          <LocalNetworkRow status={data} />
          <Row
            label={t('settings-permissions-location')}
            state={data.location}
            notice={locationNotice(data.os, data.location)}
          />
          <Row
            label={t('settings-permissions-icmp')}
            state={data.icmp}
            notice={
              data.os === 'linux' && data.icmp === 'denied'
                ? { id: 'permissions-icmp-denied-linux' }
                : null
            }
          />
        </Stack>
      )}
    </Paper>
  );
}
