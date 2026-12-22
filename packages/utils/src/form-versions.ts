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
  FormStateScope,
  FormWorkflowBinding,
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
type ScopeKey = 'all' | 'own' | 'team';

function grantsByPolicy(
  cells: FormStatePermission[],
): Map<string, { read: Map<string, ScopeKey>; update: Map<string, ScopeKey> }> {
  const out = new Map<string, { read: Map<string, ScopeKey>; update: Map<string, ScopeKey> }>();
  for (const c of cells) {
    if (!c.policy || !c.state) continue;
    let entry = out.get(c.policy);
    if (!entry) {
      entry = { read: new Map(), update: new Map() };
      out.set(c.policy, entry);
    }
    const scope: ScopeKey = c.scope === 'own' || c.scope === 'team' ? c.scope : 'all';
    entry.read.set(c.state, scope);
    if (c.access === 'edit') entry.update.set(c.state, scope);
  }
  return out;
}

/**
 * The record filter a scope adds beside the state condition. The shapes are
 * the ones the Engine evaluates (ledger 298): own = `user_created` is the
 * caller; team = the record's team column equals the caller's team column on
 * `daas_users`. Null for `all`, or for `team` with no team column set.
 */
export function stateScopeFilter(
  scope: FormStateScope | undefined,
  workflow: Pick<FormWorkflowBinding, 'team_field' | 'user_team_field'> | null | undefined,
): Record<string, unknown> | null {
  if (scope === 'own') return { user_created: { _eq: '$CURRENT_USER' } };
  if (scope === 'team') {
    const record = workflow?.team_field?.trim();
    if (!record) return null;
    const user = workflow?.user_team_field?.trim() || record;
    return { [record]: { _eq: `$CURRENT_USER.${user}` } };
  }
  return null;
}

/**
 * The `permissions` filter of one generated rule. With every state open to
 * all records it is the plain `{ status: { _in } }`; a scoped state becomes
 * `{ _and: [{ status: { _in } }, scope] }`, and several scopes are joined
 * with `_or` (one branch per scope).
 */
function stateRuleFilter(
  states: Map<string, ScopeKey>,
  statusField: string,
  workflow: FormWorkflowBinding | null | undefined,
): Record<string, unknown> {
  const byScope = new Map<ScopeKey, string[]>();
  for (const [state, scope] of states) {
    // A team cell with no team column cannot be expressed: grant nothing
    // for it rather than every record.
    if (scope === 'team' && !stateScopeFilter('team', workflow)) continue;
    const list = byScope.get(scope) ?? [];
    list.push(state);
    byScope.set(scope, list);
  }
  const branches: Record<string, unknown>[] = [];
  for (const scope of ['all', 'own', 'team'] as const) {
    const list = byScope.get(scope);
    if (!list) continue;
    const inState = { [statusField]: { _in: list.sort() } };
    const extra = stateScopeFilter(scope, workflow);
    branches.push(extra ? { _and: [inState, extra] } : inState);
  }
  if (branches.length === 1) return branches[0];
  if (branches.length === 0) return { [statusField]: { _in: [] } };
  return { _or: branches };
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
 * Policies every tenant is seeded with (Administrator, User, Project
 * Developer, Project Viewer: same id as their role). Platform policies, not
 * app ones: state rules are never generated for them.
 */
export const SEEDED_POLICY_IDS: ReadonlySet<string> = new Set([
  '00000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000002',
  '00000000-0000-0000-0000-000000000003',
  '00000000-0000-0000-0000-000000000004',
]);

/**
 * A platform/system policy: seeded, or with admin access (which bypasses
 * permission rules, so per-state access means nothing for it).
 */
export function isSystemPolicy(policy: { id: string; admin_access?: boolean | null }): boolean {
  return SEEDED_POLICY_IDS.has(policy.id) || policy.admin_access === true;
}

/**
 * The update-rule fields of one policy after its `state_editable_fields`
 * restriction (absent = unrestricted). `extras` stays when a listed field is
 * stored there.
 */
export function restrictEditableFields(
  def: Pick<FormDefinition, 'sections' | 'state_editable_fields'>,
  policy: string,
  fields: string[],
): string[] {
  const allowed = def.state_editable_fields?.[policy];
  if (!allowed) return fields;
  const keep = new Set(allowed);
  const extrasListed = (def.sections ?? []).some((s) =>
    s.fields.some((f) => f.store === 'extras' && keep.has(f.field)),
  );
  return fields.filter((f) => keep.has(f) || (f === 'extras' && extrasListed));
}

/**
 * The rule fields of one policy after its `state_hidden_fields` entry
 * (absent = nothing hidden). Applies to read and update rules. `extras` is
 * dropped only when every form field stored there is hidden.
 */
export function removeHiddenFields(
  def: Pick<FormDefinition, 'sections' | 'state_hidden_fields'>,
  policy: string,
  fields: string[],
): string[] {
  const hidden = def.state_hidden_fields?.[policy];
  if (!hidden || hidden.length === 0) return fields;
  const drop = new Set(hidden);
  const extrasFields = (def.sections ?? []).flatMap((s) => s.fields.filter((f) => f.store === 'extras').map((f) => f.field));
  const extrasHidden = extrasFields.length > 0 && extrasFields.every((f) => drop.has(f));
  return fields.filter((f) => !drop.has(f) && !(f === 'extras' && extrasHidden));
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
  definition: Pick<FormDefinition, 'sections' | 'state_permissions' | 'workflow' | 'state_editable_fields' | 'state_hidden_fields'>;
  managed: FormManagedPermission[];
  /** All existing permission rows of `collection` (any policy). */
  existing: Array<Pick<Permission, 'id' | 'policy' | 'action' | 'collection'>>;
  primaryKey?: string;
  /** Extra fields every generated read rule covers (see `statePermissionFields`). */
  readFields?: string[];
  /**
   * Policies never given generated rules (e.g. those with admin access,
   * which bypass rules anyway). Seeded policies are always skipped.
   */
  skipPolicies?: Iterable<string>;
}): StatePermissionPlan {
  const { collection, definition, managed, existing } = args;
  const statusField = definition.workflow?.status_field || DEFAULT_FORM_STATUS_FIELD;
  const grants = grantsByPolicy(definition.state_permissions ?? []);
  const managedIds = new Set(managed.map((m) => m.id));
  const existingIds = new Set(existing.map((e) => String(e.id)));
  const plan: StatePermissionPlan = { create: [], update: [], delete: [], conflicts: [] };

  const managedFor = (policy: string, action: 'read' | 'update') =>
    managed.find((m) => m.policy === policy && m.action === action && existingIds.has(m.id));

  const skip = new Set([...SEEDED_POLICY_IDS, ...(args.skipPolicies ?? [])]);
  for (const [policy, entry] of grants) {
    if (skip.has(policy)) continue;
    for (const action of ['read', 'update'] as const) {
      const scoped = entry[action];
      const states = [...scoped.keys()].sort();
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
      const allFields = statePermissionFields(definition, { primaryKey: args.primaryKey, statusField, readFields: args.readFields }, action);
      const fields = removeHiddenFields(
        definition,
        policy,
        action === 'update' ? restrictEditableFields(definition, policy, allFields) : allFields,
      );
      // Restricted to no field at all: no rule.
      if (fields.length === 0) continue;
      const row: PermissionDraft = {
        policy,
        collection,
        action,
        permissions: stateRuleFilter(scoped, statusField, definition.workflow),
        fields,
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
