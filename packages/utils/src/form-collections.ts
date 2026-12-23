/**
 * Standard form collections (request FB-08) — the collection specs the forms
 * module expects, as `CollectionSpec`s for `CollectionsService.createCollection`
 * (`ensureFormCollections` in `@buildpad/services` creates the missing ones):
 *
 * - **the submission collection** (default `fb_submissions`) — one row per
 *   submission, shared by several forms: the form key and version it was
 *   filled on (`fb_form_key`, `fb_form_version`, the stamp columns), the
 *   submitter and the submitting organisation, created / submitted dates,
 *   priority, the workflow status, a parent submission, and one JSON column
 *   (`extras`) for the answers that are not columns of their own;
 * - **`fb_form_versions`** — the published versions;
 * - **`fb_submission_drafts`** — saved, partly filled answers.
 *
 * `fb_form_versions` needs a unique index on (`form_key`, `version`) so two
 * publishes at once cannot take the same number. The schema API creates
 * single-column indexes only, so {@link formVersionsUniqueIndexSql} gives the
 * statement for a database administrator (or a migration) to run once.
 *
 * @package @buildpad/utils
 */

import type { CollectionSpec, FieldSpec } from '@buildpad/types';
import {
  DEFAULT_FORM_DRAFTS_COLLECTION,
  DEFAULT_FORM_STAMP_FIELDS,
  DEFAULT_FORM_VERSIONS_COLLECTION,
} from './form-versions';

/** Default submission collection. */
export const DEFAULT_SUBMISSIONS_COLLECTION = 'fb_submissions';

/**
 * Columns of the submission collection besides the `full` baseline (`id`,
 * `status`, `sort`, `user_created`, `user_updated`, `date_created`,
 * `date_updated`). `status` is the workflow state column the
 * permission-by-state rules filter on; `date_created` is the created date.
 */
export const SUBMISSION_STANDARD_FIELDS: readonly FieldSpec[] = [
  { field: DEFAULT_FORM_STAMP_FIELDS.key, type: 'string', label: 'Form', readonly: true, width: 'half', addIndex: true },
  { field: DEFAULT_FORM_STAMP_FIELDS.version, type: 'integer', label: 'Form version', readonly: true, width: 'half' },
  { field: 'submitter', type: 'uuid', label: 'Submitter', readonly: true, width: 'half', addIndex: true },
  { field: 'submitting_org', type: 'string', label: 'Submitting organisation', width: 'half', addIndex: true },
  { field: 'submitted_at', type: 'timestamp', label: 'Submitted', readonly: true, width: 'half' },
  {
    field: 'priority',
    type: 'string',
    interface: 'select-dropdown',
    label: 'Priority',
    width: 'half',
    options: {
      choices: [
        { text: 'Low', value: 'low' },
        { text: 'Normal', value: 'normal' },
        { text: 'High', value: 'high' },
        { text: 'Urgent', value: 'urgent' },
      ],
    },
    defaultValue: 'normal',
  },
  { field: 'parent_collection', type: 'string', label: 'Parent collection', readonly: true, width: 'half' },
  { field: 'parent_id', type: 'string', label: 'Parent submission', readonly: true, width: 'half', addIndex: true },
  { field: 'extras', type: 'json', interface: 'input-code', label: 'Answers (JSON)', options: { language: 'json' } },
];

/**
 * The two stamp columns every submission is filled with (`fb_form_key`,
 * `fb_form_version`), as on the shared submission collection. The form
 * builder adds them to a collection it creates, and to a bound collection
 * that lacks them; submission search reads them for the form name/version.
 */
export function formStampFieldSpecs(): FieldSpec[] {
  const stamp = new Set<string>(Object.values(DEFAULT_FORM_STAMP_FIELDS));
  return SUBMISSION_STANDARD_FIELDS.filter((f) => stamp.has(f.field)).map((f) => ({ ...f }));
}

/** The stamp column specs `existing` (field names) lacks. */
export function missingFormStampFieldSpecs(existing: Iterable<string>): FieldSpec[] {
  const have = new Set(existing);
  return formStampFieldSpecs().filter((f) => !have.has(f.field));
}

/** The submission collection (several forms may share it; `fb_form_key` tells them apart). */
export function submissionCollectionSpec(collection = DEFAULT_SUBMISSIONS_COLLECTION): CollectionSpec {
  return {
    collection,
    note: 'Form submissions (shared by several forms; fb_form_key / fb_form_version say which)',
    icon: 'assignment',
    strategy: 'full',
    fields: SUBMISSION_STANDARD_FIELDS.map((f) => ({ ...f })),
  };
}

/** `fb_form_versions`: one row per published version. */
export function formVersionsCollectionSpec(collection = DEFAULT_FORM_VERSIONS_COLLECTION): CollectionSpec {
  return {
    collection,
    note: 'Published form versions (immutable)',
    icon: 'history',
    strategy: 'full',
    fields: [
      { field: 'form', type: 'string', label: 'Form', addIndex: true },
      { field: 'form_key', type: 'string', label: 'Form key', addIndex: true },
      { field: 'version', type: 'integer', label: 'Version' },
      { field: 'effective_date', type: 'timestamp', label: 'Effective from' },
      { field: 'definition', type: 'json', interface: 'input-code', label: 'Definition' },
      { field: 'note', type: 'text', label: 'Note' },
    ],
  };
}

/** `fb_submission_drafts`: saved, partly filled answers. */
export function submissionDraftsCollectionSpec(collection = DEFAULT_FORM_DRAFTS_COLLECTION): CollectionSpec {
  return {
    collection,
    note: 'Saved drafts of form submissions',
    icon: 'edit_note',
    strategy: 'full',
    fields: [
      { field: 'form_key', type: 'string', label: 'Form key', addIndex: true },
      { field: 'form_version', type: 'integer', label: 'Form version' },
      { field: 'data', type: 'json', interface: 'input-code', label: 'Answers' },
    ],
  };
}

/**
 * The statement that gives the versions collection its unique index on
 * (`form_key`, `version`). Run it once (psql, or a migration).
 */
export function formVersionsUniqueIndexSql(collection = DEFAULT_FORM_VERSIONS_COLLECTION): string {
  if (!/^[a-z_][a-z0-9_]*$/.test(collection)) {
    throw new Error(`Not a plain collection name: ${collection}`);
  }
  return `CREATE UNIQUE INDEX IF NOT EXISTS ${collection}_form_key_version_uq ON "${collection}" (form_key, version);`;
}
