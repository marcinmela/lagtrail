import { Stack, Text, Title } from '@mantine/core';
import { useT } from '../i18n';
import type { TabDefinition } from '../tabs/types';

/** Placeholder page for tabs without content yet. */
export function EmptyTab({ tab }: { tab: Pick<TabDefinition, 'labelId' | 'descriptionId'> }) {
  const t = useT();
  return (
    <Stack gap="xs">
      <Title order={2}>{t(tab.labelId)}</Title>
      <Text c="dimmed">{t(tab.descriptionId)}</Text>
      <Text size="sm" mt="lg">
        {t('shell-empty-tab')}
      </Text>
    </Stack>
  );
}
