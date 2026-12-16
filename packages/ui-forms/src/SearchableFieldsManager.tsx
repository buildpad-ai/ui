/**
 * SearchableFieldsManager
 *
 * Admin screen for the searchable fields of a shared submission collection
 * (SG Enable FB-05 / FB-08): lists them, creates one (config row + indexed,
 * type-locked column through the schema API) and retires one (hidden from
 * the designer; the column and its values stay). The type of a field cannot
 * change once created.
 *
 * @package @buildpad/ui-forms
 */

'use client';

import { useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Group,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IconAlertCircle, IconLock, IconPlus } from '@tabler/icons-react';
import { SearchableFieldRefusedError, useSearchableFields } from '@buildpad/hooks';
import { useBuildpadTranslations } from '@buildpad/services';
import {
  checkSearchableField,
  interpolate,
  SEARCHABLE_FIELD_TYPES,
  type DeepPartial,
  type FormsTranslations,
} from '@buildpad/utils';
import type { SearchableFieldType } from '@buildpad/types';

export interface SearchableFieldsManagerProps {
  /** The shared submission collection. */
  collection: string;
  /** Config collection (default `fb_searchable_fields`). */
  configCollection?: string;
  translations?: DeepPartial<FormsTranslations>;
}

export function SearchableFieldsManager({
  collection,
  configCollection,
  translations,
}: SearchableFieldsManagerProps) {
  const t = useBuildpadTranslations((d) => d.forms, translations).integrations.searchable;
  const { fields, loading, error, create, retire } = useSearchableFields({ collection, configCollection });
  const [key, setKey] = useState('');
  const [label, setLabel] = useState('');
  const [type, setType] = useState<SearchableFieldType>('string');
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async () => {
    const p = checkSearchableField({ key, label, type, collection }, fields);
    if (p) {
      setProblem(t.problems[p]);
      return;
    }
    setSaving(true);
    setProblem(null);
    try {
      await create({ key, label, type });
      setKey('');
      setLabel('');
    } catch (err) {
      if (err instanceof SearchableFieldRefusedError) {
        setProblem(
          err.problem === 'type_conflict'
            ? interpolate(t.problems.type_conflict, { key, type, actual: err.actualType ?? '' })
            : t.problems[err.problem],
        );
      } else setProblem(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack gap="sm" data-testid="searchable-fields-manager">
      <Title order={4}>{t.manager.title}</Title>
      {error && (
        <Alert color="red" icon={<IconAlertCircle size={16} />}>
          {error}
        </Alert>
      )}
      <Table striped withTableBorder>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t.manager.key}</Table.Th>
            <Table.Th>{t.manager.label}</Table.Th>
            <Table.Th>{t.manager.type}</Table.Th>
            <Table.Th />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {fields.length === 0 && !loading && (
            <Table.Tr>
              <Table.Td colSpan={4}>
                <Text size="sm" c="dimmed">
                  {t.manager.empty}
                </Text>
              </Table.Td>
            </Table.Tr>
          )}
          {fields.map((f) => (
            <Table.Tr key={f.key} data-testid={`searchable-row-${f.key}`}>
              <Table.Td>
                <Text size="sm" ff="monospace">
                  {f.key}
                </Text>
              </Table.Td>
              <Table.Td>{f.label}</Table.Td>
              <Table.Td>
                <Group gap={4}>
                  <IconLock size={12} aria-label={t.manager.typeLocked} />
                  {t.types[f.type] ?? f.type}
                </Group>
              </Table.Td>
              <Table.Td>
                {f.status === 'retired' ? (
                  <Badge color="gray" variant="light">
                    {t.manager.retired}
                  </Badge>
                ) : (
                  <Button
                    size="xs"
                    variant="subtle"
                    color="red"
                    onClick={() => void retire(f)}
                    data-testid={`searchable-retire-${f.key}`}
                  >
                    {t.manager.retire}
                  </Button>
                )}
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
      <Group align="flex-end" wrap="wrap">
        <TextInput
          label={t.manager.key}
          description={t.manager.keyHelp}
          value={key}
          onChange={(e) => setKey(e.currentTarget.value.trim())}
          data-testid="searchable-new-key"
        />
        <TextInput
          label={t.manager.label}
          value={label}
          onChange={(e) => setLabel(e.currentTarget.value)}
          data-testid="searchable-new-label"
        />
        <Select
          label={t.manager.type}
          description={t.manager.typeLocked}
          data={SEARCHABLE_FIELD_TYPES.map((v) => ({ value: v, label: t.types[v] }))}
          value={type}
          onChange={(v) => v && setType(v as SearchableFieldType)}
          allowDeselect={false}
        />
        <Button
          leftSection={<IconPlus size={14} />}
          onClick={() => void submit()}
          loading={saving}
          data-testid="searchable-create"
        >
          {t.manager.create}
        </Button>
      </Group>
      {problem && (
        <Alert color="red" icon={<IconAlertCircle size={16} />} data-testid="searchable-problem">
          {problem}
        </Alert>
      )}
    </Stack>
  );
}

export default SearchableFieldsManager;
