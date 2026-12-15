/**
 * Item rights — what the current user may do with one submitted record, for
 * the submission view (FB-07: read-only or editable according to the
 * permission-by-state rules and the user's effective rights).
 *
 * `rightsFromAccess` works the decision out from `GET /permissions/me` (the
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
import type { CollectionActionAccess } from '@buildpad/services';
import { evaluateFilter } from '@buildpad/ui-form';
import { isDisplayElement, toReadOnlyDefinition } from '@buildpad/utils';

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
