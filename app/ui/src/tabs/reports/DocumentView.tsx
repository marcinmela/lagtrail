import { Alert, Badge, Box, List, Paper, Stack, Table, Text, Title } from '@mantine/core';
import type { Block, FindingBlock, ReportDocument } from './types';

const ACCENT: Record<FindingBlock['kind'], string> = {
  problem: 'var(--mantine-color-red-6)',
  location: 'var(--mantine-color-orange-6)',
  healthy: 'var(--mantine-color-green-6)',
  warning: 'var(--mantine-color-gray-5)',
  note: 'var(--mantine-color-gray-5)',
};

function BlockView({ block, label }: { block: Block; label: string }) {
  switch (block.type) {
    case 'paragraph':
      return <Text size="sm">{block.text}</Text>;
    case 'list':
      return (
        <List size="sm" spacing={2}>
          {block.items.map((item, i) => (
            <List.Item key={i}>{item}</List.Item>
          ))}
        </List>
      );
    case 'fields':
      return (
        <Table withRowBorders={false} verticalSpacing={2} fz="sm">
          <Table.Tbody>
            {block.fields.map((f, i) => (
              <Table.Tr key={i}>
                <Table.Th w="35%" scope="row">
                  {f.label}
                </Table.Th>
                <Table.Td>{f.value}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      );
    case 'table':
      return (
        <Stack gap={4}>
          <Table.ScrollContainer minWidth={500}>
            <Table withTableBorder withColumnBorders fz="xs" aria-label={label}>
              <Table.Thead>
                <Table.Tr>
                  {block.columns.map((c, i) => (
                    <Table.Th key={i}>{c}</Table.Th>
                  ))}
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {block.rows.map((row, i) => (
                  <Table.Tr key={i}>
                    {row.map((cell, j) =>
                      j === 0 ? (
                        <Table.Th key={j} scope="row">
                          {cell}
                        </Table.Th>
                      ) : (
                        <Table.Td key={j}>{cell}</Table.Td>
                      ),
                    )}
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
          {block.note && (
            <Text size="xs" c="dimmed">
              {block.note}
            </Text>
          )}
        </Stack>
      );
    case 'finding':
      return (
        <Box
          pl="sm"
          py={4}
          style={{ borderLeft: `3px solid ${ACCENT[block.kind] ?? ACCENT.note}` }}
          aria-label={block.title}
        >
          <Text fw={600} size="sm">
            {block.title}{' '}
            <Badge variant="light" color="gray" size="sm" tt="none">
              {block.level}
            </Badge>
          </Text>
          <Text size="sm">{block.detail}</Text>
          {block.evidence.length > 0 && (
            <List size="sm" spacing={0} mt={4}>
              {block.evidence.map((e, i) => (
                <List.Item key={i}>{e}</List.Item>
              ))}
            </List>
          )}
        </Box>
      );
    default:
      // A block of a newer version: skipped, never interpreted.
      return null;
  }
}

/**
 * A report document: the user's own preview or a bundle from someone else. Every value is shown
 * as text; nothing in it is interpreted as markup.
 */
export function DocumentView({ document: doc }: { document: ReportDocument }) {
  return (
    <Paper withBorder p="lg" component="article" aria-label={doc.title}>
      <Stack gap="sm">
        <div>
          <Title order={2}>{doc.title}</Title>
          <Text size="sm" c="dimmed">
            {doc.subtitle}
          </Text>
        </div>
        {doc.anonymizedNote && (
          <Alert color="gray" p="xs">
            <Text size="sm">{doc.anonymizedNote}</Text>
          </Alert>
        )}
        {doc.sections.map((section, i) => (
          <Stack key={i} gap="xs" component="section" aria-label={section.title}>
            <Title order={3} mt="sm">
              {section.title}
            </Title>
            {section.blocks.map((block, j) => (
              <BlockView key={j} block={block} label={section.title} />
            ))}
          </Stack>
        ))}
        <Text size="xs" c="dimmed" mt="md">
          {doc.footer}
        </Text>
      </Stack>
    </Paper>
  );
}
