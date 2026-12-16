/**
 * RelatedForms
 *
 * The children of a parent record (SG Enable FB-10): records of the child
 * collections whose parent field holds the parent's id, read with the
 * user's own permissions (several child collections go through the
 * structured search). A row opens the child; "Add" starts a new child with
 * the parent pre-filled (the host renders `DynamicForm` with `parentId`).
 *
 * @package @buildpad/ui-forms
 */

'use client';

import { useEffect, useRef } from 'react';
import { Alert, Badge, Button, Group, Loader, Stack, Table, Text, Title } from '@mantine/core';
import { IconAlertCircle, IconPlus } from '@tabler/icons-react';
import { useRelatedForms } from '@buildpad/hooks';
import { useBuildpadTranslations } from '@buildpad/services';
import { interpolate, type DeepPartial, type FormsTranslations } from '@buildpad/utils';
import type { SearchItemsRow } from '@buildpad/types';

export interface RelatedFormsProps {
  /** Id of the parent record. */
  parentId: string | number | null | undefined;
  /** Collections whose records may be children. */
  childCollections: string[];
  /** Parent field on the child collections. Default `parent`. */
  parentField?: string;
  /** Columns shown (present in every child collection). */
  columns?: string[];
  columnLabels?: Record<string, string>;
  /** Display name per child collection. */
  sourceLabels?: Record<string, string>;
  /** Open a child. */
  onOpen?: (row: SearchItemsRow) => void;
  /** Start a new child of a collection (parent pre-filled by the host). */
  onAddChild?: (collection: string) => void;
  /** Bump to reload. */
  reloadKey?: number;
  translations?: DeepPartial<FormsTranslations>;
}

export function RelatedForms({
  parentId,
  childCollections,
  parentField,
  columns = [],
  columnLabels,
  sourceLabels,
  onOpen,
  onAddChild,
  reloadKey = 0,
  translations,
}: RelatedFormsProps) {
  const all = useBuildpadTranslations((d) => d.forms, translations).integrations;
  const t = all.related;
  const { rows, skipped, loading, error, reload } = useRelatedForms({
    parentId,
    childCollections,
    parentField,
    fields: columns,
  });
  const firstLoad = useRef(true);
  useEffect(() => {
    if (firstLoad.current) {
      firstLoad.current = false;
      return;
    }
    void reload();
    // Reload only when the host bumps `reloadKey`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);
  const name = (s: string) => sourceLabels?.[s] ?? s;

  return (
    <Stack gap="xs" data-testid="related-forms">
      <Group justify="space-between">
        <Title order={5}>{t.title}</Title>
        {loading && <Loader size="xs" />}
        {onAddChild && parentId != null && (
          <Group gap={4}>
            {childCollections.map((c) => (
              <Button
                key={c}
                size="xs"
                variant="light"
                leftSection={<IconPlus size={12} />}
                onClick={() => onAddChild(c)}
                data-testid={`related-add-${c}`}
              >
                {childCollections.length > 1 ? `${t.addChild} ${name(c)}` : t.addChild}
              </Button>
            ))}
          </Group>
        )}
      </Group>
      {error && (
        <Alert color="red" icon={<IconAlertCircle size={16} />} title={t.failed}>
          {error}
        </Alert>
      )}
      {skipped.length > 0 && (
        <Alert color="yellow" variant="light">
          {interpolate(all.search.skipped, { sources: skipped.map((s) => name(s.source)).join(', ') })}
        </Alert>
      )}
      {!loading && !error && rows.length === 0 ? (
        <Text size="sm" c="dimmed" data-testid="related-empty">
          {t.empty}
        </Text>
      ) : (
        <Table highlightOnHover withTableBorder>
          <Table.Tbody>
            {rows.map((row) => (
              <Table.Tr
                key={`${row.source}:${row.id}`}
                onClick={() => onOpen?.(row)}
                style={{ cursor: onOpen ? 'pointer' : undefined }}
                data-testid={`related-row-${row.source}-${row.id}`}
              >
                <Table.Td>
                  <Badge variant="light" size="sm">
                    {name(row.source)}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  <Text size="sm" ff="monospace">
                    {String(row.id)}
                  </Text>
                </Table.Td>
                {columns.map((c) => (
                  <Table.Td key={c} title={columnLabels?.[c] ?? c}>
                    {row[c] == null ? '' : String(row[c])}
                  </Table.Td>
                ))}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Stack>
  );
}

export default RelatedForms;
