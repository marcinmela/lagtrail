import { Box, Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconBulb, IconCheck, IconInfoCircle, IconTarget } from '@tabler/icons-react';
import { useT } from '../../i18n';
import { conclusionColor } from './labels';
import type { Conclusion, ConclusionKind, ComparisonsView } from './types';

function KindIcon({ kind }: { kind: ConclusionKind }) {
  const icon = (() => {
    switch (kind) {
      case 'ruled_out':
        return <IconCheck size={14} />;
      case 'cause':
        return <IconTarget size={14} />;
      case 'note':
        return <IconInfoCircle size={14} />;
      case 'advice':
        return <IconBulb size={14} />;
    }
  })();
  return (
    <ThemeIcon size={20} radius="xl" variant="light" color={conclusionColor(kind)}>
      {icon}
    </ThemeIcon>
  );
}

/** The text of a conclusion, with the run letters and the change's name. */
export function useConclusionText(): (c: Conclusion) => string {
  const t = useT();
  return (c) =>
    t(c.textId, {
      runs: c.runs.join(', '),
      others: c.others.join(', '),
      change: c.changeId ? t(c.changeId) : '',
    });
}

/** Mockup 04, "Automatic conclusions". */
export function ConclusionsCard({ view }: { view: ComparisonsView }) {
  const t = useT();
  const text = useConclusionText();
  return (
    <Paper withBorder p="md" radius="md">
      <Stack gap="sm">
        <Title order={3} size="h5">
          {t('comparisons-conclusions-title')}
        </Title>
        {view.conclusions.length === 0 ? (
          <Text size="sm" c="dimmed">
            {t('comparisons-conclusions-none')}
          </Text>
        ) : (
          <Box component="ol" m={0} p={0} aria-label={t('comparisons-conclusions-title')}>
            {view.conclusions.map((c, i) => (
              <Box
                component="li"
                key={`${c.id}-${i}`}
                py={4}
                style={{ listStyle: 'none', display: 'flex', gap: 8, alignItems: 'flex-start' }}
              >
                <KindIcon kind={c.kind} />
                <Text size="sm" fw={c.kind === 'cause' ? 600 : undefined} style={{ flex: 1 }}>
                  {text(c)}
                </Text>
              </Box>
            ))}
          </Box>
        )}
      </Stack>
    </Paper>
  );
}
