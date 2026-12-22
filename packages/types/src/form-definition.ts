/**
 * Form Definition types
 *
 * Shared types for the Dynamic Form Builder (`@buildpad/ui-forms`). A
 * `FormDefinition` is a JSON document describing the fields, sections, layout,
 * and conditions for one screen of one target collection. It is stored as a
 * single item in a consumer-owned definitions collection (default
 * `fb_definitions`) and merged onto the collection's live schema `Field[]`
 * at render time via `buildFieldsFromDefinition` — the schema is never mutated.
 *
 * `FieldCondition` is the single source of truth for conditional logic and is
 * consumed verbatim by `apply-conditions.ts` in `@buildpad/ui-form`.
 *
 * @package @buildpad/types
 */

import type { FormApiGroup, FormParentLink } from './form-integrations';

/**
 * A single condition entry stored in `field.meta.conditions`.
 *
 * Evaluated against the current form values by `apply-conditions.ts`. When the
 * condition's `rule` matches, its overrides (`readonly`, `hidden`, `required`,
 * `options`, `clear_hidden_value_on_save`) are merged into the field's meta.
 * Conditions are evaluated last-match-wins (DaaS convention).
 */
export interface FieldCondition {
  /** Display name of the condition (for admin UI) */
  name?: string;
  /** Filter rule — a JSON filter object (DaaS operators: `_eq`, `_in`, `_and`, …) */
  rule?: Record<string, unknown>;
  /** Override: set field readonly */
  readonly?: boolean;
  /** Override: set field hidden */
  hidden?: boolean;
  /** Override: set field required */
  required?: boolean;
  /** Override: replace field options */
  options?: Record<string, unknown>;
  /** Override: clear value on save when hidden */
  clear_hidden_value_on_save?: boolean;
}

/**
 * Where a form field's answer is stored in the target collection.
 *
 * - `'column'` (default) — a real, typed DaaS column: searchable, sortable,
 *   aggregatable, relatable, and field-level-permissioned via the Items API.
 *   Provisioned on demand via the DDL API.
 * - `'extras'` — the value lives inside the target collection's single `extras`
 *   jsonb column. No DDL needed, but **not** server-searchable and not
 *   individually field-permissioned.
 */
export type FieldStore = 'column' | 'extras';

/**
 * Self-describing rendering metadata for an `extras` field.
 *
 * An `extras` field is **not** part of the DaaS schema, so the form definition
 * must carry its rendering metadata inline. `buildFieldsFromDefinition`
 * synthesizes a `Field` from this descriptor at render time.
 */
export interface ExtraFieldDescriptor {
  /** DaaS field type (`'string' | 'integer' | 'boolean' | 'date' | 'json' | …`) */
  type: string;
  /** VForm interface id (e.g. `'input'`, `'select-dropdown'`); inferred from `type` when omitted */
  interface?: string;
  /** Human-readable label */
  label?: string;
  /** Interface options (e.g. choices for a select) → `field.meta.options` */
  options?: Record<string, unknown>;
}

/**
 * Per-field configuration within a form definition. Overlays the matching
 * schema `Field` at render time.
 */
export interface FormFieldConfig {
  /** Schema field key (matches `Field.field`), or the extra's key when `store === 'extras'` */
  field: string;
  /** Field width within the section (constrained to half/full) */
  width?: 'half' | 'full';
  /** Override: mark the field required */
  required?: boolean;
  /** Override: mark the field readonly */
  readonly?: boolean;
  /** Override: hide the field */
  hidden?: boolean;
  /** Label/help override (maps to `field.meta.note`) */
  note?: string;
  /** Conditional rules consumed verbatim by `apply-conditions.ts` */
  conditions?: FieldCondition[];
  /**
   * Where the answer is stored. Defaults to `'column'` (real, searchable).
   * `'extras'` routes the value into the target collection's `extras` jsonb tail.
   */
  store?: FieldStore;
  /**
   * Rendering metadata for an `extras` field. **Required** when
   * `store === 'extras'` (the field is not in the DaaS schema, so it is
   * self-described); ignored for real-column fields.
   */
  extra?: ExtraFieldDescriptor;
  /**
   * Form element kind, for the elements the builder adds beyond plain schema
   * fields. Absent on every field written before v0.8 (and on plain fields):
   * the field behaves as before.
   *
   * - `'decimal'`, `'email'`, `'phone'` — data fields (stored per `store`);
   *   an email or phone carries a `validation` rule (its format check).
   * - `'repeater'` — a repeating group: rows of child fields
   *   (`extra.options.fields`, see {@link RepeaterChildField}) saved as a list
   *   in the extras JSON.
   * - `'instruction'`, `'divider'` — display-only: they store nothing and are
   *   never provisioned, stamped or permission-checked. The instruction's text
   *   and the divider's title are the config's `note`.
   */
  kind?: FormElementKind;
  /**
   * Validation rule, a DaaS filter on the item (`{ phone: { _regex: '…' } }`),
   * applied as `field.meta.validation` (checked by the form before saving and,
   * for a real column whose field carries the same rule, by the server).
   */
  validation?: Record<string, unknown> | null;
  /** Message shown when `validation` fails (`field.meta.validation_message`). */
  validation_message?: string | null;
  /**
   * Limits of a file field, passed to its interface as `accept`, `maxSize`
   * and `maxFiles` (`field.meta.options`) and checked before upload.
   */
  file_limits?: FormFileLimits | null;
  /**
   * Key of the searchable field (`fb_searchable_fields`) this field is bound
   * to. The value is stored in that column only (never in the extras JSON).
   */
  searchable?: string;
}

