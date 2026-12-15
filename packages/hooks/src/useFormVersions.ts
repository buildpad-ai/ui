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
  checkPublishable,
  DEFAULT_FORM_VERSIONS_COLLECTION,
  formKeyOf,
  nextVersionNumber,
  pickCurrentVersion,
  planStatePermissions,
  snapshotFieldTypes,
  type PublishProblem,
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
 * workflow), through the ordinary `/api/permissions` endpoints. Only rows the
 * builder generated are ever changed or deleted.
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

/** Result of `publish`. */
export interface PublishFormResult {
  version: FormVersion;
  /** Permission changes applied (null when the form names no workflow). */
  permissions: StatePermissionPlan | null;
  /** The draft as saved after publishing (with its new managed permission ids). */
  draft: FormDefinition;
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
        if (draft.id == null) throw new Error('Save the form before publishing it');
        const existing = await readAll(draft.id);
        const previous = existing[0]?.definition ?? null;
        const problems = checkPublishable(draft, schema, previous);
        if (problems.length > 0) throw new FormPublishRefusedError(problems);

        // Permission by workflow state (only when the form names a workflow).
        let plan: StatePermissionPlan | null = null;
        let managed = draft.managed_permissions ?? [];
        if (draft.workflow?.workflow) {
          plan = planStatePermissions({
            collection: draft.target_collection,
            definition: draft,
            managed,
            existing: await readCollectionPermissions(draft.target_collection),
            primaryKey: params.primaryKey,
          });
          const persist = async (rows: FormManagedPermission[]) => {
            const { id: _id, ...body } = { ...draft, managed_permissions: rows };
            await drafts.updateOne(draft.id!, { definition: body });
          };
          managed = await applyStatePermissionPlan(plan, { managed, onCreated: persist });
          await persist(managed);
        }

        const savedDraft: FormDefinition = { ...draft, managed_permissions: managed };

        // The number is assigned here, so two publishes at once can pick the
        // same one. With the documented unique index on (form_key, version)
        // the second create fails and is retried with a fresh number; without
        // it, a duplicate seen right after the create is removed and retried.
        const { id: _draftId, ...frozen } = savedDraft;
        const formKey = formKeyOf(draft);
        let latest = existing;
        let row: AnyItem | null = null;
        for (let attempt = 0; attempt < PUBLISH_ATTEMPTS && !row; attempt++) {
          if (attempt > 0) latest = await readAll(draft.id);
          const number = nextVersionNumber(latest);
          let created: AnyItem;
          try {
            created = await versions.createOne({
              form: String(draft.id),
              form_key: formKey,
              version: number,
              effective_date: params.effectiveDate ?? new Date().toISOString(),
              note: params.note ?? null,
              definition: { ...frozen, field_types: snapshotFieldTypes(draft, schema) },
            });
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
        return { version: rowToFormVersion(row), permissions: plan, draft: savedDraft };
      }, 'Failed to publish the form'),
    [run, readAll, versions, drafts],
  );

  return { loading, error, list, current, getVersion, publish };
}

export default useFormVersions;
