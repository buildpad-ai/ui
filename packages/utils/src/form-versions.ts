/**
 * Form versions — pure helpers for the Dynamic Form Builder's published
 * versions, submission stamps and permission-by-workflow-state table.
 *
 * Nothing here talks to DaaS; the hooks (`useFormVersions`) and components
 * (`FormBuilder`, `DynamicForm`) do the I/O and call these to decide.
 *
 * @package @buildpad/utils
 */

import type {
  Field,
  FormDefinition,
  FormManagedPermission,
  FormStampFields,
  FormStatePermission,
  FormVersion,
  Permission,
} from '@buildpad/types';
import { isDisplayElement } from './form-elements';

/** Default versions collection. */
export const DEFAULT_FORM_VERSIONS_COLLECTION = 'fb_form_versions';

/** Default submission-drafts collection. */
export const DEFAULT_FORM_DRAFTS_COLLECTION = 'fb_submission_drafts';

/** Default stamp columns on the target collection. */
export const DEFAULT_FORM_STAMP_FIELDS: Required<FormStampFields> = {
  key: 'fb_form_key',
  version: 'fb_form_version',
};

/** Default workflow-state column. */
export const DEFAULT_FORM_STATUS_FIELD = 'status';

/** The key a form's submissions are stamped with: its `key`, else its id. */
export function formKeyOf(def: Pick<FormDefinition, 'id' | 'key'>): string {
  return (def.key && def.key.trim()) || String(def.id ?? '');
}

/** Every field of the definition stored in a real column (the default). */
export function columnFieldsOf(def: Pick<FormDefinition, 'sections'>): string[] {
  const out: string[] = [];
  for (const section of def.sections ?? []) {
    for (const f of section.fields ?? []) {
      if ((f.store ?? 'column') === 'column' && !isDisplayElement(f)) out.push(f.field);
    }
  }
  return out;
}

/** One reason a draft cannot be published. */
export interface PublishProblem {
  field: string;
  /** `missing` — no such column; `typeChanged` — the column's type differs from the last version. */
  kind: 'missing' | 'typeChanged';
  /** Type recorded in the last published version (typeChanged only). */
  expected?: string;
  /** Type the column has now (typeChanged only). */
  actual?: string;
}

/**
 * Check that a draft can be published against the target collection's live
 * schema: every column-stored field must exist, and must still have the type
 * it had in the last published version (when that version recorded one).
 * Returns the problems; an empty list means publishable.
 */
export function checkPublishable(
  def: Pick<FormDefinition, 'sections'>,
  schema: Pick<Field, 'field' | 'type'>[],
  previous?: Pick<FormDefinition, 'field_types'> | null,
): PublishProblem[] {
  const byKey = new Map(schema.map((f) => [f.field, f]));
  const problems: PublishProblem[] = [];
  for (const field of columnFieldsOf(def)) {
    const col = byKey.get(field);
    if (!col) {
      problems.push({ field, kind: 'missing' });
      continue;
    }
    const expected = previous?.field_types?.[field];
    if (expected && col.type !== expected) {
      problems.push({ field, kind: 'typeChanged', expected, actual: col.type });
    }
  }
  return problems;
}

/** Record the schema type of every column-stored field. */
export function snapshotFieldTypes(
  def: Pick<FormDefinition, 'sections'>,
  schema: Pick<Field, 'field' | 'type'>[],
): Record<string, string> {
  const byKey = new Map(schema.map((f) => [f.field, f.type]));
  const out: Record<string, string> = {};
  for (const field of columnFieldsOf(def)) {
    const type = byKey.get(field);
    if (type) out[field] = type;
  }
  return out;
}

/** The next version number after the given versions (1 when there are none). */
export function nextVersionNumber(versions: Pick<FormVersion, 'version'>[]): number {
  return versions.reduce((max, v) => Math.max(max, v.version), 0) + 1;
}

/**
 * The version new submissions use at `now`: the highest-numbered version whose
 * effective date has arrived. `null` when no version is effective yet (the
 * caller then falls back to the draft, as before versions existed).
 */
export function pickCurrentVersion<T extends Pick<FormVersion, 'version' | 'effective_date'>>(
  versions: T[],
  now: Date = new Date(),
): T | null {
  let best: T | null = null;
  for (const v of versions) {
    const at = Date.parse(v.effective_date);
    if (Number.isNaN(at) || at > now.getTime()) continue;
    if (!best || v.version > best.version) best = v;
  }
  return best;
}

/**
 * The stamp values for a new submission, keeping only the stamp columns that
 * exist in the target collection (a collection without them is not stamped).
 */
export function buildSubmissionStamp(
  formKey: string,
  version: number | null,
  schemaFieldNames: Iterable<string>,
  stampFields: FormStampFields = {},
): Record<string, unknown> {
  const names = new Set(schemaFieldNames);
  const keyCol = stampFields.key ?? DEFAULT_FORM_STAMP_FIELDS.key;
  const versionCol = stampFields.version ?? DEFAULT_FORM_STAMP_FIELDS.version;
  const out: Record<string, unknown> = {};
  if (names.has(keyCol) && formKey) out[keyCol] = formKey;
  if (names.has(versionCol) && version != null) out[versionCol] = version;
  return out;
}

/** Collapse a definition into a read-only one: every field readonly, no conditions that could unlock it. */
export function toReadOnlyDefinition(def: FormDefinition): FormDefinition {
  return {
    ...def,
    sections: (def.sections ?? []).map((s) => ({
      ...s,
      fields: (s.fields ?? []).map((f) => ({
        ...f,
        readonly: true,
        required: false,
        conditions: f.conditions?.map((c) => ({ ...c, readonly: true, required: false })),
      })),
    })),
  };
}

