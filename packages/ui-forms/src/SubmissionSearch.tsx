/**
 * SubmissionSearch
 *
 * Structured search across submission collections (SG Enable FB-13) over the
 * Engine's `POST /api/search/items`: a filter builder on the searchable
 * fields (field + operator + value, all must hold), sort, paging, and a
 * result table whose rows open the record. Each source is read with the
 * user's own permissions; sources they cannot read are named as left out,
 * and values they may not read show empty.
 *
 * @package @buildpad/ui-forms
 */

'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Anchor,
  Badge,
  Button,
  Group,
  Loader,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
  Tooltip,
} from '@mantine/core';
import { IconAlertCircle, IconPlus, IconSearch, IconTrash } from '@tabler/icons-react';
import { useFormDefinitions, useSearchableFields, useSubmissionSearch } from '@buildpad/hooks';
import { useBuildpadTranslations } from '@buildpad/services';
import {
  activeSearchableFields,
  buildSearchRequest,
  formatFieldValue,
  interpolate,
  operatorsForType,
  type DeepPartial,
  type FormsTranslations,
  type SearchCondition,
  type SearchOperator,
} from '@buildpad/utils';
import type { Field, SearchableField, SearchItemsRow } from '@buildpad/types';

export interface SubmissionSearchProps {
  /** Submission collections to search (1–16). */
  sources: string[];
  /**
   * Searchable fields the filter builder offers. Default: the active fields
   * of `fb_searchable_fields` (every collection).
   */
  searchableFields?: SearchableField[];
  /** Config collection when loading the fields (default `fb_searchable_fields`). */
  configCollection?: string;
  /** Columns shown (present in every source). Default: the searchable fields' keys. */
  columns?: string[];
  /** Column headings by key (default: the searchable field's label, else the key). */
  columnLabels?: Record<string, string>;
  /** Display name per source collection (default the collection name). */
  sourceLabels?: Record<string, string>;
  /** Sort column (need not be shown; it is always requested). Default `id`. */
  sortField?: string;
  /**
   * Field holding the form key stamped on each row. Its value is shown as the
   * form name in the Form column (the key as a tooltip) and it is not shown
   * as a column of its own. Default `fb_form_key`.
   */
  formKeyField?: string;
  /** Form name per form key. Default: read from the definitions collection. */
  formNames?: Record<string, string>;
  /** Definitions collection read for form names (default `fb_definitions`). */
  formsCollection?: string;
  /** Short record reference shown per row. Default: first 8 characters of the id. */
  formatReference?: (row: SearchItemsRow) => string;
  /** Link of a row (the reference renders as a link to it). */
  getRowHref?: (row: SearchItemsRow) => string | null | undefined;
  /** Page size (≤ 200). Default 25. */
  pageSize?: number;
  /** Open a result row. */
  onOpen?: (row: SearchItemsRow) => void;
  /** Run the empty search on mount. Default `true`. */
  searchOnMount?: boolean;
  translations?: DeepPartial<FormsTranslations>;
}

const ISO_DATETIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const SYSTEM_DATETIME_FIELDS = new Set(['created_at', 'updated_at', 'date_created', 'date_updated']);

function display(v: unknown, yes: string, no: string, type?: string): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean') return v ? yes : no;
  if (typeof v === 'string' && (type === 'datetime' || (type !== 'date' && ISO_DATETIME.test(v)))) {
    const out = formatFieldValue(v, { field: '', type: 'timestamp' } as unknown as Field);
    return out === 'Invalid Date' ? v : out;
  }
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

/** Default short reference: the first 8 characters of the id. */
export function shortReference(row: Pick<SearchItemsRow, 'id'>): string {
  const id = String(row.id ?? '');
  return id.length > 8 ? id.slice(0, 8) : id;
}

function coerce(field: SearchableField | undefined, raw: string): unknown {
  if (!field) return raw;
  if (field.type === 'integer' || field.type === 'decimal') {
    const n = Number(raw);
    return raw.trim() === '' || Number.isNaN(n) ? raw : n;
  }
  if (field.type === 'boolean') return raw === 'true';
  return raw;
}

