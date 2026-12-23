/**
 * Server-side field validation errors (request FB-09).
 *
 * A collection that opts in (`enforce_field_validation: true` on its meta)
 * has each field's `required` and `validation` rule checked by the Engine on
 * create and update. A refused write answers 400 with
 *
 * ```json
 * { "errors": [{ "message": "…", "extensions": {
 *     "code": "FIELD_VALIDATION_FAILED",
 *     "fields": [{ "field": "email", "rule": "validation", "message": "Enter a valid email" }]
 * } }] }
 * ```
 *
 * naming every failing field. `fieldValidationErrors` turns such an error (an
 * `ApiRequestError`, or anything carrying its `errors` array) into a message
 * per field, so a form can show each one next to its field.
 *
 * @package @buildpad/utils
 */

/** The `extensions.code` of a refused write. */
export const FIELD_VALIDATION_FAILED = 'FIELD_VALIDATION_FAILED';

/** One failing field of a `FIELD_VALIDATION_FAILED` error. */
export interface FieldValidationFailure {
  field: string;
  rule: 'required' | 'validation' | string;
  message: string;
}

/** The failing fields of a `FIELD_VALIDATION_FAILED` error, or `[]`. */
export function fieldValidationFailures(err: unknown): FieldValidationFailure[] {
  if (!err || typeof err !== 'object') return [];
  const errors = (err as { errors?: unknown }).errors;
  if (!Array.isArray(errors)) return [];
  const out: FieldValidationFailure[] = [];
  for (const e of errors) {
    const ext = (e as { extensions?: { code?: unknown; fields?: unknown } } | null)?.extensions;
    if (ext?.code !== FIELD_VALIDATION_FAILED || !Array.isArray(ext.fields)) continue;
    for (const f of ext.fields as Array<Record<string, unknown>>) {
      if (!f || typeof f.field !== 'string' || !f.field) continue;
      out.push({
        field: f.field,
        rule: typeof f.rule === 'string' ? f.rule : 'validation',
        message: typeof f.message === 'string' ? f.message : '',
      });
    }
  }
  return out;
}

/**
 * A message per failing field (first failure wins) of a
 * `FIELD_VALIDATION_FAILED` error; empty when the error is not one.
 *
 * @param fallback Message for a failure the server sent without one.
 */
export function fieldValidationErrors(
  err: unknown,
  fallback = 'Invalid value',
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of fieldValidationFailures(err)) {
    if (!(f.field in out)) out[f.field] = f.message || fallback;
  }
  return out;
}
