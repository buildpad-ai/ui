/**
 * Form integrations — pure helpers (SG Enable batch 2).
 *
 * - FB-05 / FB-08 searchable fields: key/type checks, the column payload
 *   (indexed, `type_locked`) and the field config a placed searchable field
 *   becomes (stored in its column only).
 * - FB-13 structured search: a filter built from simple conditions on
 *   searchable fields and the `POST /api/search/items` body.
 * - FB-10 parent link: the parent field placed read-only in the form and
 *   pre-filled on create.
 * - FB-03 API integration groups: write back only the returned keys that are
 *   fields of the group.
 * - FB-15 configuration transport: the `config_collection` / `config_key`
 *   meta of the `fb_*` config collections.
 *
 * @package @buildpad/utils
 */

import type {
  ConfigCollectionMeta,
  FieldSpec,
  FormApiGroup,
  FormDefinition,
  FormFieldConfig,
  FormParentLink,
  SearchableField,
  SearchableFieldType,
  SearchItemsRequest,
} from '@buildpad/types';

// ---------------------------------------------------------------------------
// Searchable fields (FB-05 / FB-08)
// ---------------------------------------------------------------------------

/** Default config collection of searchable fields. */
export const DEFAULT_SEARCHABLE_FIELDS_COLLECTION = 'fb_searchable_fields';

/** Allowed key of a searchable field (a Postgres-safe column name). */
export const SEARCHABLE_FIELD_KEY_PATTERN = /^[a-z][a-z0-9_]{0,62}$/;

/** Every searchable field type, in menu order. */
export const SEARCHABLE_FIELD_TYPES: readonly SearchableFieldType[] = [
  'string',
  'text',
  'integer',
  'decimal',
  'date',
  'datetime',
  'boolean',
  'uuid',
];

/** DaaS field type of each searchable type. */
const DAAS_TYPE: Record<SearchableFieldType, string> = {
  string: 'string',
  text: 'text',
  integer: 'integer',
  decimal: 'decimal',
  date: 'date',
  datetime: 'dateTime',
  boolean: 'boolean',
  uuid: 'uuid',
};

/** The DaaS field type a searchable field's column is created with. */
export function searchableDaaSType(type: SearchableFieldType): string {
  return DAAS_TYPE[type];
}

/** Whether a DaaS field type matches a searchable type (case-insensitive, `timestamp` counts as datetime). */
export function searchableTypeMatches(type: SearchableFieldType, daasType: string | undefined): boolean {
  const t = (daasType ?? '').toLowerCase();
  if (type === 'datetime') return t === 'datetime' || t === 'timestamp';
  return t === DAAS_TYPE[type].toLowerCase();
}

/** A problem with a new searchable field, or null when it may be created. */
export type SearchableFieldProblem =
  | 'key_invalid'
  | 'key_taken'
  | 'type_invalid'
  | 'label_missing'
  | 'collection_missing';

/** Check a new searchable field against the existing ones. */
export function checkSearchableField(
  input: Pick<SearchableField, 'key' | 'label' | 'type' | 'collection'>,
  existing: Pick<SearchableField, 'key' | 'collection' | 'status'>[] = [],
): SearchableFieldProblem | null {
  if (!SEARCHABLE_FIELD_KEY_PATTERN.test(input.key)) return 'key_invalid';
  if (!(SEARCHABLE_FIELD_TYPES as readonly string[]).includes(input.type)) return 'type_invalid';
  if (!input.label?.trim()) return 'label_missing';
  if (!input.collection?.trim()) return 'collection_missing';
  // Unique per submission collection; a retired row does not block (it is reused).
  if (existing.some((f) => f.key === input.key && f.collection === input.collection && f.status !== 'retired')) {
    return 'key_taken';
  }
  return null;
}

