'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiRequest, ItemsService } from '@buildpad/services';
import type { AnyItem, Field, SearchableField, SearchableFieldType } from '@buildpad/types';
import {
  activeSearchableFields,
  checkSearchableField,
  DEFAULT_SEARCHABLE_FIELDS_COLLECTION,
  fieldSpecToDaaSField,
  searchableFieldSpec,
  searchableTypeMatches,
  type SearchableFieldProblem,
} from '@buildpad/utils';

/**
 * Searchable fields (SG Enable FB-05 / FB-08)
 *
 * A searchable field is set up once for the shared submission collection: a
 * row in the `fb_searchable_fields` config collection plus a typed, indexed
 * column on the submission collection, created through the schema API with
 * field meta `type_locked: true` (the Engine then refuses a type change,
 * 409 FIELD_TYPE_LOCKED). Every form places it by the same key and stores its
 * value in that column only. Retiring hides it from the designer; the column
 * and its data stay.
 *
 * @package @buildpad/hooks
 */

/** Large finite cap (this DaaS reads `limit: -1` literally). */
const MAX_ROWS = 10000;

/** Refused: the input is invalid, or its column exists with another type. */
export class SearchableFieldRefusedError extends Error {
  readonly problem: SearchableFieldProblem | 'type_conflict';
  /** Type of the existing column (type_conflict only). */
  readonly actualType?: string;
  constructor(problem: SearchableFieldProblem | 'type_conflict', message: string, actualType?: string) {
    super(message);
    this.name = 'SearchableFieldRefusedError';
    this.problem = problem;
    this.actualType = actualType;
  }
}

export interface SearchableFieldsOptions {
  /** Config collection. Default `fb_searchable_fields`. */
  configCollection?: string;
}

/** Item row → `SearchableField`. */
export function rowToSearchableField(row: AnyItem): SearchableField {
  return {
    id: row.id as string | number | undefined,
    key: String(row.key ?? ''),
    label: String(row.label ?? row.key ?? ''),
    type: String(row.type ?? 'string') as SearchableFieldType,
    collection: String(row.collection ?? ''),
    status: row.status === 'retired' ? 'retired' : 'active',
    sort: (row.sort as number | null | undefined) ?? null,
  };
}

/** Every searchable field (active and retired). */
export async function listSearchableFields(opts: SearchableFieldsOptions = {}): Promise<SearchableField[]> {
  const svc = new ItemsService(opts.configCollection ?? DEFAULT_SEARCHABLE_FIELDS_COLLECTION);
  const res = await svc.readByQuery({ limit: MAX_ROWS, sort: ['sort', 'label'] });
  return (res.data ?? []).map(rowToSearchableField);
}

async function readColumn(collection: string, field: string): Promise<Field | null> {
  try {
    const res = await apiRequest<{ data: Field } | Field | null>(`/api/fields/${collection}/${field}`);
    const f = (res as { data: Field } | null)?.data ?? (res as Field | null);
    return f?.field ? f : null;
  } catch (err) {
    const status = (err as { status?: unknown } | null)?.status;
    if (status === 404 || status === 403) return null;
    throw err;
  }
}

/**
 * Create a searchable field (admin): checks the input, creates the indexed,
 * type-locked column on the submission collection (or adopts an existing
 * column of the same type) and then the config row. Refused when the key is
 * taken or the column exists with another type.
 */
