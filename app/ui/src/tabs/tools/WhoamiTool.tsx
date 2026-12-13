import { Table } from '@mantine/core';
import { useT } from '../../i18n';
import { ToolFrame } from './ToolFrame';
import type { LookupState, WhoamiResult } from './types';

function lookupText(t: ReturnType<typeof useT>, state: LookupState): string {
  switch (state) {
    case 'found':
      return '';
    case 'notFound':
      return t('tools-whoami-not-found');
    case 'failed':
      return t('tools-whoami-failed');
    case 'skipped':
      return t('tools-whoami-skipped');
  }
}

function Who({ who }: { who: WhoamiResult }) {
  const t = useT();
  const o = who.origin;
  const originMissing = lookupText(t, who.originLookup);
  const rows: [string, string][] = [
    [t('tools-whoami-address'), who.address ?? lookupText(t, who.addressLookup)],
    [t('tools-whoami-asn'), o ? `AS${o.asn}` : originMissing],
    ...(o
      ? ([
          [t('tools-whoami-as-name'), o.name ?? t('tools-none')],
          [t('tools-whoami-prefix'), o.prefix],
          [t('tools-whoami-country'), o.country],
          [t('tools-whoami-registry'), o.registry],
        ] as [string, string][])
      : []),
  ];
  return (
    <Table fz="sm" aria-label={t('tools-whoami')}>
      <Table.Tbody>
        {rows.map(([label, value]) => (
          <Table.Tr key={label}>
            <Table.Td c="dimmed" w={180}>
              {label}
            </Table.Td>
            <Table.Td>{value}</Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}

export function WhoamiTool() {
  const t = useT();
  return (
    <ToolFrame
      tool="whoami"
      help={t('tools-whoami-help')}
      result={(run) => run.result?.tool === 'whoami' && <Who who={run.result} />}
    >
      {null}
    </ToolFrame>
  );
}
