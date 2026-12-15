import {
  Alert,
  Anchor,
  Badge,
  Button,
  Grid,
  Group,
  Loader,
  Menu,
  Modal,
  Paper,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IconDots, IconFileReport, IconFlask, IconPlus, IconX } from '@tabler/icons-react';
import { useState } from 'react';
import { useAppEvent } from '../../api';
import { comparisonsError } from './errors';
import { useFormatDateTime, useT } from '../../i18n';
import { useScanStore } from '../../state/scanStore';
import { openReport } from '../reports/store';
import { ConclusionsCard } from './ConclusionsCard';
import { MatrixCard } from './MatrixCard';
import {
  useCommand,
  useDemo,
  useExperimentView,
  useExperiments,
  useRefresh,
  useStep,
} from './queries';
import { NextCard, StepCard } from './StepCard';
import { useComparisonsStore } from './store';
import type { Change, ComparisonsView, ExperimentId } from './types';

/** The name dialog, for a new experiment and for renaming one. */
function NameModal({
  opened,
  title,
  initial,
  onClose,
  onSave,
}: {
  opened: boolean;
  title: string;
  initial: string;
  onClose: () => void;
  onSave: (name: string) => void;
}) {
  const t = useT();
  const [name, setName] = useState(initial);
  return (
    <Modal opened={opened} onClose={onClose} title={title}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) onSave(name.trim());
        }}
      >
        <Stack>
          <TextInput
            label={t('comparisons-name-label')}
            value={name}
            maxLength={64}
            onChange={(e) => setName(e.currentTarget.value)}
            data-autofocus
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              {t('comparisons-cancel')}
            </Button>
            <Button type="submit" disabled={!name.trim()}>
              {t('comparisons-save')}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}

