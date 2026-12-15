/**
 * Repeater Interface Component
 *
 * A repeating group (`repeater` interface): rows of child fields, saved as a
 * JSON array of objects keyed by the children's `field`. Used by the form
 * builder's "Repeating group" element, whose value lives in the extras JSON.
 *
 * Children are plain controls by type (text, long text, number, yes/no,
 * date), so the component needs no form renderer of its own. Read-only mode
 * shows the rows as a table.
 */

'use client';

import { useCallback } from 'react';
import {
  ActionIcon,
  Box,
  Button,
  Checkbox,
  Group,
  NumberInput,
  Stack,
  Table,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { useBuildpadTranslations } from '@buildpad/services';
import { interpolate, type DeepPartial, type InterfacesTranslations } from '@buildpad/utils';

/** One child field of a row. */
export interface RepeaterField {
  field: string;
  name?: string;
  type?: 'string' | 'text' | 'integer' | 'decimal' | 'boolean' | 'date';
  required?: boolean;
}

export type RepeaterRow = Record<string, unknown>;

export interface RepeaterProps {
  /** The rows (a non-array value is shown as no rows). */
  value?: RepeaterRow[] | null;
  onChange?: (value: RepeaterRow[] | null) => void;
  /** Child fields of each row (`meta.options.fields`). */
  fields?: RepeaterField[];
  /** Label of the add button (`meta.options.addLabel`). */
  addLabel?: string;
  /** Most rows allowed (`meta.options.limit`). */
  limit?: number;
  disabled?: boolean;
  readOnly?: boolean;
  error?: string;
  'aria-label'?: string;
  'data-testid'?: string;
  translations?: DeepPartial<InterfacesTranslations['repeater']>;
}

function label(f: RepeaterField): string {
  return f.name || f.field;
}

function display(v: unknown, f: RepeaterField, yes: string, no: string): string {
  if (v === null || v === undefined || v === '') return '';
  if (f.type === 'boolean') return v ? yes : no;
  return String(v);
}

export function Repeater({
  value,
  onChange,
  fields = [],
  addLabel,
  limit,
  disabled = false,
  readOnly = false,
  error,
  'aria-label': ariaLabel,
  'data-testid': testId,
  translations,
}: RepeaterProps) {
  const t = useBuildpadTranslations((d) => d.interfaces.repeater, translations);
  const rows = Array.isArray(value) ? value : [];
  const locked = readOnly || disabled || !onChange;

  const setRows = useCallback(
    (next: RepeaterRow[]) => onChange?.(next.length ? next : null),
    [onChange],
  );

  const setCell = (rowIndex: number, key: string, cell: unknown) => {
    setRows(rows.map((r, i) => (i === rowIndex ? { ...r, [key]: cell } : r)));
  };

  if (locked) {
    return (
      <Box data-testid={testId} aria-label={ariaLabel}>
        {rows.length === 0 ? (
          <Text size="sm" c="dimmed">
            {t.empty}
          </Text>
        ) : (
          <Table withTableBorder withColumnBorders>
            <Table.Thead>
              <Table.Tr>
                {fields.map((f) => (
                  <Table.Th key={f.field}>{label(f)}</Table.Th>
                ))}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((r, i) => (
                <Table.Tr key={i}>
                  {fields.map((f) => (
                    <Table.Td key={f.field}>{display(r?.[f.field], f, t.yes, t.no)}</Table.Td>
                  ))}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </Box>
    );
  }

  const canAdd = limit == null || rows.length < limit;

  return (
    <Stack gap="xs" data-testid={testId} aria-label={ariaLabel} role="group">
      {rows.length === 0 && (
        <Text size="sm" c="dimmed">
          {t.empty}
        </Text>
      )}
      {rows.map((row, i) => (
        <Group key={i} align="flex-end" wrap="nowrap" gap="xs" data-testid={`${testId ?? 'repeater'}-row-${i}`}>
          {fields.map((f) => {
            const v = row?.[f.field];
            const common = {
              label: label(f),
              required: f.required,
              style: { flex: 1 },
            };
            switch (f.type) {
              case 'integer':
              case 'decimal':
                return (
                  <NumberInput
                    key={f.field}
                    {...common}
                    value={typeof v === 'number' ? v : ''}
                    allowDecimal={f.type === 'decimal'}
                    onChange={(n) => setCell(i, f.field, typeof n === 'number' ? n : null)}
                  />
                );
              case 'boolean':
                return (
                  <Checkbox
                    key={f.field}
                    label={label(f)}
                    checked={v === true}
                    onChange={(e) => setCell(i, f.field, e.currentTarget.checked)}
                    style={{ flex: 1 }}
                  />
                );
              case 'text':
                return (
                  <Textarea
                    key={f.field}
                    {...common}
                    autosize
                    minRows={1}
                    value={typeof v === 'string' ? v : ''}
                    onChange={(e) => setCell(i, f.field, e.currentTarget.value)}
                  />
                );
              case 'date':
                return (
                  <TextInput
                    key={f.field}
                    {...common}
                    type="date"
                    value={typeof v === 'string' ? v : ''}
                    onChange={(e) => setCell(i, f.field, e.currentTarget.value || null)}
                  />
                );
              default:
                return (
                  <TextInput
                    key={f.field}
                    {...common}
                    value={typeof v === 'string' ? v : v == null ? '' : String(v)}
                    onChange={(e) => setCell(i, f.field, e.currentTarget.value)}
                  />
                );
            }
          })}
          <ActionIcon
            variant="subtle"
            color="red"
            aria-label={interpolate(t.removeRow, { row: i + 1 })}
            onClick={() => setRows(rows.filter((_, j) => j !== i))}
            data-testid={`${testId ?? 'repeater'}-remove-${i}`}
          >
            <IconTrash size={16} />
          </ActionIcon>
        </Group>
      ))}
      {canAdd && (
        <Group>
          <Button
            size="xs"
            variant="light"
            leftSection={<IconPlus size={14} />}
            onClick={() => setRows([...rows, {}])}
            data-testid={`${testId ?? 'repeater'}-add`}
          >
            {addLabel || t.addRow}
          </Button>
        </Group>
      )}
      {error && (
        <Text size="xs" c="red">
          {error}
        </Text>
      )}
    </Stack>
  );
}

export default Repeater;
