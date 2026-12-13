import { Table, Text } from '@mantine/core';
import type { ReactNode } from 'react';

/** A two-column list of labelled values. */
export function Facts({ label, rows }: { label: string; rows: [string, ReactNode][] }) {
  return (
    <Table aria-label={label} withRowBorders={false} verticalSpacing={4}>
      <Table.Tbody>
        {rows.map(([name, content]) => (
          <Table.Tr key={name}>
            <Table.Th w="34%" fw={500} c="dimmed" style={{ verticalAlign: 'top' }}>
              <Text size="sm" c="dimmed">
                {name}
              </Text>
            </Table.Th>
            <Table.Td>
              <Text size="sm" component="div" style={{ overflowWrap: 'anywhere' }}>
                {content}
              </Text>
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}