// ---------------------------------------------------------------------------
// Permission by workflow state
// ---------------------------------------------------------------------------

/** A permission row to write (no id yet). */
export type PermissionDraft = Pick<
  Permission,
  'policy' | 'collection' | 'action' | 'permissions' | 'fields'
> & { policy: string; action: 'read' | 'update' };

/** What publishing changes in `daas_permissions`. */
export interface StatePermissionPlan {
  create: PermissionDraft[];
  update: Array<{ id: string } & PermissionDraft>;
  delete: string[];
  /**
   * Policy/action pairs left alone because a hand-written rule on the
   * collection already exists: the generated rule is OR-ed with it by DaaS, so
   * it could not narrow it — the table is not enforced for that pair until the
   * existing rule is tightened by an administrator.
   */
  conflicts: Array<{ policy: string; action: 'read' | 'update'; permission: string }>;
}

/** States per policy and action that the table grants. */
function grantsByPolicy(
  cells: FormStatePermission[],
): Map<string, { read: Set<string>; update: Set<string> }> {
  const out = new Map<string, { read: Set<string>; update: Set<string> }>();
  for (const c of cells) {
    if (!c.policy || !c.state) continue;
    let entry = out.get(c.policy);
    if (!entry) {
      entry = { read: new Set(), update: new Set() };
      out.set(c.policy, entry);
    }
    entry.read.add(c.state);
    if (c.access === 'edit') entry.update.add(c.state);
  }
  return out;
}

/**
 * The fields a generated rule covers: the primary key, the state column, the
 * form's columns and `extras` when used. A read rule also covers `readFields`
 * (e.g. the `fb_form_key` / `fb_form_version` stamp, so a non-admin's form
 * renders the version the record was filled on, not the draft).
 */
export function statePermissionFields(
  def: Pick<FormDefinition, 'sections'>,
  options: { primaryKey?: string; statusField: string; includeExtras?: boolean; readFields?: string[] },
  action: 'read' | 'update',
): string[] {
  const set = new Set<string>();
  if (action === 'read') {
    set.add(options.primaryKey ?? 'id');
    set.add(options.statusField);
    for (const f of options.readFields ?? []) set.add(f);
  }
  for (const f of columnFieldsOf(def)) set.add(f);
  const usesExtras = (def.sections ?? []).some((s) =>
    s.fields.some((f) => f.store === 'extras'),
  );
  if (usesExtras && options.includeExtras !== false) set.add('extras');
  // Moving the record between states is the workflow's job, not an edit.
  if (action === 'update') set.delete(options.statusField);
  return [...set].sort();
}

/**
 * Plan the `daas_permissions` changes that make the target collection's rules
 * match the state table. Only rows the builder made earlier (`managed`) are
 * updated or deleted; a hand-written rule for the same policy, collection and
 * action is never touched and is reported as a conflict instead.
 *
 * Generated rules never widen access beyond the table: each one carries
 * `{ <status_field>: { _in: [states] } }` and the form's own fields only, and a
 * policy/action with no cell gets no rule (its managed row is deleted).
 */
export function planStatePermissions(args: {
  collection: string;
  definition: Pick<FormDefinition, 'sections' | 'state_permissions' | 'workflow'>;
  managed: FormManagedPermission[];
  /** All existing permission rows of `collection` (any policy). */
  existing: Array<Pick<Permission, 'id' | 'policy' | 'action' | 'collection'>>;
  primaryKey?: string;
  /** Extra fields every generated read rule covers (see `statePermissionFields`). */
  readFields?: string[];
}): StatePermissionPlan {
  const { collection, definition, managed, existing } = args;
  const statusField = definition.workflow?.status_field || DEFAULT_FORM_STATUS_FIELD;
  const grants = grantsByPolicy(definition.state_permissions ?? []);
  const managedIds = new Set(managed.map((m) => m.id));
  const existingIds = new Set(existing.map((e) => String(e.id)));
  const plan: StatePermissionPlan = { create: [], update: [], delete: [], conflicts: [] };

  const managedFor = (policy: string, action: 'read' | 'update') =>
    managed.find((m) => m.policy === policy && m.action === action && existingIds.has(m.id));

  for (const [policy, entry] of grants) {
    for (const action of ['read', 'update'] as const) {
      const states = [...entry[action]].sort();
      const mine = managedFor(policy, action);
      if (states.length === 0) continue;
      const handWritten = existing.find(
        (e) =>
          e.policy === policy &&
          e.action === action &&
          e.collection === collection &&
          !managedIds.has(String(e.id)),
      );
      if (handWritten && !mine) {
        plan.conflicts.push({ policy, action, permission: String(handWritten.id) });
        continue;
      }
      const row: PermissionDraft = {
        policy,
        collection,
        action,
        permissions: { [statusField]: { _in: states } },
        fields: statePermissionFields(definition, { primaryKey: args.primaryKey, statusField, readFields: args.readFields }, action),
      };
      if (mine) plan.update.push({ id: mine.id, ...row });
      else plan.create.push(row);
    }
  }

  // Managed rows whose cell is gone.
  const kept = new Set(plan.update.map((u) => u.id));
  for (const m of managed) {
    if (!kept.has(m.id) && existingIds.has(m.id)) plan.delete.push(m.id);
  }
  return plan;
}