export async function createSearchableField(
  input: { key: string; label: string; type: SearchableFieldType; collection: string; sort?: number | null },
  opts: SearchableFieldsOptions = {},
): Promise<SearchableField> {
  const existing = await listSearchableFields(opts);
  const problem = checkSearchableField(input, existing);
  if (problem) throw new SearchableFieldRefusedError(problem, `Cannot create searchable field "${input.key}": ${problem}`);

  const column = await readColumn(input.collection, input.key);
  if (column) {
    if (!searchableTypeMatches(input.type, column.type)) {
      throw new SearchableFieldRefusedError(
        'type_conflict',
        `Column "${input.collection}.${input.key}" already exists as ${column.type}`,
        column.type,
      );
    }
    // Adopt it: lock its type and index it, as a new searchable column is.
    const indexed = Boolean((column.schema as { has_index?: boolean } | null | undefined)?.has_index);
    await apiRequest(`/api/fields/${input.collection}/${input.key}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        meta: { ...(column.meta ?? {}), type_locked: true },
        ...(indexed ? {} : { add_index: true }),
      }),
    });
  } else {
    const body = fieldSpecToDaaSField(input.collection, searchableFieldSpec(input));
    await apiRequest(`/api/fields/${input.collection}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, meta: { ...body.meta, type_locked: true } }),
    });
  }

  const svc = new ItemsService(opts.configCollection ?? DEFAULT_SEARCHABLE_FIELDS_COLLECTION);
  // A retired row of the same key and collection is brought back instead of duplicated.
  const retired = existing.find(
    (f) => f.key === input.key && f.collection === input.collection && f.status === 'retired' && f.id != null,
  );
  if (retired) {
    const row = await svc.updateOne(retired.id as string | number, {
      label: input.label.trim(),
      type: input.type,
      status: 'active',
      sort: input.sort ?? null,
    });
    return rowToSearchableField(row as AnyItem);
  }
  const row = await svc.createOne({
    key: input.key,
    label: input.label.trim(),
    type: input.type,
    collection: input.collection,
    status: 'active',
    sort: input.sort ?? null,
  });
  return rowToSearchableField(row as AnyItem);
}

/**
 * Retire a searchable field: it no longer appears in the designer. Its column,
 * index and stored values stay, and forms that already placed it keep working.
 */
export async function retireSearchableField(
  field: Pick<SearchableField, 'id' | 'key'> & { collection?: string },
  opts: SearchableFieldsOptions = {},
): Promise<void> {
  const svc = new ItemsService(opts.configCollection ?? DEFAULT_SEARCHABLE_FIELDS_COLLECTION);
  let id = field.id;
  if (id == null) {
    const res = await svc.readByQuery({
      filter: field.collection
        ? { _and: [{ key: { _eq: field.key } }, { collection: { _eq: field.collection } }] }
        : { key: { _eq: field.key } },
      limit: 1,
    });
    id = res.data?.[0]?.id as string | number | undefined;
    if (id == null) throw new Error(`Searchable field "${field.key}" not found`);
  }
  await svc.updateOne(id, { status: 'retired' });
}

export interface UseSearchableFieldsOptions extends SearchableFieldsOptions {
  /** Only fields of this submission collection. */
  collection?: string;
  /** Load on mount. Default `true`. */
  enabled?: boolean;
}

export interface UseSearchableFieldsReturn {
  /** Every field (active and retired) of the collection. */
  fields: SearchableField[];
  /** Active fields only, in order. */
  active: SearchableField[];
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  create: (input: { key: string; label: string; type: SearchableFieldType; sort?: number | null; collection?: string }) => Promise<SearchableField>;
  retire: (field: Pick<SearchableField, 'id' | 'key'>) => Promise<void>;
}

/** Load and manage the searchable fields of a submission collection. */
export function useSearchableFields(options: UseSearchableFieldsOptions = {}): UseSearchableFieldsReturn {
  const { configCollection, collection, enabled = true } = options;
  const [fields, setFields] = useState<SearchableField[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const all = await listSearchableFields({ configCollection });
      setFields(collection ? all.filter((f) => f.collection === collection) : all);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setFields([]);
    } finally {
      setLoading(false);
    }
  }, [configCollection, collection]);

  useEffect(() => {
    if (enabled) void reload();
  }, [enabled, reload]);

  const create = useCallback<UseSearchableFieldsReturn['create']>(
    async (input) => {
      const target = input.collection ?? collection;
      if (!target) throw new SearchableFieldRefusedError('collection_missing', 'No submission collection');
      const created = await createSearchableField({ ...input, collection: target }, { configCollection });
      await reload();
      return created;
    },
    [collection, configCollection, reload],
  );

  const retire = useCallback<UseSearchableFieldsReturn['retire']>(
    async (field) => {
      await retireSearchableField(field, { configCollection });
      await reload();
    },
    [configCollection, reload],
  );

  return { fields, active: activeSearchableFields(fields), loading, error, reload, create, retire };
}
