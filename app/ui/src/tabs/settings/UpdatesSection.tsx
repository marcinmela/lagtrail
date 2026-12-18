import {
  Alert,
  Button,
  Group,
  Paper,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  Title,
} from '@mantine/core';
import { IconDownload, IconExternalLink, IconRefresh } from '@tabler/icons-react';
import { errorText } from '../../api';
import { useFormatDateTime, useT } from '../../i18n';
import {
  useCheckUpdates,
  useInstallUpdate,
  useSaveUpdates,
  useUpdateActions,
  useUpdates,
  type Channel,
  type UpdatesView,
} from './updates';

/** Settings → Updates (S25, ADR 028): channel, automatic check, manual check and install. */
export function UpdatesSection() {
  const t = useT();
  const query = useUpdates();
  return (
    <Paper withBorder p="md">
      <Title order={3} size="h4" mb="sm">
        {t('settings-updates')}
      </Title>
      {query.data ? (
        <UpdatesBody view={query.data} />
      ) : query.isError ? (
        <Text size="sm">{t('settings-updates-unavailable')}</Text>
      ) : null}
    </Paper>
  );
}

function UpdatesBody({ view }: { view: UpdatesView }) {
  const t = useT();
  const formatDateTime = useFormatDateTime();
  const save = useSaveUpdates();
  const check = useCheckUpdates();
  const install = useInstallUpdate();
  const { restart, openReleases } = useUpdateActions();
  const { settings, lastCheck } = view;
  // Found by this session's check (installable) or by an earlier one (check again to install).
  const available = view.pending ?? lastCheck?.available ?? null;

  const releasesButton = (
    <Button
      variant="default"
      size="xs"
      leftSection={<IconExternalLink size={14} />}
      onClick={() => void openReleases()}
    >
      {t('settings-updates-open-releases')}
    </Button>
  );

  return (
    <Stack gap="sm">
      <Text size="sm">{t('settings-updates-help')}</Text>
      <Text size="sm">{t('settings-updates-current', { version: view.currentVersion })}</Text>

      {!view.configured && (
        <Alert color="gray" title={t('settings-updates-not-configured-title')}>
          <Stack gap="xs" align="flex-start">
            <Text size="sm">{t('settings-updates-not-configured')}</Text>
            {releasesButton}
          </Stack>
        </Alert>
      )}

      <div>
        <Text size="sm" fw={500} mb={4} id="settings-updates-channel-label">
          {t('settings-updates-channel')}
        </Text>
        <SegmentedControl
          aria-labelledby="settings-updates-channel-label"
          value={settings.channel}
          disabled={save.isPending}
          onChange={(value) => save.mutate({ ...settings, channel: value as Channel })}
          data={[
            { value: 'stable', label: t('settings-updates-channel-stable') },
            { value: 'beta', label: t('settings-updates-channel-beta') },
          ]}
        />
        <Text size="xs" c="dimmed" mt={4}>
          {t('settings-updates-channel-help')}
        </Text>
      </div>

      <Switch
        label={t('settings-updates-auto')}
        description={t('settings-updates-auto-help')}
        checked={settings.autoCheck}
        disabled={save.isPending || !view.configured}
        onChange={(event) => save.mutate({ ...settings, autoCheck: event.currentTarget.checked })}
      />
      {save.isError && <Text c="red">{errorText(t, save.error)}</Text>}

      <Group>
        <Button
          leftSection={<IconRefresh size={16} />}
          loading={check.isPending}
          disabled={!view.configured || install.isPending}
          onClick={() => check.mutate()}
        >
          {t('settings-updates-check')}
        </Button>
        {lastCheck && (
          <Text size="sm" c="dimmed">
            {t('settings-updates-last-check', { time: formatDateTime(lastCheck.atMs) })}
          </Text>
        )}
      </Group>

      {check.isError ? (
        <Alert color="red" title={errorText(t, check.error)}>
          {detailOf(check.error) && (
            <Text size="xs" ff="monospace">
              {detailOf(check.error)}
            </Text>
          )}
        </Alert>
      ) : (
        lastCheck &&
        !view.installed &&
        (lastCheck.error ? (
          <Text size="sm" c="red">
            {t('settings-updates-last-failed')}
          </Text>
        ) : !lastCheck.available ? (
          <Text size="sm">{t('settings-updates-up-to-date')}</Text>
        ) : null)
      )}

      {available && !view.installed && (
        <Alert color="blue" title={t('settings-updates-available', { version: available })}>
          <Stack gap="xs" align="flex-start">
            {view.install === 'self-update' ? (
              <>
                <Text size="sm">{t('settings-updates-install-help')}</Text>
                <Group>
                  <Button
                    size="xs"
                    leftSection={<IconDownload size={14} />}
                    loading={install.isPending}
                    disabled={!view.pending}
                    onClick={() => install.mutate()}
                  >
                    {t('settings-updates-install')}
                  </Button>
                  {releasesButton}
                </Group>
              </>
            ) : (
              <>
                <Text size="sm">
                  {view.install === 'package-manager'
                    ? t('settings-updates-package-manager')
                    : t('settings-updates-dev-build')}
                </Text>
                {releasesButton}
              </>
            )}
            {install.isError && (
              <Text size="sm" c="red">
                {errorText(t, install.error)}
              </Text>
            )}
          </Stack>
        </Alert>
      )}

      {view.installed && (
        <Alert color="green" title={t('settings-updates-installed', { version: view.installed })}>
          <Stack gap="xs" align="flex-start">
            <Text size="sm">{t('settings-updates-restart-help')}</Text>
            <Button size="xs" onClick={() => void restart()}>
              {t('settings-updates-restart')}
            </Button>
          </Stack>
        </Alert>
      )}
    </Stack>
  );
}

function detailOf(error: unknown): string | null {
  return typeof error === 'object' && error !== null && 'detail' in error
    ? String((error as { detail?: unknown }).detail ?? '') || null
    : null;
}
