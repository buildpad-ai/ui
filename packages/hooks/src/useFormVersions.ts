'use client';

import { useCallback, useMemo, useState } from 'react';
import { apiRequest, ItemsService } from '@buildpad/services';
import type {
  AnyItem,
  Field,
  FormDefinition,
  FormManagedPermission,
  FormVersion,
  Permission,
} from '@buildpad/types';
import {
  withFieldFileLimits,
  checkPublishable,
  DEFAULT_FORM_STAMP_FIELDS,
  DEFAULT_FORM_VERSIONS_COLLECTION,
  formKeyOf,
  nextVersionNumber,
  pickCurrentVersion,
  planStatePermissions,
  snapshotFieldTypes,
  type PublishProblem,
  type PermissionDraft,
  type StatePermissionPlan,
} from '@buildpad/utils';
import { DEFAULT_FORMS_COLLECTION } from './useFormDefinitions';

/**
 * useFormVersions
 *
 * Published, immutable, numbered versions of Dynamic Form Builder forms.
 * Versions are items of an ordinary consumer-owned collection (default
 * `fb_form_versions`); the editable draft stays in the definitions collection
 * (`fb_definitions`) exactly as before. A form that was never published has no
 * versions and renders from its draft, so nothing changes for existing forms.
 *
 * Publishing also brings the target collection's permission rules in line with
 * the form's permission-by-workflow-state table (when the form names a
 * workflow). On the Engine this is ONE atomic call,
 * `POST /api/permissions/sets/form:<form_key>/apply`: the rules tagged with
 * the form's set key are replaced and the version row is created in the same
 * transaction, so a failure leaves neither. On a backend without that
 * endpoint (404/405) it falls back to the ordinary `/api/permissions`
 * endpoints, one call per rule, and says so in the result's `warnings`
 * (`non_atomic_permissions`): a failure part way can then leave some rules
 * written. Only rows the builder generated are ever changed or deleted.
 *
 * @package @buildpad/hooks
 */

/** Large finite cap (this DaaS reads `limit: -1` literally). */
const MAX_ROWS = 10000;

/** Thrown by `publish` when the draft does not match the collection's columns. */
export class FormPublishRefusedError extends Error {
  readonly problems: PublishProblem[];
  constructor(problems: PublishProblem[]) {
    super(
      `Cannot publish: ${problems
        .map((p) =>
          p.kind === 'missing'
            ? `column "${p.field}" does not exist`
            : `column "${p.field}" is ${p.actual}, version expects ${p.expected}`,
        )
        .join('; ')}`,
    );
    this.name = 'FormPublishRefusedError';
    this.problems = problems;
  }
}

/** Arguments of `publish`. */
export interface PublishFormParams {
  /** The saved draft (must have an id). */
  draft: FormDefinition;
  /** Live schema fields of the target collection. */
  schema: Pick<Field, 'field' | 'type'>[];
  /** When the version takes effect (ISO). Default now. */
  effectiveDate?: string;
  /** Free-text note. */
  note?: string;
  /** Primary-key column of the target collection. Default `'id'`. */
  primaryKey?: string;
}

/** Something the publish did that the user should know about. */
export type PublishWarning =
  /** No atomic permission-set endpoint: the rules were written one call at a time. */
  | { code: 'non_atomic_permissions' }
  /** Rules from an earlier, non-atomic publish could not be removed (ids). */
  | { code: 'legacy_cleanup_failed'; ids: string[] }
  /**
   * File limits set in the builder could not be written to these fields'
   * options, so the Engine does not enforce them there (browser check only).
   */
  | { code: 'file_limits_sync_failed'; fields: string[] };

/** Result of `publish`. */
export interface PublishFormResult {
  version: FormVersion;
  /** Permission changes applied (null when the form names no workflow). */
  permissions: StatePermissionPlan | null;
  /** The draft as saved after publishing (with its new managed permission ids). */
  draft: FormDefinition;
  /** True when the rules and the version were written in one transaction. */
  atomic: boolean;
  /** Things the user should know (empty when all went as planned). */
  warnings: PublishWarning[];
}

/**
 * Write each column-stored field's builder file limits into its
 * `daas_fields.options` (Engine spelling plus browser spelling, other options
 * kept). A field whose builder limits are empty is left alone, so limits set
 * on the field in Studio survive. Returns the fields that could not be written.
 */