/** Element kinds the form builder adds (see {@link FormFieldConfig.kind}). */
export type FormElementKind = 'decimal' | 'email' | 'phone' | 'repeater' | 'instruction' | 'divider';

/**
 * Limits of a file field (`file`, `files`, `file-image` interface), checked by
 * the form before anything is uploaded (FB-04). Each limit is optional; an
 * absent one does not limit.
 */
export interface FormFileLimits {
  /** Allowed types: MIME types or extensions, comma-separated (`image/*,.pdf`). */
  accept?: string;
  /** Largest file accepted, in bytes. */
  max_size?: number;
  /** Most files the field holds (a `files` field; a `file` field holds one). */
  max_files?: number;
  /**
   * What "Add Existing" offers: `'all'` (default) the file library,
   * `'related'` only files the user uploaded or that are attached to records
   * of this field they can read, `'none'` no Add Existing at all.
   */
  library?: 'all' | 'related' | 'none';
}

/** Value types a repeating group's child field can hold. */
export type RepeaterChildType = 'string' | 'text' | 'integer' | 'decimal' | 'boolean' | 'date';

/**
 * One child field of a repeating group (`'repeater'` element). Each row of
 * the group is an object keyed by the children's `field`.
 */
export interface RepeaterChildField {
  /** Key of the value within a row. */
  field: string;
  /** Column heading / label. */
  name?: string;
  /** Value type (default `'string'`). */
  type?: RepeaterChildType;
  /** The row is refused when this child is empty. */
  required?: boolean;
}

/**
 * Effective rights of the current user on one item, as the item view uses
 * them: whether the item may be viewed or edited, and optionally which fields
 * may be read or written. A field missing from `fields` follows `view` / `edit`.
 */
export interface FormItemRights {
  view: boolean;
  edit: boolean;
  fields?: Record<string, { readable: boolean; writable: boolean }>;
}

/**
 * A named, ordered group of fields within a form definition.
 */
export interface FormSection {
  /** Stable section id (used for the synthesized group/divider field key) */
  id: string;
  /** Optional section heading */
  title?: string;
  /** Fields placed in this section, in display order */
  fields: FormFieldConfig[];
}

/**
 * A form definition — one screen of one target collection. Stored as a single
 * JSON item in the definitions collection.
 */
export interface FormDefinition extends FormDefinitionVersioning {
  /** Item id in the definitions collection (absent until first save) */
  id?: string;
  /** Human-readable screen name (e.g. "Bug create screen") */
  name: string;
  /** Collection the screen creates/edits items in (e.g. "issues") */
  target_collection: string;
  /** Optional screen discriminator for fill-time selection (e.g. by `issue_type`) */
  key?: string | null;
  /** Sections in display order */
  sections: FormSection[];
  /** Parent link of the form's submissions (FB-10). */
  parent_link?: FormParentLink | null;
  /** API integration groups (FB-03). */
  api_groups?: FormApiGroup[];
}

// ---------------------------------------------------------------------------
// Published versions, workflow-state permissions, submission stamps & drafts
// (all optional and additive: a definition without them behaves as before)
// ---------------------------------------------------------------------------

/**
 * The workflow a form follows. Names the workflow definition (Engine
 * `/workflows`) and the column of the target collection that holds the
 * record's workflow state. Used by the "permission by state" table.
 */
