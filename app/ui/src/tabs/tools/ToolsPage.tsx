import { Stack, Tabs, Text, Title } from '@mantine/core';
import { useT } from '../../i18n';
import { DnsTool } from './DnsTool';
import { toolName } from './format';
import { HttpTool } from './HttpTool';
import { useResyncRuns, useToolEvents } from './queries';
import { PingTool, TcpTool } from './SeriesTools';
import { SpeedTool } from './SpeedTool';
import { useToolsStore } from './store';
import { TraceTool } from './TraceTool';
import type { ToolId } from './types';
import { WhoamiTool } from './WhoamiTool';

const TOOLS: { id: ToolId; Panel: () => React.JSX.Element }[] = [
  { id: 'ping', Panel: PingTool },
  { id: 'trace', Panel: TraceTool },
  { id: 'dns', Panel: DnsTool },
  { id: 'tcp', Panel: TcpTool },
  { id: 'http', Panel: HttpTool },
  { id: 'whoami', Panel: WhoamiTool },
  { id: 'speed', Panel: SpeedTool },
];

/** The Tools tab (DESIGN §7 H, ADR 018): manual tools, each stoppable and with a time limit. */
export function ToolsPage() {
  const t = useT();
  const tool = useToolsStore((s) => s.tool);
  const select = useToolsStore((s) => s.select);
  useToolEvents();
  useResyncRuns();
  return (
    <Stack gap="lg" maw={1100}>
      <div>
        <Title order={2}>{t('tools-tab')}</Title>
        <Text c="dimmed">{t('tools-description')}</Text>
      </div>
      <Tabs value={tool} onChange={(v) => v && select(v as ToolId)} keepMounted={false}>
        <Tabs.List>
          {TOOLS.map(({ id }) => (
            <Tabs.Tab key={id} value={id}>
              {toolName(t, id)}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        {TOOLS.map(({ id, Panel }) => (
          <Tabs.Panel key={id} value={id} pt="md">
            <Panel />
          </Tabs.Panel>
        ))}
      </Tabs>
    </Stack>
  );
}