/** The experiment's menu: rename, delete. */
function ExperimentMenu({ view }: { view: ComparisonsView }) {
  const t = useT();
  const id = view.experiment.id as ExperimentId;
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const rename = useCommand<{ id: ExperimentId; name: string }>('comparisons_rename');
  const remove = useCommand<{ id: ExperimentId }>('comparisons_delete');
  const select = useComparisonsStore((s) => s.select);
  return (
    <>
      <Menu position="bottom-end">
        <Menu.Target>
          <Button variant="default" px="xs" aria-label={t('comparisons-menu')}>
            <IconDots size={16} />
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item onClick={() => setRenaming(true)}>{t('comparisons-rename')}</Menu.Item>
          <Menu.Item color="red" onClick={() => setDeleting(true)}>
            {t('comparisons-delete')}
          </Menu.Item>
        </Menu.Dropdown>
      </Menu>
      {renaming && (
        <NameModal
          opened
          title={t('comparisons-rename')}
          initial={view.experiment.name}
          onClose={() => setRenaming(false)}
          onSave={(name) => {
            rename.mutate({ id, name });
            setRenaming(false);
          }}
        />
      )}
      <Modal opened={deleting} onClose={() => setDeleting(false)} title={t('comparisons-delete')}>
        <Stack>
          <Text size="sm">{t('comparisons-delete-body', { name: view.experiment.name })}</Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setDeleting(false)}>
              {t('comparisons-cancel')}
            </Button>
            <Button
              color="red"
              onClick={() => {
                remove.mutate({ id });
                select(null);
                setDeleting(false);
              }}
            >
              {t('comparisons-delete')}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

/** S18 (mockup 04): guided experiments and the comparison matrix. */
export function ComparisonsPage() {
  const t = useT();
  const formatDateTime = useFormatDateTime();
  const demo = useComparisonsStore((s) => s.demo);
  const picked = useComparisonsStore((s) => s.experimentId);
  const select = useComparisonsStore((s) => s.select);
  const showDemo = useComparisonsStore((s) => s.showDemo);
  const closeDemo = useComparisonsStore((s) => s.closeDemo);
  const list = useExperiments();
  const experiments = list.data ?? [];
  const shownId = demo ? null : (picked ?? experiments[0]?.id ?? null);
  const demoView = useDemo(demo);
  const experimentView = useExperimentView(shownId);
  const shown = demo ? demoView : shownId === null ? null : experimentView;
  const view = shown?.data ?? null;
  const step = useStep().data ?? null;
  const running = useScanStore((s) => s.running);
  const refresh = useRefresh();
  /** The new experiment dialog, with its default name; `null` when closed. */
  const [naming, setNaming] = useState<string | null>(null);
  const openNaming = () =>
    setNaming(t('comparisons-new-default', { date: formatDateTime(Date.now()) }));
  const create = useCommand<{ name: string; runId: null }, ExperimentId>('comparisons_create');
  const begin = useCommand<{ id: ExperimentId; change: Change }>('comparisons_begin');

  useAppEvent('experimentUpdated', () => void refresh());
  useAppEvent('scanFinished', () => void refresh());

  const startBaseline = (id: ExperimentId) => begin.mutate({ id, change: 'baseline' });
  const newExperiment = (name: string) => {
    setNaming(null);
    create.mutate(
      { name, runId: null },
      {
        onSuccess: (id) => {
          select(id);
          startBaseline(id);
        },
      },
    );
  };

  const stepHere = step !== null && view !== null && step.experimentId === view.experiment.id;
  const busy = demo || step !== null || running !== null;
  const stepElsewhere = step !== null && !stepHere && !demo;
  const error = create.error ?? begin.error;

  return (
    <Stack gap="md">
      <Group justify="space-between" align="center">
        <Group gap="md" align="center">
          <div>
            <Title order={2}>{t('comparisons-tab')}</Title>
            {!view && <Text c="dimmed">{t('comparisons-description')}</Text>}
          </div>
          {view && (
            <Badge size="lg" variant="light" tt="none" fw={500}>
              {t('comparisons-chip', {
                name: view.experiment.name,
                runs: view.columns.length,
              })}
            </Badge>
          )}
        </Group>
        <Group gap="xs">
          {!demo && experiments.length > 0 && (
            <Select
              aria-label={t('comparisons-pick')}
              size="sm"
              w={240}
              allowDeselect={false}
              value={shownId === null ? null : String(shownId)}
              data={experiments.map((e) => ({
                value: String(e.id),
                label: `${e.name} · ${formatDateTime(e.created)}`,
              }))}
              onChange={(value) => value && select(Number(value))}
            />
          )}
          {!demo && view && view.experiment.id !== null && <ExperimentMenu view={view} />}
          {view && view.columns.length > 0 && (
            <Button
              variant="default"
              leftSection={<IconFileReport size={16} />}
              onClick={() =>
                openReport(
                  view.experiment.id === null
                    ? { kind: 'demo' }
                    : { kind: 'experiment', id: view.experiment.id },
                )
              }
            >
              {t('reports-open')}
            </Button>
          )}
          {!demo && (
            <Button
              variant="default"
              leftSection={<IconPlus size={16} />}
              disabled={busy}
              onClick={openNaming}
            >
              {t('comparisons-new')}
            </Button>
          )}
          {demo ? (
            <Button variant="default" leftSection={<IconX size={16} />} onClick={closeDemo}>
              {t('comparisons-demo-close')}
            </Button>
          ) : (
            <Button variant="default" leftSection={<IconFlask size={16} />} onClick={showDemo}>
              {t('comparisons-demo-show')}
            </Button>
          )}
        </Group>
      </Group>

      {naming !== null && (
        <NameModal
          opened
          title={t('comparisons-new')}
          initial={naming}
          onClose={() => setNaming(null)}
          onSave={newExperiment}
        />
      )}

      {demo && (
        <Alert color="blue" icon={<IconFlask size={18} />} title={t('comparisons-demo-title')}>
          {t('comparisons-demo-body')}
        </Alert>
      )}
      {stepElsewhere && (
        <Alert color="blue">
          {t('comparisons-step-elsewhere')}{' '}
          <Anchor component="button" size="sm" onClick={() => select(step.experimentId)}>
            {t('comparisons-step-open')}
          </Anchor>
        </Alert>
      )}
      {error && (
        <Alert color="red" role="alert">
          {comparisonsError(t, error)}
        </Alert>
      )}

      {(list.isPending || shown?.isPending) && <Loader size="sm" />}
      {shown?.isError && (
        <Alert color="red" role="alert">
          {comparisonsError(t, shown.error)}
        </Alert>
      )}
      {!demo && list.isSuccess && experiments.length === 0 && (
        <Paper withBorder p="md" radius="md">
          <Stack gap="xs">
            <Text size="sm">{t('comparisons-empty')}</Text>
            <Group>
              <Button size="xs" disabled={busy} onClick={openNaming}>
                {t('comparisons-new')}
              </Button>
            </Group>
          </Stack>
        </Paper>
      )}

      {view && (
        <Grid gap="md">
          <Grid.Col span={{ base: 12, lg: 8 }}>
            <Stack gap="md">
              {stepHere && <StepCard view={view} step={step} />}
              {view.columns.length > 0 && <MatrixCard view={view} />}
            </Stack>
          </Grid.Col>
          <Grid.Col span={{ base: 12, lg: 4 }}>
            <Stack gap="md">
              <ConclusionsCard view={view} />
              <NextCard
                view={view}
                busy={busy}
                onBegin={(change) =>
                  view.experiment.id !== null && begin.mutate({ id: view.experiment.id, change })
                }
              />
            </Stack>
          </Grid.Col>
        </Grid>
      )}
    </Stack>
  );
}
