/**
 * Item rights — what the current user may do with one submitted record, for
 * the submission view (FB-07: read-only or editable according to the
 * permission-by-state rules and the user's effective rights).
 *
 * `fetchItemRights` asks the Engine (`GET /api/permissions/me/:collection/:id`,
 * FB-12): the server runs the read's and the update's own checks on the row,
 * row filter included, and answers per field. This is the answer the form
 * uses whenever the backend has the endpoint.
 *
 * `rightsFromAccess` is the fallback for a backend without it: it works the
 * decision out in the browser from `GET /permissions/me` (the
 * merged rules of the user's policies): the item may be edited when an
 * `update` rule exists and its item filter matches the record, viewed when a
 * `read` rule does. The publish step of the permission-by-state table writes
 * exactly such rules, filtered on the status column, so a record in a state
 * the user may only view comes out view-only.
 *
 * The decision only ever narrows: the server enforces the same rules on save,
 * and a filter this check cannot evaluate (a `$CURRENT_USER` variable, an
 * operator it does not know) counts as not matching, so the view falls back
 * to read-only rather than offering an edit the server would refuse.
 *
 * `applyItemRights` turns a decision into the definition to render.
 *
 * @package @buildpad/ui-forms
 */

import type { FormDefinition, FormItemRights } from '@buildpad/types';
import { apiRequest, ApiRequestError, type CollectionActionAccess } from '@buildpad/services';
import { evaluateFilter } from '@buildpad/ui-form';
import { isDisplayElement, toReadOnlyDefinition } from '@buildpad/utils';

/** The Engine's answer for one item (`data` of `GET /api/permissions/me/:collection/:id`). */
export interface EngineItemRights {
  collection: string;
  item: string;
  read: { access: boolean; fields?: string[] };
  update: { access: boolean; fields?: string[]; presets?: Record<string, unknown> };
  delete: { access: boolean };
  fields?: Record<string, { readable: boolean; writable: boolean }>;
  version?: string | null;
}

/** The Engine's per-item answer → the form's rights. */
export function rightsFromEngine(answer: EngineItemRights): FormItemRights {
  const view = answer.read?.access === true;
  const edit = view && answer.update?.access === true;
  const fields: FormItemRights['fields'] = {};
  for (const [k, r] of Object.entries(answer.fields ?? {})) {
    fields[k] = { readable: view && r.readable === true, writable: edit && r.writable === true };
  }
  return { view, edit, fields };
}

/**
 * Whether an error says the backend has no per-item rights endpoint: 405, or
 * a 404 that is not the Engine's own "no such row" answer (an Engine 404 names
 * an error code; a missing route answers a page or `ROUTE_NOT_FOUND`).
 */
export function isMissingRightsEndpoint(err: unknown): boolean {
  if (!(err instanceof ApiRequestError)) return false;
  if (err.status === 405) return true;
  if (err.status !== 404) return false;
  const codes = (err.errors ?? [])
    .map((e) => (e as { extensions?: { code?: unknown } } | null)?.extensions?.code)
    .filter((c): c is string => typeof c === 'string');
  return codes.length === 0 || codes.every((c) => c === 'ROUTE_NOT_FOUND');
}

/**
 * The current user's rights on one item from the Engine's effective-rights
 * endpoint, or `null` when the backend has no such endpoint (then use
 * `rightsFromAccess`). A row hidden from the user (Engine 404) or a
 * collection they may not read (403) is no access. Any other failure throws.
 */
/**
 * One request for every caller that asks the same thing at the same time:
 * several DynamicForm cards mounting on one page share one definition read,
 * one versions list and one rights call per record instead of each sending
 * its own (which could reach the Engine's rate limit, 429). Only requests in
 * flight are shared; once settled the next call asks again, so nothing goes
 * stale.
 */
const shared = new Map<string, Promise<unknown>>();
export function sharedRequest<T>(key: string, run: () => Promise<T>): Promise<T> {
  const hit = shared.get(key);
  if (hit) return hit as Promise<T>;
  const promise = run().finally(() => {
    if (shared.get(key) === promise) shared.delete(key);
  });
  shared.set(key, promise);
  return promise;
}