export function SubmissionSearch({
  sources,
  searchableFields,
  configCollection,
  columns,
  columnLabels,
  sourceLabels,
  sortField = 'id',
  formKeyField = 'fb_form_key',
  formNames,
  formsCollection,
  formatReference = shortReference,
  getRowHref,
  pageSize = 25,
  onOpen,
  searchOnMount = true,
  translations,
}: SubmissionSearchProps) {
  const t = useBuildpadTranslations((d) => d.forms, translations).integrations.search;
  const loaded = useSearchableFields({ configCollection, enabled: !searchableFields });
  const fields = useMemo(() => {
    const all = activeSearchableFields(searchableFields ?? loaded.fields);
    const seen = new Set<string>();
    return all.filter((f) => (seen.has(f.key) ? false : (seen.add(f.key), true)));
  }, [searchableFields, loaded.fields]);
  const byKey = useMemo(() => new Map(fields.map((f) => [f.key, f])), [fields]);
  const shownColumns = (columns ?? fields.map((f) => f.key)).filter((c) => c !== formKeyField && c !== 'id');
  // The search API returns id and source on every row and refuses them in fields.
  const requestedFields = [...new Set([formKeyField, sortField, ...shownColumns])].filter((f) => f !== 'id' && f !== 'source');

  const defs = useFormDefinitions(formsCollection);
  const [loadedNames, setLoadedNames] = useState<Record<string, string>>({});
  const listDefs = defs.list;
  useEffect(() => {
    if (formNames) return;
    let live = true;
    listDefs()
      .then((all) => {
        if (!live) return;
        const map: Record<string, string> = {};
        for (const d of all) if (d.key) map[d.key] = d.name;
        setLoadedNames(map);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [formNames, listDefs]);
  const names = formNames ?? loadedNames;

  const [conditions, setConditions] = useState<(SearchCondition & { raw: string })[]>([]);
  const [descending, setDescending] = useState(true);
  const [page, setPage] = useState(0);
  const { result, loading, error, search } = useSubmissionSearch();

  const run = (toPage: number) => {
    setPage(toPage);
    void search(
      buildSearchRequest({
        sources,
        conditions: conditions.map(({ raw, ...c }) => ({ ...c, value: coerce(byKey.get(c.field), raw) })),
        fields: requestedFields,
        sort: [`${descending ? '-' : ''}${sortField}`],
        limit: pageSize,
        offset: toPage * pageSize,
      }),
    );
  };

  const sourcesKey = sources.join(',');
  useEffect(() => {
    if (searchOnMount && sources.length > 0) run(0);
    // Re-run only when the sources change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourcesKey, searchOnMount]);

  const addCondition = () => {
    const first = fields[0];
    if (!first) return;
    setConditions((c) => [...c, { field: first.key, operator: operatorsForType(first.type)[0], raw: '' }]);
  };
  const patch = (i: number, p: Partial<SearchCondition & { raw: string }>) =>
    setConditions((c) => c.map((x, j) => (j === i ? { ...x, ...p } : x)));

  const total = result?.meta.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const label = (key: string) => columnLabels?.[key] ?? byKey.get(key)?.label ?? key;

  return (
    <Stack gap="sm" data-testid="submission-search">
      <Title order={4}>{t.title}</Title>
      {conditions.map((c, i) => {
        const f = byKey.get(c.field);
        const ops = f ? operatorsForType(f.type) : (['_eq'] as SearchOperator[]);
        const noValue = c.operator === '_null' || c.operator === '_nnull';
        return (
          <Group key={i} gap="xs" align="flex-end" data-testid={`search-condition-${i}`}>
            <Select
              size="xs"
              label={t.field}
              data={fields.map((x) => ({ value: x.key, label: x.label }))}
              value={c.field}
              allowDeselect={false}
              onChange={(v) => {
                const nf = v ? byKey.get(v) : undefined;
                if (nf) patch(i, { field: nf.key, operator: operatorsForType(nf.type)[0], raw: '' });
              }}
            />
            <Select
              size="xs"
              label={t.operator}
              data={ops.map((o) => ({ value: o, label: t.operators[o] }))}
              value={c.operator}
              allowDeselect={false}
              onChange={(v) => v && patch(i, { operator: v as SearchOperator })}
            />
            {!noValue &&
              (f?.type === 'boolean' ? (
                <Select
                  size="xs"
                  label={t.value}
                  data={[
                    { value: 'true', label: t.yes },
                    { value: 'false', label: t.no },
                  ]}
                  value={c.raw || null}
                  onChange={(v) => patch(i, { raw: v ?? '' })}
                />
              ) : (
                <TextInput
                  size="xs"
                  label={t.value}
                  type={f?.type === 'date' ? 'date' : f?.type === 'datetime' ? 'datetime-local' : 'text'}
                  value={c.raw}
                  onChange={(e) => patch(i, { raw: e.currentTarget.value })}
                  data-testid={`search-value-${i}`}
                />
              ))}
            <ActionIcon
              variant="subtle"
              color="red"
              aria-label={t.removeCondition}
              onClick={() => setConditions((x) => x.filter((_, j) => j !== i))}
            >
              <IconTrash size={14} />
            </ActionIcon>
          </Group>
        );
      })}
      <Group gap="xs">
        <Button
          size="xs"
          variant="default"
          leftSection={<IconPlus size={14} />}
          onClick={addCondition}
          disabled={fields.length === 0}
          data-testid="search-add-condition"
        >
          {t.addCondition}
        </Button>
        <Select
          size="xs"
          aria-label={t.sortBy}
          data={[
            { value: 'desc', label: `${label(sortField)} — ${t.newestFirst}` },
            { value: 'asc', label: `${label(sortField)} — ${t.oldestFirst}` },
          ]}
          value={descending ? 'desc' : 'asc'}
          allowDeselect={false}
          onChange={(v) => setDescending(v !== 'asc')}
        />
        <Button size="xs" leftSection={<IconSearch size={14} />} onClick={() => run(0)} data-testid="search-run">
          {t.search}
        </Button>
        <Button
          size="xs"
          variant="subtle"
          onClick={() => {
            setConditions([]);
          }}
        >
          {t.reset}
        </Button>
        {loading && <Loader size="xs" />}
      </Group>

      {error && (
        <Alert color="red" icon={<IconAlertCircle size={16} />} title={t.failed}>
          {error}
        </Alert>
      )}
      {result && result.meta.skipped.length > 0 && (
        <Alert color="yellow" variant="light" data-testid="search-skipped">
          {interpolate(t.skipped, {
            sources: result.meta.skipped.map((s) => sourceLabels?.[s.source] ?? s.source).join(', '),
          })}
        </Alert>
      )}

      {result && (
        <>
          <Text size="xs" c="dimmed" data-testid="search-total">
            {interpolate(t.total, { total })}
          </Text>
          <Table striped highlightOnHover withTableBorder>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>{t.reference}</Table.Th>
                <Table.Th>{t.source}</Table.Th>
                {shownColumns.map((c) => (
                  <Table.Th key={c}>{label(c)}</Table.Th>
                ))}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {result.data.length === 0 ? (
                <Table.Tr>
                  <Table.Td colSpan={shownColumns.length + 2}>
                    <Text size="sm" c="dimmed">
                      {t.noResults}
                    </Text>
                  </Table.Td>
                </Table.Tr>
              ) : (
                result.data.map((row) => {
                  const href = getRowHref?.(row) ?? undefined;
                  const formKey = row[formKeyField] == null ? '' : String(row[formKeyField]);
                  const sourceName = sourceLabels?.[row.source] ?? row.source;
                  const formName = formKey ? (names[formKey] ?? formKey) : sourceName;
                  const tip = formKey ? (sources.length > 1 ? `${formKey} · ${sourceName}` : formKey) : row.source;
                  return (
                  <Table.Tr
                    key={`${row.source}:${row.id}`}
                    onClick={() => {
                      if (onOpen) onOpen(row);
                      else if (href && typeof window !== 'undefined') window.location.assign(href);
                    }}
                    style={{ cursor: onOpen || href ? 'pointer' : undefined }}
                    data-testid={`search-row-${row.source}-${row.id}`}
                  >
                    <Table.Td data-testid={`search-ref-${row.source}-${row.id}`}>
                      <Tooltip label={String(row.id)} withinPortal>
                        {href ? (
                          <Anchor href={href} size="sm" ff="monospace" onClick={(e) => e.stopPropagation()}>
                            {formatReference(row)}
                          </Anchor>
                        ) : (
                          <Text size="sm" ff="monospace">
                            {formatReference(row)}
                          </Text>
                        )}
                      </Tooltip>
                    </Table.Td>
                    <Table.Td data-testid={`search-form-${row.source}-${row.id}`}>
                      <Tooltip label={tip} withinPortal>
                        <Badge variant="light" size="sm" title={tip}>
                          {formName}
                        </Badge>
                      </Tooltip>
                    </Table.Td>
                    {shownColumns.map((c) => (
                      <Table.Td key={c}>
                        {display(row[c], t.yes, t.no, byKey.get(c)?.type ?? (SYSTEM_DATETIME_FIELDS.has(c) ? 'datetime' : undefined))}
                      </Table.Td>
                    ))}
                  </Table.Tr>
                  );
                })
              )}
            </Table.Tbody>
          </Table>
          {pages > 1 && (
            <Group gap="xs" justify="flex-end">
              <Button size="xs" variant="default" disabled={page === 0} onClick={() => run(page - 1)}>
                {t.previous}
              </Button>
              <Text size="xs">
                {page + 1} / {pages}
              </Text>
              <Button
                size="xs"
                variant="default"
                disabled={page + 1 >= pages}
                onClick={() => run(page + 1)}
                data-testid="search-next"
              >
                {t.next}
              </Button>
            </Group>
          )}
        </>
      )}
    </Stack>
  );
}

export default SubmissionSearch;