export async function syncFileLimits(
  draft: Pick<FormDefinition, 'sections' | 'target_collection'>,
  schema: Pick<Field, 'field'>[],
): Promise<string[]> {
  const failed: string[] = [];
  const inSchema = new Set(schema.map((s) => s.field));
  for (const section of draft.sections ?? []) {
    for (const config of section.fields ?? []) {
      const limits = config.file_limits;
      if (!limits || config.store === 'extras' || !inSchema.has(config.field)) continue;
      if (!limits.accept?.trim() && !limits.max_size && !limits.max_files) continue;
      const path = `/api/fields/${encodeURIComponent(draft.target_collection)}/${encodeURIComponent(config.field)}`;
      try {
        const current = await apiRequest<{ data?: Field } | Field>(path);
        const field = ((current as { data?: Field })?.data ?? current) as Field | undefined;
        const options = (field?.meta?.options ?? null) as Record<string, unknown> | null;
        const next = withFieldFileLimits(options, limits);
        if (JSON.stringify(next) === JSON.stringify(options ?? {})) continue;
        await apiRequest(path, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ meta: { options: next } }),
        });
      } catch {
        failed.push(config.field);
      }
    }
  }
  return failed;
}

/** What a permission set key may be (the Engine refuses anything else). */
const SET_KEY = /^[a-z0-9][a-z0-9:_.-]{0,127}$/;

/** A set key as a path segment: checked, and left as is (it holds only URL-safe characters). */
function setKeyPath(setKey: string): string {
  if (!SET_KEY.test(setKey)) throw new Error(`Not a permission set key: "${setKey}"`);
  return setKey;
}

/** The managed permission set of a form: `form:<form_key>`. */
export function formPermissionSetKey(formKey: string): string {
  // No case folding: two form keys that differ only by case would share one
  // set, and applying one form's set would delete the other's rules.
  const key = `form:${formKey}`;
  if (!SET_KEY.test(key)) {
    throw new Error(`Form key "${formKey}" cannot name a permission set (use lowercase a-z, 0-9, _ . - only)`);
  }
  return key;
}

/** Body of `POST /api/permissions/sets/{set_key}/apply`. */
export interface ApplyPermissionSetBody {
  rules: Array<{
    policy: string;
    collection: string;
    action: 'read' | 'update' | 'create' | 'delete';
    permissions: Record<string, unknown> | null;
    fields: string[];
    validation?: Record<string, unknown> | null;
    presets?: Record<string, unknown> | null;
  }>;
  item?: { collection: string; data: Record<string, unknown> } | null;
  dry_run?: boolean;
}

/** Answer of `POST /api/permissions/sets/{set_key}/apply`. */
export interface ApplyPermissionSetResult {
  set_key: string;
  removed: number;
  created: Array<string | number>;
  item: AnyItem | null;
}

/** True when the backend answers that a route does not exist (404 or 405). */
function isMissingEndpoint(err: unknown): boolean {
  const status = (err as { status?: number } | null)?.status;
  if (status === 405) return true;
  if (status !== 404) return false;
  const errors = (err as { errors?: unknown[] } | null)?.errors ?? [];
  const codes = errors
    .map((e) => (e as { extensions?: { code?: unknown } } | null)?.extensions?.code)
    .filter((c): c is string => typeof c === 'string');
  return codes.length === 0 || codes.every((c) => c === 'ROUTE_NOT_FOUND');
}

/**
 * The rules tagged with a managed permission set, or `null` when the backend
 * has no permission-set endpoint.
 */
export async function readPermissionSet(
  setKey: string,
): Promise<Array<Pick<Permission, 'id' | 'policy' | 'action' | 'collection'>> | null> {
  try {
    const res = await apiRequest<{ data?: unknown }>(`/api/permissions/sets/${setKeyPath(setKey)}`);
    const data = res?.data as unknown;
    const rows = Array.isArray(data)
      ? data
      : Array.isArray((data as { rules?: unknown } | null)?.rules)
        ? ((data as { rules: unknown[] }).rules)
        : [];
    return (rows as Permission[]).map((p) => ({ ...p, id: String(p.id) }));
  } catch (err) {
    if (isMissingEndpoint(err)) return null;
    throw err;
  }
}

/** Apply a managed permission set (one transaction on the server). */
export async function applyPermissionSet(
  setKey: string,
  body: ApplyPermissionSetBody,
): Promise<ApplyPermissionSetResult> {
  const res = await apiRequest<{ data?: ApplyPermissionSetResult } & Partial<ApplyPermissionSetResult>>(
    `/api/permissions/sets/${setKeyPath(setKey)}/apply`,
    { method: 'POST', body: JSON.stringify({ dry_run: false, item: null, ...body }) },
  );
  const out = (res?.data ?? res) as ApplyPermissionSetResult;
  return { set_key: out.set_key ?? setKey, removed: out.removed ?? 0, created: out.created ?? [], item: out.item ?? null };
}

