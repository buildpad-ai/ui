/**
 * SearchableFieldsPaletteGroup
 *
 * The designer palette's "Searchable fields" group (SG Enable FB-05): the
 * active searchable fields of the shared submission collection, listed as
 * template fields. Clicking one places it bound to its column (same key in
 * every form); its value is stored in that column only. Retired fields and
 * fields already placed are not listed.
 *
 * @package @buildpad/ui-forms
 */

'use client';

import { Badge, Group, Stack, Text, UnstyledButton } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { useBuildpadTranslations } from '@buildpad/services';
import {
  activeSearchableFields,
  type DeepPartial,
  type FormsTranslations,
} from '@buildpad/utils';
import type { SearchableField } from '@buildpad/types';

export interface SearchableFieldsPaletteGroupProps {
  /** Searchable fields (retired ones are left out). */
  fields: SearchableField[];
  /** Keys already placed in the form (left out). */
  placed?: Iterable<string>;
  /** Palette search text. */
  query?: string;
  onAdd: (field: SearchableField) => void;
  translations?: DeepPartial<FormsTranslations>;
}

export function SearchableFieldsPaletteGroup({
  fields,
  placed,
  query = '',
  onAdd,
  translations,
}: SearchableFieldsPaletteGroupProps) {
  const t = useBuildpadTranslations((d) => d.forms, translations).integrations;
  const taken = new Set(placed ?? []);
  const q = query.trim().toLowerCase();
  const list = activeSearchableFields(fields).filter(
    (f) =>
      !taken.has(f.key) &&
      (!q || f.key.includes(q) || f.label.toLowerCase().includes(q)),
  );

  return (
    <Stack gap={4} data-testid="palette-searchable">
      <Text size="xs" c="dimmed" fw={500}>
        {t.searchable.paletteTitle}
      </Text>
      {list.length === 0 ? (
        <Text size="xs" c="dimmed" py={4}>
          {activeSearchableFields(fields).length > 0 && !q
            ? t.searchable.paletteAllPlaced
            : t.searchable.paletteEmpty}
        </Text>
      ) : (
        list.map((f) => (
          <UnstyledButton
            key={f.key}
            onClick={() => onAdd(f)}
            data-testid={`palette-searchable-${f.key}`}
            p={6}
            style={{ borderRadius: 6, border: '1px dashed var(--mantine-color-gray-4)' }}
          >
            <Group justify="space-between" wrap="nowrap" gap="xs">
              <Group gap={6} wrap="nowrap" style={{ minWidth: 0 }}>
                <IconSearch size={14} color="var(--mantine-primary-color-filled)" />
                <Text size="xs" truncate>
                  {f.label}
                </Text>
              </Group>
              <Badge size="xs" variant="light" color="gray">
                {t.searchable.types[f.type] ?? f.type}
              </Badge>
            </Group>
          </UnstyledButton>
        ))
      )}
    </Stack>
  );
}

export default SearchableFieldsPaletteGroup;
