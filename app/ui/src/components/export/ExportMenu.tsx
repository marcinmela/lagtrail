import { ActionIcon, Group, Menu, Text } from '@mantine/core';
import { IconDownload } from '@tabler/icons-react';
import { useMutation } from '@tanstack/react-query';
import type * as echarts from 'echarts/core';
import { useEffect, useState } from 'react';
import { errorText, useBackend } from '../../api';
import { useT } from '../../i18n';
import { chartPng, chartSvg } from './chartImage';

/** What `export_data` takes (app/src-tauri/src/commands/export.rs). */
export interface ExportRequest {
  contents: 'monitorData' | 'runs' | 'timeline';
  format: 'csv' | 'ndjson' | 'json';
  from: number;
  to: number;
  monitors?: { id: number; name: string }[];
  resolution?: 'raw' | '1m' | '5m' | '1h';
}

/** A saved file (`null` from the command when the dialog was cancelled). */
export interface Saved {
  fileName: string;
  records: number;
  bytes: number;
}

/** A data export offered in the menu. */
export interface DataItem {
  label: string;
  request: () => ExportRequest;
}

/** How long a result message stays. */
const MESSAGE_MS = 5_000;

/** The result line under a menu, cleared after a few seconds. */
function useMessage(): [string | null, (text: string | null) => void] {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => setMessage(null), MESSAGE_MS);
    return () => clearTimeout(id);
  }, [message]);
  return [message, setMessage];
}

/**
 * The export menu of a chart or a page (DESIGN §12.2, §12.3): PNG (2×), SVG and a copy of the
 * chart, and data exports. Files are saved by Rust through the system's save dialog.
 */
export function ExportMenu({
  chart,
  name,
  data = [],
  label,
}: {
  /** The chart to export as an image; none for a data-only menu. */
  chart?: () => echarts.ECharts | null;
  /** The image's file name, without extension. */
  name: string;
  data?: readonly DataItem[];
  /** The button's accessible name. */
  label?: string;
}) {
  const t = useT();
  const backend = useBackend();
  const [message, setMessage] = useMessage();
  const saved = (s: Saved | null) => {
    if (!s) return;
    setMessage(
      s.records > 1
        ? t('shell-export-saved-records', { file: s.fileName, count: s.records })
        : t('shell-export-saved', { file: s.fileName }),
    );
  };
  const onError = (error: unknown) => setMessage(errorText(t, error));
  const image = useMutation({
    mutationFn: (kind: 'png' | 'svg') => {
      const instance = chart?.();
      if (!instance) return Promise.resolve(null);
      const payload = kind === 'png' ? { png: chartPng(instance) } : { svg: chartSvg(instance) };
      return backend.invoke<Saved | null>('export_save_image', { image: { name, ...payload } });
    },
    onSuccess: saved,
    onError,
  });
  const copy = useMutation({
    mutationFn: () => {
      const instance = chart?.();
      if (!instance) return Promise.resolve(null);
      return backend.invoke<null>('export_copy_image', { png: chartPng(instance) });
    },
    onSuccess: () => setMessage(t('shell-export-copied')),
    onError,
  });
  const exportData = useMutation({
    mutationFn: (request: ExportRequest) =>
      backend.invoke<Saved | null>('export_data', { request }),
    onSuccess: saved,
    onError,
  });
  const busy = image.isPending || copy.isPending || exportData.isPending;

  return (
    <Group gap={6} wrap="nowrap">
      {message && (
        <Text size="xs" c="dimmed" role="status" maw={260} truncate="end" title={message}>
          {message}
        </Text>
      )}
      <Menu position="bottom-end" withinPortal>
        <Menu.Target>
          <ActionIcon
            variant="subtle"
            color="gray"
            size="sm"
            loading={busy}
            aria-label={label ?? t('shell-export-menu')}
            title={label ?? t('shell-export-menu')}
          >
            <IconDownload size={16} />
          </ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          {chart && (
            <>
              <Menu.Item onClick={() => image.mutate('png')}>{t('shell-export-png')}</Menu.Item>
              <Menu.Item onClick={() => image.mutate('svg')}>{t('shell-export-svg')}</Menu.Item>
              <Menu.Item onClick={() => copy.mutate()}>{t('shell-export-copy')}</Menu.Item>
            </>
          )}
          {chart && data.length > 0 && <Menu.Divider />}
          {data.map((item) => (
            <Menu.Item key={item.label} onClick={() => exportData.mutate(item.request())}>
              {item.label}
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>
    </Group>
  );
}
