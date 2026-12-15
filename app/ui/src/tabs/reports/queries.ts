import { useMutation, useQuery } from '@tanstack/react-query';
import { useBackend } from '../../api';
import type { ImportedBundle, ReportRequest, ReportView, SaveFormat } from './types';

export const reportsKeys = {
  all: ['reports'] as const,
  preview: (request: ReportRequest) => ['reports', 'preview', request] as const,
};

/** The report for the preview and "Copy report text". Built again when an option changes. */
export function usePreview(request: ReportRequest | null) {
  const backend = useBackend();
  return useQuery({
    queryKey: reportsKeys.preview(request!),
    queryFn: () => backend.invoke<ReportView>('reports_preview', { request }),
    enabled: request !== null,
    placeholderData: (previous) => previous,
  });
}

/** Saves the report (or the bundle) where the user picks; the file's name, `null` if cancelled. */
export function useSave() {
  const backend = useBackend();
  return useMutation({
    mutationFn: ({ request, format }: { request: ReportRequest; format: SaveFormat }) =>
      backend.invoke<string | null>('reports_save', { request, format }),
  });
}

/** Opens a bundle the user picks; `null` if cancelled. */
export function useImport() {
  const backend = useBackend();
  return useMutation({
    mutationFn: () => backend.invoke<ImportedBundle | null>('reports_import'),
  });
}
