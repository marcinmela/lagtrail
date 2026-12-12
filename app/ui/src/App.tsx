import { AppShell, NavLink, ScrollArea, Title } from '@mantine/core';
import { useState } from 'react';
import { useT } from './i18n';
import { TABS } from './tabs/registry';

export function App() {
  const t = useT();
  const [activeId, setActiveId] = useState(TABS[0]!.id);
  const active = TABS.find((tab) => tab.id === activeId) ?? TABS[0]!;

  return (
    <AppShell navbar={{ width: 240, breakpoint: 0 }} padding="lg">
      <AppShell.Navbar p="xs" aria-label={t('shell-navigation')}>
        <AppShell.Section px="sm" py="md">
          <Title order={1} size="h4">
            {t('shell-app-name')}
          </Title>
        </AppShell.Section>
        <AppShell.Section grow component={ScrollArea}>
          {TABS.map((tab) => (
            <NavLink
              key={tab.id}
              component="button"
              label={t(tab.labelId)}
              leftSection={<tab.icon size={18} stroke={1.6} />}
              active={tab.id === active.id}
              aria-current={tab.id === active.id ? 'page' : undefined}
              onClick={() => setActiveId(tab.id)}
            />
          ))}
        </AppShell.Section>
      </AppShell.Navbar>
      <AppShell.Main>
        <active.Page />
      </AppShell.Main>
    </AppShell>
  );
}