/** Test helper: forget every shared answer. */
export function clearSharedRequests(): void {
  shared.clear();
}

/** Rights of one record, shared between the cards that show it (see `sharedRequest`). */
export function fetchItemRightsShared(collection: string, itemId: string | number): Promise<FormItemRights | null> {
  return sharedRequest(`rights:${collection}:${String(itemId)}`, () => fetchItemRights(collection, itemId));
}

export async function fetchItemRights(
  collection: string,
  itemId: string | number,
): Promise<FormItemRights | null> {
  try {
    const res = await apiRequest<{ data?: EngineItemRights }>(
      `/api/permissions/me/${encodeURIComponent(collection)}/${encodeURIComponent(String(itemId))}`,
    );
    if (!res?.data || typeof res.data.read !== 'object') return null;
    return rightsFromEngine(res.data);
  } catch (err) {
    if (isMissingRightsEndpoint(err)) return null;
    if (err instanceof ApiRequestError && (err.status === 403 || err.status === 404)) {
      return { view: false, edit: false };
    }
    throw err;
  }
}

function usesDynamicVariable(rule: unknown): boolean {
  return JSON.stringify(rule ?? null).includes('"$');
}

function ruleMatches(
  access: CollectionActionAccess | undefined,
  item: Record<string, unknown>,
): boolean {
  if (!access) return false;
  const rule = access.permissions;
  if (!rule || Object.keys(rule).length === 0) return true;
  if (usesDynamicVariable(rule)) return false;
  try {
    return evaluateFilter(rule, item);
  } catch {
    return false;
  }
}

function fieldSet(access: CollectionActionAccess | undefined): Set<string> | '*' {
  const fields = access?.fields;
  if (!fields || fields.includes('*')) return '*';
  return new Set(fields);
}

/**
 * The current user's rights on `item`, from their merged collection access
 * (`/permissions/me` for the item's collection). `isAdmin` grants everything.
 *
 * @param formFields Keys of the form's data fields, for the per-field answer.
 */
export function rightsFromAccess(
  access: Record<string, CollectionActionAccess> | undefined,
  item: Record<string, unknown>,
  formFields: string[],
  isAdmin = false,
): FormItemRights {
  if (isAdmin) return { view: true, edit: true };
  const read = access?.read;
  const update = access?.update;
  const view = ruleMatches(read, item);
  const edit = view && ruleMatches(update, item);
  const readable = fieldSet(read);
  const writable = fieldSet(update);
  const fields: FormItemRights['fields'] = {};
  for (const f of formFields) {
    const r = view && (readable === '*' || readable.has(f));
    fields[f] = { readable: r, writable: edit && r && (writable === '*' || writable.has(f)) };
  }
  return { view, edit, fields };
}

/** Keys of a definition's data fields (display-only elements left out). */
export function dataFieldsOf(def: Pick<FormDefinition, 'sections'>): string[] {
  return (def.sections ?? []).flatMap((s) =>
    (s.fields ?? []).filter((f) => !isDisplayElement(f)).map((f) => f.field),
  );
}

/**
 * The definition to render for a decision: everything read-only when the
 * item may not be edited; otherwise each field the user may not write is
 * made read-only, and a field the user may not read is hidden. An `extras`
 * field follows the `extras` column's right.
 */
export function applyItemRights(def: FormDefinition, rights: FormItemRights): FormDefinition {
  const ro = rights.edit ? def : toReadOnlyDefinition(def);
  const fields = rights.fields;
  if (!fields) return ro;
  const rightOf = (key: string, store: string | undefined) =>
    fields[store === 'extras' ? 'extras' : key] ?? fields[key];
  return {
    ...ro,
    sections: (ro.sections ?? []).map((s) => ({
      ...s,
      fields: (s.fields ?? []).map((f) => {
        if (isDisplayElement(f)) return f;
        const r = rightOf(f.field, f.store);
        if (!r) return f;
        if (!r.readable) return { ...f, hidden: true, required: false };
        if (!r.writable) return { ...f, readonly: true, required: false };
        return f;
      }),
    })),
  };
}