export interface FormWorkflowBinding {
  /** Workflow definition id. */
  workflow: string;
  /** Column of the target collection holding the workflow state. Default `'status'`. */
  status_field?: string;
  /**
   * Column of the target collection naming the record's team, used by cells
   * scoped to `team`. Compared with the same-named column of the signed-in
   * user (`daas_users`) unless `user_team_field` names another.
   */
  team_field?: string;
  /** Column of `daas_users` holding the user's team. Default: `team_field`. */
  user_team_field?: string;
}

/**
 * Which records of a state a cell covers: every record, only those the user
 * created (`user_created = $CURRENT_USER`), or only those of the user's team
 * (`<team_field> = $CURRENT_USER.<user_team_field>`).
 */
export type FormStateScope = 'all' | 'own' | 'team';

/** Access one role (policy) has to the form's records in one workflow state. */
export type FormStateAccess = 'view' | 'edit';

/**
 * One cell of the "permission by state" table: in `state`, holders of
 * `policy` may view (read) or edit (read + update) the record. A missing cell
 * means no access from the generated rules.
 */
export interface FormStatePermission {
  /** Policy id (`daas_policies`). */
  policy: string;
  /** Workflow state name. */
  state: string;
  /** View or edit. */
  access: FormStateAccess;
  /** Records covered. Default `'all'`. */
  scope?: FormStateScope;
}

/**
 * A permission row (`daas_permissions`) that publishing generated for the
 * state table. Kept on the definition so a later publish updates or removes
 * exactly the rows it made — never a row an administrator wrote by hand.
 */
export interface FormManagedPermission {
  /** Permission row id. */
  id: string;
  /** Policy the row belongs to. */
  policy: string;
  /** `read` or `update`. */
  action: 'read' | 'update';
}

/**
 * Extra, optional properties of a {@link FormDefinition} used by published
 * versions and the permission-by-state table.
 */
export interface FormDefinitionVersioning {
  /** The workflow the form follows (enables the permission-by-state table). */
  workflow?: FormWorkflowBinding | null;
  /** Permission-by-state table: state × policy → view/edit. */
  state_permissions?: FormStatePermission[];
  /**
   * Per-policy restriction of the fields a state "Edit" cell may change:
   * policy id -> form field keys. Applied to the generated `update` rules
   * only (read rules are unchanged). A policy with no entry may edit every
   * form field (the behaviour before this option existed).
   */
  state_editable_fields?: Record<string, string[]>;
  /**
   * Per-policy fields hidden from the generated rules: policy id -> form
   * field keys. Removed from the `read` rule (and from `update`, if listed
   * there too). A policy with no entry sees every form field.
   */
  state_hidden_fields?: Record<string, string[]>;
  /** Permission rows generated by the last publish (managed by the builder). */
  managed_permissions?: FormManagedPermission[];
  /**
   * Snapshot of the schema type of every column-stored field, taken when the
   * version was published. Present on published versions only.
   */
  field_types?: Record<string, string>;
}

/**
 * An immutable, numbered, published version of a form. Stored as one item in
 * the versions collection (default `fb_form_versions`). The draft stays in the
 * definitions collection and remains editable.
 */
export interface FormVersion {
  /** Item id in the versions collection. */
  id?: string;
  /** Id of the draft definition this version was published from. */
  form: string;
  /** The form's key (definition `key`, or its id when it has none) stamped on submissions. */
  form_key: string;
  /** Version number, 1-based, increasing per form. */
  version: number;
  /** When the version takes effect for new submissions (ISO timestamp). */
  effective_date: string;
  /** Frozen copy of the definition. */
  definition: FormDefinition;
  /** Free-text note from the publisher. */
  note?: string | null;
  /** Set by DaaS. */
  date_created?: string | null;
  /** Set by DaaS. */
  user_created?: string | null;
}

/**
 * Columns of the target collection a submission is stamped into. A stamp is
 * written only when its column exists in the target collection.
 */
export interface FormStampFields {
  /** Column for the form key. Default `'fb_form_key'`. */
  key?: string;
  /** Column for the version number. Default `'fb_form_version'`. */
  version?: string;
}

/**
 * A partly-filled submission saved without validation (default collection
 * `fb_submission_drafts`). One draft per user and form; deleted when the
 * submission is made.
 */
export interface FormSubmissionDraft {
  id?: string;
  /** Form key the draft belongs to. */
  form_key: string;
  /** Version the draft was started on (null when filled from the unpublished draft). */
  form_version?: number | null;
  /** The answers so far (flat form values). */
  data: Record<string, unknown>;
  user_created?: string | null;
  date_updated?: string | null;
}
