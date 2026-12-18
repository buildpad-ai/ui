/**
 * Form integrations types (SG Enable batch 2)
 *
 * Shared contract between the Engine and the form builder for:
 * - FB-05 / FB-08 searchable fields: typed, indexed columns of the shared
 *   submission collection, set up once and placed in any form by key.
 * - FB-13 structured search across submission collections
 *   (`POST /api/search/items`).
 * - FB-10 parent/child links between submissions.
 * - FB-03 API integration groups (`POST /api/form-actions/{service}`).
 * - FB-15 configuration transport (`config_collection` collection meta).
 *
 * All of it is optional and additive: a definition without these properties
 * behaves exactly as before.
 *
 * @package @buildpad/types
 */

/** Value types a searchable field can have. Fixed once created. */
export type SearchableFieldType =
  | 'string'
  | 'text'
  | 'integer'
  | 'decimal'
  | 'date'
  | 'datetime'
  | 'boolean'
  | 'uuid';

/** Lifecycle of a searchable field. A retired field keeps its column. */
export type SearchableFieldStatus = 'active' | 'retired';

/** One row of the `fb_searchable_fields` config collection. */
export interface SearchableField {
  id?: string | number;
  /** Column key on the submission collection (`^[a-z][a-z0-9_]{0,62}$`), unique. */
  key: string;
  /** Display label. */
  label: string;
  /** Column type (cannot change once created). */
  type: SearchableFieldType;
  /** The shared submission collection holding the column. */
  collection: string;
  status: SearchableFieldStatus;
  sort?: number | null;
}

/** Body of `POST /api/search/items`. */
export interface SearchItemsRequest {
  /** Collections to search (1–16). */
  sources: string[];
  /** Filter on columns present in every source. */
  filter?: Record<string, unknown>;
  /** Columns to return (present in every source); `source` and `id` always come back. */
  fields?: string[];
  /** Sort keys, `-` prefix for descending. */
  sort?: string[];
  /** Page size (≤ 200). */
  limit?: number;
  offset?: number;
}

/** One row of a cross-collection search answer. */
export interface SearchItemsRow {
  /** Collection the row comes from. */
  source: string;
  id: string | number;
  [field: string]: unknown;
}

/** A source left out of a search, as the Engine reports it (e.g. reason `no_read_access`). */
export interface SearchSkippedSource {
  source: string;
  reason: string;
}

/** Answer of `POST /api/search/items`. */
export interface SearchItemsResponse {
  data: SearchItemsRow[];
  meta: {
    /** Rows matching the filter across readable sources. */
    total: number;
    /** Sources the caller may not read (left out of the answer), with the Engine's reason. */
    skipped: SearchSkippedSource[];
  };
}

/**
 * Parent link of a form (FB-10): its submissions point at a record of
 * another (or the same) collection through a many-to-one field that is
 * immutable once set (field meta `immutable: true`).
 */
export interface FormParentLink {
  /** Collection of the parent record. */
  collection: string;
  /** Many-to-one field on the form's target collection. Default `'parent'`. */
  field?: string;
  /** Collections whose records may be children of this form's records (for the "Related forms" list). */
  child_collections?: string[];
}

/**
 * An API integration group (FB-03): a button that sends the current answers
 * to a server-side form action and writes the returned values into the
 * group's fields. Never called automatically.
 */
export interface FormApiGroup {
  /** Stable id within the definition. */
  id: string;
  /** Heading shown above the button. */
  label?: string;
  /** Name of the custom service (its meta must carry `form_action: true`). */
  service: string;
  /** Keys of the fields the returned values may be written into. */
  fields: string[];
  /** Button text. */
  button_label?: string;
}

/** Body of `POST /api/form-actions/{service}`. */
export interface FormActionRequest {
  collection: string;
  values: Record<string, unknown>;
  item_id?: string | number;
  /**
   * Key of the form the call comes from. The Engine then lets only that
   * form's published versions bind the service, so two forms on one
   * collection cannot call each other's services.
   */
  form?: string;
}

/** Answer of `POST /api/form-actions/{service}`. */
export interface FormActionResponse {
  values: Record<string, unknown>;
}

/** Collection meta that makes a revision document carry the collection's rows (FB-15). */
export interface ConfigCollectionMeta {
  config_collection: true;
  /** Natural key column, or columns for a composite key. */
  config_key: string | string[];
}