export interface UseFormVersionsOptions {
  /** Versions collection. Default `fb_form_versions`. */
  versionsCollection?: string;
  /** Definitions collection (drafts). Default `fb_definitions`. */
  formsCollection?: string;
}

export interface UseFormVersionsReturn {
  loading: boolean;
  error: string | null;
  /** All versions of a form (by draft id), newest first. */
  list: (formId: string | number) => Promise<FormVersion[]>;
  /** The version new submissions use now, or null (render the draft). */
  current: (formId: string | number) => Promise<FormVersion | null>;
  /** One version by form key and number, or null. */
  getVersion: (formKey: string, version: number) => Promise<FormVersion | null>;
  /** Freeze the draft as the next version (refused on column mismatches). */
  publish: (params: PublishFormParams) => Promise<PublishFormResult>;
}

/** Item row → `FormVersion`. */
export function rowToFormVersion(row: AnyItem): FormVersion {
  return {
    id: row.id as string,
    form: String(row.form ?? ''),
    form_key: String(row.form_key ?? ''),
    version: Number(row.version ?? 0),
    effective_date: String(row.effective_date ?? row.date_created ?? ''),
    definition: (row.definition ?? { name: '', target_collection: '', sections: [] }) as FormDefinition,
    note: (row.note as string | null | undefined) ?? null,
    date_created: (row.date_created as string | null | undefined) ?? null,
    user_created: (row.user_created as string | null | undefined) ?? null,
  };
}

/** Options of `applyStatePermissionPlan`. */
export interface ApplyStatePermissionPlanOptions {
  /**
   * Managed rows before the plan runs. The running list starts from these so
   * a failure part way still names every row the builder made. Default `[]`.
   */
  managed?: FormManagedPermission[];
  /**
   * Called with the running managed list after every row the plan creates,
   * before the next write. Persist it here (the publish flow saves it on the
   * draft) so a later failure cannot leave a generated rule unrecorded, which
   * the next publish would mistake for a hand-written one.
   */
  onCreated?: (managed: FormManagedPermission[]) => Promise<void>;
}

/**
 * Apply a permission plan; returns the managed rows after it.
 *
 * A POST that returns no id is an error: the row exists but could not be
 * recorded as builder-made.
 */
