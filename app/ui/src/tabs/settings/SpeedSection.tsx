import {
  Alert,
  Badge,
  Button,
  Group,
  NumberInput,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useState } from 'react';
import { errorText } from '../../api';
import { useFormatDateTime, useT } from '../../i18n';
import {
  consentGiven,
  useSaveSpeedSettings,
  useSpeedConsent,
  useSpeedSettings,
} from '../tools/speedQueries';
import type {
  ServerChoice,
  ServerKind,
  SpeedSettings,
  SpeedSettingsView,
} from '../tools/speedTypes';

type Kind = ServerChoice['kind'];

/** The form's server fields, kept for every kind so switching back keeps what was typed. */
interface ServerFields {
  kind: Kind;
  ndt7Url: string;
  downloadUrl: string;
  uploadUrl: string;
  streams: number;
}

function fieldsOf(server: ServerChoice): ServerFields {
  return {
    kind: server.kind,
    ndt7Url: server.kind === 'ndt7' ? server.url : '',
    downloadUrl: server.kind === 'http' ? server.downloadUrl : '',
    uploadUrl: server.kind === 'http' ? (server.uploadUrl ?? '') : '',
    streams: server.kind === 'http' ? server.streams : 4,
  };
}

export function serverOf(f: ServerFields): ServerChoice {
  switch (f.kind) {
    case 'mlab':
      return { kind: 'mlab' };
    case 'cloudflare':
      return { kind: 'cloudflare' };
    case 'ndt7':
      return { kind: 'ndt7', url: f.ndt7Url.trim() };
    case 'http':
      return {
        kind: 'http',
        downloadUrl: f.downloadUrl.trim(),
        uploadUrl: f.uploadUrl.trim() || null,
        streams: f.streams,
      };
  }
}

function ConsentLine({ kind, at }: { kind: ServerKind; at: number | null }) {
  const t = useT();
  const formatDateTime = useFormatDateTime();
  const consent = useSpeedConsent();
  return (
    <Group justify="space-between">
      <Text size="sm">
        {kind === 'mlab'
          ? t('settings-speed-consent-mlab')
          : kind === 'cloudflare'
            ? t('settings-speed-consent-cloudflare')
            : t('settings-speed-consent-own')}
      </Text>
      <Group gap="xs">
        {at !== null ? (
          <>
            <Badge variant="light" color="teal">
              {t('settings-speed-consent-given', { time: formatDateTime(at) })}
            </Badge>
            <Button
              size="xs"
              variant="default"
              loading={consent.isPending}
              onClick={() => consent.mutate({ server: kind, given: false })}
            >
              {t('settings-speed-consent-withdraw')}
            </Button>
          </>
        ) : (
          <Badge variant="light" color="gray">
            {t('settings-speed-consent-none')}
          </Badge>
        )}
      </Group>
    </Group>
  );
}

/** The speed test's server, data limits and consents (S22, ADR 027). */
export function SpeedSection() {
  const view = useSpeedSettings().data;
  if (!view) return null;
  // A new form when the stored settings change (saved here or elsewhere).
  return <SpeedForm key={JSON.stringify(view.settings)} view={view} />;
}

