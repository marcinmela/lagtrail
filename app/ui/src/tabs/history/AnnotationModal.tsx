import { Alert, Button, Group, Modal, Stack, Textarea, TextInput } from '@mantine/core';
import { useState } from 'react';
import { errorText } from '../../api';
import { useT } from '../../i18n';
import { useSaveAnnotation } from './queries';
import type { TimelineEntry } from './types';

/** Longest note, as Rust checks it. */
export const MAX_TEXT = 500;

/** `YYYY-MM-DDTHH:MM` in local time, for a `datetime-local` input. */
export function toLocalInput(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** The input's local time as Unix milliseconds; `null` when empty or invalid. */
export function fromLocalInput(text: string): number | null {
  if (!text) return null;
  const ms = new Date(text).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/** What the modal edits: a new note at a time, or an existing one. */
export type NoteTarget = { mode: 'new'; t: number } | { mode: 'edit'; entry: TimelineEntry };

/** Adding or changing a note on the timeline (DESIGN §10.3: "router restart"). */
export function AnnotationModal({
  target,
  onClose,
}: {
  target: NoteTarget | null;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <Modal opened={target !== null} onClose={onClose} title={t('history-note-title')} size="md">
      {target && <Form key={JSON.stringify(target)} target={target} onClose={onClose} />}
    </Modal>
  );
}

function Form({ target, onClose }: { target: NoteTarget; onClose: () => void }) {
  const t = useT();
  const save = useSaveAnnotation();
  const existing = target.mode === 'edit' ? target.entry : null;
  const [start, setStart] = useState(
    toLocalInput(existing?.start ?? (target.mode === 'new' ? target.t : 0)),
  );
  const [end, setEnd] = useState(existing?.end ? toLocalInput(existing.end) : '');
  const [text, setText] = useState(existing?.data.text ?? '');
  const startMs = fromLocalInput(start);
  const endMs = fromLocalInput(end);
  const endError = endMs !== null && startMs !== null && endMs < startMs;
  const valid = startMs !== null && text.trim().length > 0 && text.length <= MAX_TEXT && !endError;
  const submit = () => {
    if (!valid || startMs === null) return;
    save.mutate(
      { id: existing?.data.id ?? null, annotation: { t: startMs, end: endMs, text } },
      { onSuccess: onClose },
    );
  };
  return (
    <Stack gap="sm">
      <Textarea
        label={t('history-note-text')}
        placeholder={t('history-note-placeholder')}
        value={text}
        onChange={(e) => setText(e.currentTarget.value)}
        autosize
        minRows={2}
        maxLength={MAX_TEXT}
        data-autofocus
      />
      <Group grow>
        <TextInput
          type="datetime-local"
          label={t('history-note-start')}
          value={start}
          onChange={(e) => setStart(e.currentTarget.value)}
        />
        <TextInput
          type="datetime-local"
          label={t('history-note-end')}
          description={t('history-note-end-hint')}
          value={end}
          onChange={(e) => setEnd(e.currentTarget.value)}
          error={endError ? t('history-note-end-invalid') : undefined}
        />
      </Group>
      {save.isError && (
        <Alert color="red" variant="light" p="xs">
          {errorText(t, save.error)}
        </Alert>
      )}
      <Group justify="flex-end" gap="xs">
        <Button variant="default" size="xs" onClick={onClose}>
          {t('history-note-cancel')}
        </Button>
        <Button size="xs" onClick={submit} disabled={!valid} loading={save.isPending}>
          {t('history-note-save')}
        </Button>
      </Group>
    </Stack>
  );
}
