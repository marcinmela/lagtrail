import { AppShell, NavLink, ScrollArea, Text, Title, UnstyledButton } from '@mantine/core';
import { CaptureButton } from './components/export/CaptureButton';
import { ScanProgress } from './components/ScanProgress';
import { StorageBanner } from './components/StorageBanner';
import { useT } from './i18n';
import { EventBridge } from './state/EventBridge';
import { useScanStore } from './state/scanStore';
import { useShellStore } from './state/shellStore';
import { TABS } from './tabs/registry';

/** The running scan at the bottom of the sidebar; a click opens Diagnostics. */
function ScanIndicator() {
  const t = useT();
  const running = useScanStore((s) => s.running);
  const navigate = useShellStore((s) => s.navigate);
  if (!running) return null;
  return (
    <UnstyledButton
      onClick={() => navigate('diagnostics')}
      p="sm"
      w="100%"
      aria-label={t('shell-scan-running')}
    >
      <Text size="xs" fw={600} mb={4}>
        {t('shell-scan-running')}
      </Text>
      <ScanProgress status={running} size="xs" />
    </UnstyledButton>
  );
}

export function App() {
  const t = useT();
  const activeId = useShellStore((s) => s.activeTab);
  const navigate = useShellStore((s) => s.navigate);
  const active = TABS.find((tab) => tab.id === activeId) ?? TABS[0]!;

  return (
    <AppShell navbar={{ width: 240, breakpoint: 0 }} padding="lg">
      <EventBridge />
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
              onClick={() => navigate(tab.id)}
            />
          ))}
        </AppShell.Section>
        <AppShell.Section>
          <ScanIndicator />
          <CaptureButton />
        </AppShell.Section>
      </AppShell.Navbar>
      <AppShell.Main>
        <StorageBanner />
        {/* The part of the window a tab screenshot takes (S17). */}
        <div data-capture-root="">
          <active.Page />
        </div>
      </AppShell.Main>
    </AppShell>
  );
}