function SpeedForm({ view }: { view: SpeedSettingsView }) {
  const t = useT();
  const save = useSaveSpeedSettings();
  const [server, setServer] = useState<ServerFields>(() => fieldsOf(view.settings.server));
  const [limits, setLimits] = useState<Omit<SpeedSettings, 'server'>>(() => ({
    maxMbPerTest: view.settings.maxMbPerTest,
    dailyLimitMb: view.settings.dailyLimitMb,
    latencyTarget: view.settings.latencyTarget,
  }));
  const consentAt = (kind: ServerKind) =>
    consentGiven(view, kind) ? (view.consent[kind]?.at ?? null) : null;
  return (
    <Paper withBorder p="md">
      <Stack gap="sm">
        <Title order={3}>{t('settings-speed')}</Title>
        <Text size="sm" c="dimmed">
          {t('settings-speed-help')}
        </Text>
        <SegmentedControl
          aria-label={t('settings-speed-server')}
          value={server.kind}
          onChange={(kind) => setServer({ ...server, kind: kind as Kind })}
          data={[
            { value: 'mlab', label: t('settings-speed-server-mlab') },
            { value: 'cloudflare', label: t('settings-speed-server-cloudflare') },
            { value: 'ndt7', label: t('settings-speed-server-ndt7') },
            { value: 'http', label: t('settings-speed-server-http') },
          ]}
        />
        {server.kind === 'mlab' && <Text size="sm">{t('settings-speed-server-mlab-help')}</Text>}
        {server.kind === 'cloudflare' && (
          <Text size="sm">{t('settings-speed-server-cloudflare-help')}</Text>
        )}
        {server.kind === 'ndt7' && (
          <TextInput
            label={t('settings-speed-ndt7-url')}
            description={t('settings-speed-ndt7-url-help')}
            placeholder="wss://ndt.example.com"
            value={server.ndt7Url}
            onChange={(e) => setServer({ ...server, ndt7Url: e.currentTarget.value })}
          />
        )}
        {server.kind === 'http' && (
          <>
            <TextInput
              label={t('settings-speed-download-url')}
              description={t('settings-speed-download-url-help')}
              placeholder="https://speed.example.com/download"
              value={server.downloadUrl}
              onChange={(e) => setServer({ ...server, downloadUrl: e.currentTarget.value })}
            />
            <TextInput
              label={t('settings-speed-upload-url')}
              description={t('settings-speed-upload-url-help')}
              placeholder="https://speed.example.com/upload"
              value={server.uploadUrl}
              onChange={(e) => setServer({ ...server, uploadUrl: e.currentTarget.value })}
            />
            <NumberInput
              label={t('settings-speed-streams')}
              min={1}
              max={8}
              value={server.streams}
              onChange={(v) => setServer({ ...server, streams: Number(v) || 1 })}
              w={160}
            />
          </>
        )}
        <Group grow align="flex-start">
          <NumberInput
            label={t('settings-speed-per-test')}
            min={view.perTestMb[0]}
            max={view.perTestMb[1]}
            suffix=" MB"
            value={limits.maxMbPerTest}
            onChange={(v) => setLimits({ ...limits, maxMbPerTest: Number(v) || 0 })}
          />
          <NumberInput
            label={t('settings-speed-daily')}
            min={view.dailyMb[0]}
            max={view.dailyMb[1]}
            suffix=" MB"
            value={limits.dailyLimitMb}
            onChange={(v) => setLimits({ ...limits, dailyLimitMb: Number(v) || 0 })}
          />
          <TextInput
            label={t('settings-speed-latency-target')}
            value={limits.latencyTarget}
            onChange={(e) => setLimits({ ...limits, latencyTarget: e.currentTarget.value })}
          />
        </Group>
        <Text size="xs" c="dimmed">
          {t('settings-speed-used-today', {
            used: Math.round(view.usedTodayBytes / 1e6),
            daily: view.settings.dailyLimitMb,
          })}
        </Text>
        {save.isError && (
          <Alert color="red" role="alert">
            {errorText(t, save.error)}
            {typeof save.error === 'object' && save.error && 'detail' in save.error
              ? ` (${String(save.error.detail)})`
              : ''}
          </Alert>
        )}
        {save.isSuccess && (
          <Text size="sm" c="teal" role="status">
            {t('settings-speed-saved')}
          </Text>
        )}
        <Group>
          <Button
            loading={save.isPending}
            onClick={() => save.mutate({ server: serverOf(server), ...limits })}
          >
            {t('settings-speed-save')}
          </Button>
        </Group>
        <Stack gap={4}>
          <Text size="sm" fw={600}>
            {t('settings-speed-consents')}
          </Text>
          <ConsentLine kind="mlab" at={consentAt('mlab')} />
          <ConsentLine kind="cloudflare" at={consentAt('cloudflare')} />
          <ConsentLine kind="own" at={consentAt('own')} />
        </Stack>
      </Stack>
    </Paper>
  );
}