export async function applyStatePermissionPlan(
  plan: StatePermissionPlan,
  options: ApplyStatePermissionPlanOptions = {},
): Promise<FormManagedPermission[]> {
  let managed: FormManagedPermission[] = [...(options.managed ?? [])];
  const upsert = (m: FormManagedPermission) => {
    managed = [...managed.filter((x) => x.id !== m.id), m];
  };
  for (const row of plan.update) {
    const { id, ...payload } = row;
    await apiRequest(`/api/permissions/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    upsert({ id, policy: row.policy, action: row.action });
  }
  for (const row of plan.create) {
    const res = await apiRequest<{ data?: { id?: string | number } }>('/api/permissions', {
      method: 'POST',
      body: JSON.stringify(row),
    });
    const id = res?.data?.id;
    if (id == null) {
      throw new Error(
        `Creating the ${row.action} rule for policy "${row.policy}" returned no id; ` +
          'check the permissions on the target collection before publishing again',
      );
    }
    upsert({ id: String(id), policy: row.policy, action: row.action });
    if (options.onCreated) await options.onCreated(managed);
  }
  for (const id of plan.delete) {
    await apiRequest(`/api/permissions/${encodeURIComponent(id)}`, { method: 'DELETE' });
    managed = managed.filter((m) => m.id !== id);
  }
  return managed;
}

/** True when an error looks like a unique-constraint conflict. */
function isUniqueConflict(err: unknown): boolean {
  const e = err as { status?: number; response?: { status?: number }; message?: string } | null;
  const status = e?.status ?? e?.response?.status;
  if (status === 409) return true;
  return /unique|duplicate|RECORD_NOT_UNIQUE|already exists/i.test(e?.message ?? '');
}

/** Attempts at a version number before giving up on concurrent publishes. */
const PUBLISH_ATTEMPTS = 5;

/** Every permission row on one collection. */
async function readCollectionPermissions(
  collection: string,
): Promise<Array<Pick<Permission, 'id' | 'policy' | 'action' | 'collection'>>> {
  const q = new URLSearchParams();
  q.set('filter', JSON.stringify({ collection: { _eq: collection } }));
  q.set('limit', String(MAX_ROWS));
  q.set('fields', 'id,policy,action,collection');
  const res = await apiRequest<{ data?: Permission[] }>(`/api/permissions?${q.toString()}`);
  return (res?.data ?? []).map((p) => ({ ...p, id: String(p.id) }));
}

/**
 * Ids of the given policies that have admin access (they bypass rules, so no
 * state rule is generated for them). Unreadable policies: none known.
 */
async function readAdminPolicies(ids: string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  try {
    const q = new URLSearchParams();
    q.set('filter', JSON.stringify({ _and: [{ id: { _in: ids } }, { admin_access: { _eq: true } }] }));
    q.set('fields', 'id');
    q.set('limit', String(MAX_ROWS));
    const res = await apiRequest<{ data?: { id: string }[] }>(`/api/policies?${q.toString()}`);
    return (res?.data ?? []).map((p) => String(p.id));
  } catch {
    return [];
  }
}

export function useFormVersions(options: UseFormVersionsOptions = {}): UseFormVersionsReturn {
  const versionsCollection = options.versionsCollection ?? DEFAULT_FORM_VERSIONS_COLLECTION;
  const formsCollection = options.formsCollection ?? DEFAULT_FORMS_COLLECTION;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const versions = useMemo(() => new ItemsService(versionsCollection), [versionsCollection]);
  const drafts = useMemo(() => new ItemsService(formsCollection), [formsCollection]);

  const run = useCallback(async <T>(op: () => Promise<T>, msg: string): Promise<T> => {
    setLoading(true);
    setError(null);
    try {
      return await op();
    } catch (err) {
      setError(err instanceof Error ? err.message : msg);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const readAll = useCallback(
    async (formId: string | number) => {
      const resp = await versions.readByQuery({
        filter: { form: { _eq: String(formId) } },
        sort: ['-version'],
        limit: MAX_ROWS,
      });
      return resp.data.map(rowToFormVersion);
    },
    [versions],
  );

  const list = useCallback(
    (formId: string | number) => run(() => readAll(formId), 'Failed to list form versions'),
    [run, readAll],
  );

  const current = useCallback(
    (formId: string | number) =>
      run(async () => pickCurrentVersion(await readAll(formId)), 'Failed to load the current form version'),
    [run, readAll],
  );

  const getVersion = useCallback(
    (formKey: string, version: number) =>
      run(async () => {
        const resp = await versions.readByQuery({
          filter: { form_key: { _eq: formKey }, version: { _eq: version } },
          limit: 1,
        });
        return resp.data[0] ? rowToFormVersion(resp.data[0]) : null;
      }, 'Failed to load the form version'),
    [run, versions],
  );

  const publish = useCallback(
    (params: PublishFormParams) =>
      run(async () => {
        const { draft, schema } = params;
        // The submission stamp, when the target collection has it, stays
        // readable so a non-admin loads the version the record was filled on.
        const stampReadFields = Object.values(DEFAULT_FORM_STAMP_FIELDS).filter((f) =>
          schema.some((s) => s.field === f),
        );
        if (draft.id == null) throw new Error('Save the form before publishing it');
        const existing = await readAll(draft.id);
        const previous = existing[0]?.definition ?? null;
        const problems = checkPublishable(draft, schema, previous);
        if (problems.length > 0) throw new FormPublishRefusedError(problems);

        const formKey = formKeyOf(draft);
        const persist = async (rows: FormManagedPermission[]) => {
          const { id: _id, ...body } = { ...draft, managed_permissions: rows };
          await drafts.updateOne(draft.id!, { definition: body });
        };
        const warnings: PublishWarning[] = [];

        // Permission by workflow state (only when the form names a workflow).
        // Atomic on the Engine: the tagged rules and the version row are
        // written together by the permission-set endpoint.
        let plan: StatePermissionPlan | null = null;
        let managed = draft.managed_permissions ?? [];
        let setKey: string | null = null;
        let legacy: string[] = [];
        if (draft.workflow?.workflow) {
          setKey = formPermissionSetKey(formKey);
          const tagged = await readPermissionSet(setKey);
          const existingRows = await readCollectionPermissions(draft.target_collection);
          const skipPolicies = await readAdminPolicies([
            ...new Set((draft.state_permissions ?? []).map((c) => c.policy)),
          ]);
          if (tagged) {
            const taggedIds = new Set(tagged.map((t) => t.id));
            const existingIds = new Set(existingRows.map((e) => e.id));
            // Rules an earlier, non-atomic publish made: not tagged, so the
            // set does not replace them; removed once the set is applied.
            legacy = managed.map((m) => m.id).filter((id) => !taggedIds.has(id) && existingIds.has(id));
            plan = planStatePermissions({
              collection: draft.target_collection,
              definition: draft,
              managed: [
                ...tagged.map((t) => ({ id: t.id, policy: String(t.policy), action: t.action as 'read' | 'update' })),
                ...managed.filter((m) => legacy.includes(m.id)),
              ],
              existing: existingRows,
              primaryKey: params.primaryKey,
              readFields: stampReadFields,
              skipPolicies,
            });
          } else {
            setKey = null;
            warnings.push({ code: 'non_atomic_permissions' });
            plan = planStatePermissions({
              collection: draft.target_collection,
              definition: draft,
              managed,
              existing: existingRows,
              primaryKey: params.primaryKey,
              readFields: stampReadFields,
              skipPolicies,
            });
            managed = await applyStatePermissionPlan(plan, { managed, onCreated: persist });
            await persist(managed);
          }
        }
        const rules: PermissionDraft[] = plan
          ? [...plan.update.map(({ id: _id, ...r }: { id: string } & PermissionDraft) => r), ...plan.create]
          : [];

        let savedDraft: FormDefinition = { ...draft, managed_permissions: managed };

        // The number is assigned here, so two publishes at once can pick the
        // same one. With the documented unique index on (form_key, version)
        // the second create fails and is retried with a fresh number; without
        // it, a duplicate seen right after the create is removed and retried.
        const versionData = (number: number, frozenDraft: FormDefinition) => {
          const { id: _draftId, ...frozen } = frozenDraft;
          return {
            form: String(draft.id),
            form_key: formKey,
            version: number,
            effective_date: params.effectiveDate ?? new Date().toISOString(),
            note: params.note ?? null,
            definition: { ...frozen, field_types: snapshotFieldTypes(draft, schema) },
          };
        };
        let latest = existing;
        let row: AnyItem | null = null;
        for (let attempt = 0; attempt < PUBLISH_ATTEMPTS && !row; attempt++) {
          if (attempt > 0) latest = await readAll(draft.id);
          const number = nextVersionNumber(latest);
          let created: AnyItem;
          try {
            if (setKey) {
              // One transaction: replace the form's tagged rules and create
              // the version row. The frozen definition records the new ids
              // only after the answer, so it carries none.
              const applied = await applyPermissionSet(setKey, {
                rules: rules.map((r) => ({
                  policy: r.policy,
                  collection: r.collection,
                  action: r.action,
                  permissions: (r.permissions ?? null) as Record<string, unknown> | null,
                  fields: r.fields ?? ['*'],
                })),
                item: { collection: versionsCollection, data: versionData(number, { ...draft, managed_permissions: [] }) },
              });
              if (!applied.item) throw new Error('The permission set was applied but no version row came back');
              managed = applied.created.map((id, i) => ({
                id: String(id),
                policy: rules[i].policy,
                action: rules[i].action,
              }));
              savedDraft = { ...draft, managed_permissions: managed };
              created = applied.item;
            } else {
              created = await versions.createOne(versionData(number, savedDraft));
            }
          } catch (err) {
            if (isUniqueConflict(err)) continue;
            throw err;
          }
          const same = await versions.readByQuery({
            filter: { form_key: { _eq: formKey }, version: { _eq: number } },
            sort: ['date_created', 'id'],
            limit: MAX_ROWS,
          });
          const first = same.data?.[0];
          if (same.data && same.data.length > 1 && first && String(first.id) !== String(created.id)) {
            await versions.deleteOne(created.id as string);
            continue;
          }
          row = created;
        }
        if (!row) {
          throw new Error('Another publish of this form took every version number tried; publish again');
        }

        if (setKey) {
          // Rules a non-atomic publish made before: the set now covers them.
          const failed: string[] = [];
          for (const id of legacy) {
            try {
              await apiRequest(`/api/permissions/${encodeURIComponent(id)}`, { method: 'DELETE' });
            } catch {
              failed.push(id);
            }
          }
          if (failed.length) warnings.push({ code: 'legacy_cleanup_failed', ids: failed });
          await persist(managed);
        }
        // FB-04: limits set in the builder go onto the field itself
        // (`options.file_limits`), where the Engine enforces them for every
        // writer, not only this form in the browser.
        const failedLimits = await syncFileLimits(draft, schema);
        if (failedLimits.length) warnings.push({ code: 'file_limits_sync_failed', fields: failedLimits });
        return {
          version: rowToFormVersion(row),
          permissions: plan,
          draft: savedDraft,
          atomic: setKey != null,
          warnings,
        };
      }, 'Failed to publish the form'),
    [run, readAll, versions, drafts, versionsCollection],
  );

  return { loading, error, list, current, getVersion, publish };
}

export default useFormVersions;
