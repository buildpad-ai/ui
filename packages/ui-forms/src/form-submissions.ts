/**
 * Form submissions list: which rows of the form's target collection belong to
 * the form, which columns to show and in what order. Pure; the
 * `/forms/[id]/submissions` page feeds it the definition and the column names
 * of the target collection.
 *
 * @package @buildpad/ui-forms
 */

import { columnFieldsOf, DEFAULT_FORM_STAMP_FIELDS, DEFAULT_FORM_STATUS_FIELD, formKeyOf } from '@buildpad/utils';
import type { FormDefinition, FormStampFields } from '@buildpad/types';

export interface SubmissionListConfig {
  /** Filter for the form's own rows (by its stamped form key), or undefined when the rows carry no key. */
  filter?: Record<string, unknown>;
  /** Columns to show: id, workflow state, created, created by, then the first form fields. */
  fields: string[];
  /** Newest first. */
  sort: { by: string; desc: boolean } | null;
  /** Column holding the workflow state, when the collection has it. */
  statusField: string | null;
}

/** How many of the form's own fields follow the standard columns. */
export const SUBMISSION_FORM_FIELD_COLUMNS = 4;

export function buildSubmissionListConfig(
  def: Pick<FormDefinition, 'id' | 'key' | 'sections' | 'workflow'>,
  schemaFieldNames: Iterable<string>,
  stampFields: FormStampFields = {},
): SubmissionListConfig {
  const names = new Set(schemaFieldNames);
  const keyCol = stampFields.key ?? DEFAULT_FORM_STAMP_FIELDS.key;
  const formKey = formKeyOf(def);
  const filter = names.has(keyCol) && formKey ? { [keyCol]: { _eq: formKey } } : undefined;

  const wanted = def.workflow?.status_field || DEFAULT_FORM_STATUS_FIELD;
  const statusField = names.has(wanted) ? wanted : null;

  const fields: string[] = [];
  const add = (f: string | null) => {
    if (f && names.has(f) && !fields.includes(f)) fields.push(f);
  };
  add('id');
  add(statusField);
  add('date_created');
  add('user_created');
  let extra = 0;
  for (const f of columnFieldsOf(def)) {
    if (extra >= SUBMISSION_FORM_FIELD_COLUMNS) break;
    if (names.has(f) && !fields.includes(f)) {
      fields.push(f);
      extra++;
    }
  }

  const sortBy = names.has('date_created') ? 'date_created' : names.has('id') ? 'id' : null;
  return { filter, fields, sort: sortBy ? { by: sortBy, desc: true } : null, statusField };
}