/** The column spec of a searchable field: typed and indexed. */
export function searchableFieldSpec(field: Pick<SearchableField, 'key' | 'label' | 'type'>): FieldSpec {
  return {
    field: field.key,
    type: searchableDaaSType(field.type),
    label: field.label,
    addIndex: true,
  };
}

/** Active searchable fields of a collection, in `sort` then label order. */
export function activeSearchableFields(
  fields: SearchableField[],
  collection?: string,
): SearchableField[] {
  return fields
    .filter((f) => f.status === 'active' && (!collection || f.collection === collection))
    .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || a.label.localeCompare(b.label));
}

/**
 * The field config a searchable field is placed as: bound to its column by
 * key (the same key in every form), stored in that column only.
 */
export function createSearchableFieldConfig(field: Pick<SearchableField, 'key'>): FormFieldConfig {
  return { field: field.key, store: 'column', searchable: field.key };
}

// ---------------------------------------------------------------------------
// Structured search (FB-13)
// ---------------------------------------------------------------------------

/** Most sources one search may name. */
export const SEARCH_MAX_SOURCES = 16;
/** Largest page of one search. */
export const SEARCH_MAX_LIMIT = 200;

/** Operators offered for a condition on a searchable field. */
export type SearchOperator = '_eq' | '_neq' | '_contains' | '_gt' | '_gte' | '_lt' | '_lte' | '_null' | '_nnull';

/** One condition of the search filter builder. */
export interface SearchCondition {
  field: string;
  operator: SearchOperator;
  value?: unknown;
}

/** Operators that make sense for a searchable type. */
export function operatorsForType(type: SearchableFieldType): SearchOperator[] {
  switch (type) {
    case 'string':
    case 'text':
      return ['_contains', '_eq', '_neq', '_null', '_nnull'];
    case 'integer':
    case 'decimal':
    case 'date':
    case 'datetime':
      return ['_eq', '_neq', '_gt', '_gte', '_lt', '_lte', '_null', '_nnull'];
    case 'boolean':
    case 'uuid':
      return ['_eq', '_neq', '_null', '_nnull'];
  }
}

function isBlank(v: unknown): boolean {
  return v === undefined || v === null || v === '';
}

/**
 * The filter object of a list of conditions (all must hold). Conditions
 * without a value are left out, except `_null` / `_nnull`. Null when none is left.
 */
export function buildSearchFilter(conditions: SearchCondition[]): Record<string, unknown> | null {
  const parts = conditions
    .filter((c) => c.field && (c.operator === '_null' || c.operator === '_nnull' || !isBlank(c.value)))
    .map((c) => ({
      [c.field]: { [c.operator]: c.operator === '_null' || c.operator === '_nnull' ? true : c.value },
    }));
  if (parts.length === 0) return null;
  return parts.length === 1 ? parts[0] : { _and: parts };
}

/** The `POST /api/search/items` body, with sources de-duplicated and the limit capped. */
export function buildSearchRequest(params: {
  sources: string[];
  conditions?: SearchCondition[];
  filter?: Record<string, unknown> | null;
  fields?: string[];
  sort?: string[];
  limit?: number;
  offset?: number;
}): SearchItemsRequest {
  const sources = [...new Set(params.sources.filter(Boolean))];
  if (sources.length === 0) throw new Error('A search needs at least one source collection');
  if (sources.length > SEARCH_MAX_SOURCES)
    throw new Error(`A search may name at most ${SEARCH_MAX_SOURCES} source collections`);
  const filter = params.filter ?? buildSearchFilter(params.conditions ?? []);
  const body: SearchItemsRequest = { sources };
  if (filter) body.filter = filter;
  if (params.fields?.length) body.fields = [...new Set(params.fields)];
  if (params.sort?.length) body.sort = params.sort;
  body.limit = Math.min(Math.max(1, params.limit ?? 25), SEARCH_MAX_LIMIT);
  if (params.offset) body.offset = Math.max(0, params.offset);
  return body;
}

