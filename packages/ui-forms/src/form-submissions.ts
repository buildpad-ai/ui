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
  /**
   * Columns in order: the first form field (the row's title), workflow
   * state, submitted date, submitted by, the next form fields, id last.
   */
  fields: string[];
  /** Newest first: by the submitted date, else by id. */
  sort: { by: string; desc: boolean } | null;
  /** Column holding the workflow state, when the collection has it. */
  statusField: string | null;
  /** Column holding when the row was submitted, when the collection has one. */
  dateField: string | null;
  /** Column holding who submitted the row (a user id), when the collection has one. */
  userField: string | null;
}

/** How many of the form's own fields are shown. */
export const SUBMISSION_FORM_FIELD_COLUMNS = 4;

/** Columns tried, in order, for the submitted date and the submitter. */
export const SUBMISSION_DATE_FIELDS = ['date_created', 'created_at', 'submitted_at'];
export const SUBMISSION_USER_FIELDS = ['user_created', 'created_by', 'submitter'];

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
  const dateField = SUBMISSION_DATE_FIELDS.find((f) => names.has(f)) ?? null;
  const userField = SUBMISSION_USER_FIELDS.find((f) => names.has(f)) ?? null;

  const own = columnFieldsOf(def)
    .filter((f) => names.has(f) && f !== 'id' && f !== statusField && f !== dateField && f !== userField)
    .slice(0, SUBMISSION_FORM_FIELD_COLUMNS);

  const fields: string[] = [];
  const add = (f: string | null | undefined) => {
    if (f && names.has(f) && !fields.includes(f)) fields.push(f);
  };
  add(own[0]);
  add(statusField);
  add(dateField);
  add(userField);
  own.slice(1).forEach(add);
  add('id');

  const sortBy = dateField ?? (names.has('id') ? 'id' : null);
  return { filter, fields, sort: sortBy ? { by: sortBy, desc: true } : null, statusField, dateField, userField };
}