// ---------------------------------------------------------------------------
// Parent link (FB-10)
// ---------------------------------------------------------------------------

/** Default many-to-one field of a parent link. */
export const DEFAULT_PARENT_FIELD = 'parent';

/** The parent field of a link (default `parent`). */
export function parentFieldOf(link: FormParentLink | null | undefined): string | null {
  if (!link?.collection) return null;
  return link.field || DEFAULT_PARENT_FIELD;
}

/**
 * The definition with its parent field placed read-only (it is set on create
 * and immutable afterwards). Unchanged when the form has no parent link.
 */
export function withParentField(definition: FormDefinition): FormDefinition {
  const field = parentFieldOf(definition.parent_link);
  if (!field) return definition;
  let found = false;
  const sections = definition.sections.map((s) => ({
    ...s,
    fields: s.fields.map((f) => {
      if (f.field !== field) return f;
      found = true;
      return { ...f, readonly: true };
    }),
  }));
  if (!found) {
    const config: FormFieldConfig = { field, readonly: true };
    if (sections.length === 0) sections.push({ id: 'parent', fields: [config] });
    else sections[0] = { ...sections[0], fields: [config, ...sections[0].fields] };
  }
  return { ...definition, sections };
}

/** Create-time values that link a new submission to its parent. */
export function parentDefaults(
  definition: Pick<FormDefinition, 'parent_link'>,
  parentId: string | number | null | undefined,
): Record<string, unknown> {
  const field = parentFieldOf(definition.parent_link);
  return field && parentId != null && parentId !== '' ? { [field]: parentId } : {};
}

// ---------------------------------------------------------------------------
// API integration groups (FB-03)
// ---------------------------------------------------------------------------

/** Allowed service name of a form action. */
export const FORM_ACTION_SERVICE_PATTERN = /^[a-z][a-z0-9_-]{0,63}$/;

/**
 * Merge a form action's answer into the current values: only returned keys
 * that are fields of the group are written. Returns the new values and the
 * keys that were written.
 */
export function mergeFormActionResult(
  values: Record<string, unknown>,
  returned: Record<string, unknown> | null | undefined,
  group: Pick<FormApiGroup, 'fields'>,
): { values: Record<string, unknown>; applied: string[] } {
  const allowed = new Set(group.fields);
  const applied: string[] = [];
  const next = { ...values };
  for (const [k, v] of Object.entries(returned ?? {})) {
    if (!allowed.has(k)) continue;
    next[k] = v;
    applied.push(k);
  }
  return { values: next, applied };
}

/** A problem with an API group's configuration, or null. */
export function checkApiGroup(
  group: FormApiGroup,
  placedFields: Iterable<string>,
): 'service_invalid' | 'no_fields' | 'field_missing' | null {
  if (!FORM_ACTION_SERVICE_PATTERN.test(group.service)) return 'service_invalid';
  if (group.fields.length === 0) return 'no_fields';
  const placed = new Set(placedFields);
  if (group.fields.some((f) => !placed.has(f))) return 'field_missing';
  return null;
}

// ---------------------------------------------------------------------------
// Configuration transport (FB-15)
// ---------------------------------------------------------------------------

/**
 * The form builder's config collections and their natural keys. Their rows
 * travel in a revision document when the collection's meta carries
 * `config_collection: true` and `config_key`.
 */
export const FB_CONFIG_COLLECTIONS: Readonly<Record<string, string | string[]>> = {
  fb_form_versions: ['form_key', 'version'],
  fb_searchable_fields: 'key',
};

/** The collection meta that marks a config collection, or null when it is not one of the form builder's. */
export function configCollectionMeta(
  collection: string,
  keys: Readonly<Record<string, string | string[]>> = FB_CONFIG_COLLECTIONS,
): ConfigCollectionMeta | null {
  const key = keys[collection];
  if (!key) return null;
  return { config_collection: true, config_key: Array.isArray(key) ? [...key] : key };
}
