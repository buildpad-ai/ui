/**
 * Form elements — the field kinds the form builder adds beyond plain schema
 * fields (request FB-02): decimal, email, phone, repeating group,
 * instruction text and divider.
 *
 * Pure helpers: `createFormElement` builds the `FormFieldConfig` an element is
 * placed as, `isDisplayElement` tells the display-only kinds (which store
 * nothing) from data fields, and `validateRepeaterRows` checks a repeating
 * group's rows.
 *
 * Every element is an ordinary `FormFieldConfig` with a `kind`: a definition
 * without one behaves exactly as before.
 *
 * @package @buildpad/utils
 */

import type {
  FormElementKind,
  FormFieldConfig,
  RepeaterChildField,
} from '@buildpad/types';

/** Every element kind, in palette order. */
export const FORM_ELEMENT_KINDS: readonly FormElementKind[] = [
  'decimal',
  'email',
  'phone',
  'repeater',
  'instruction',
  'divider',
];

/** The display-only kinds: they render but store nothing. */
const DISPLAY_KINDS: ReadonlySet<FormElementKind> = new Set(['instruction', 'divider']);

/** Interface a repeating group is rendered with (`field.meta.interface`). */
export const REPEATER_INTERFACE = 'repeater';

/**
 * A phone number: optional leading `+`, then digits (the first may be an opening bracket) with spaces, dashes,
 * dots or brackets; 6 to 20 characters in all.
 */
export const PHONE_PATTERN = '^\\+?[0-9(][0-9 ().-]{4,18}[0-9]$';

/**
 * A strict phone number in E.164 form: `+`, a country code that does not
 * start with 0, then 7 to 15 digits in all, nothing else. Offered as the
 * phone field's preset pattern.
 */
export const E164_PHONE_PATTERN = '^\\+[1-9][0-9]{6,14}$';

/**
 * An email address: a local part, `@`, and a domain with at least one dot.
 * No spaces, one `@`. The same practical check the HTML `type=email` input
 * uses, written as a DaaS `_regex` pattern.
 */
export const EMAIL_PATTERN =
  "^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$";

/** Whether a field config is a display-only element (instruction, divider). */
export function isDisplayElement(config: Pick<FormFieldConfig, 'kind'>): boolean {
  return config.kind != null && DISPLAY_KINDS.has(config.kind);
}

/** Whether a string is a known element kind. */
export function isFormElementKind(value: unknown): value is FormElementKind {
  return typeof value === 'string' && (FORM_ELEMENT_KINDS as readonly string[]).includes(value);
}

/**
 * The phone validation rule for a field key. `pattern` replaces the default
 * {@link PHONE_PATTERN} (e.g. {@link E164_PHONE_PATTERN}, or a national
 * format); an empty pattern means the default.
 */
export function phoneValidationRule(field: string, pattern?: string | null): Record<string, unknown> {
  return { [field]: { _regex: pattern && pattern.trim() ? pattern.trim() : PHONE_PATTERN } };
}

/** The email validation rule for a field key. */
export function emailValidationRule(field: string): Record<string, unknown> {
  return { [field]: { _regex: EMAIL_PATTERN } };
}

/**
 * The `_regex` pattern of a field's format rule (`validation` of an email or
 * phone element), or null when it has none. Used to keep a custom phone
 * pattern when the field is renamed.
 */
export function formatPatternOf(config: Pick<FormFieldConfig, 'field' | 'validation'>): string | null {
  const rule = config.validation?.[config.field] as { _regex?: unknown } | undefined;
  return typeof rule?._regex === 'string' ? rule._regex : null;
}

/** The format rule of an email or phone element for a (possibly new) key. */
export function formatValidationRule(
  kind: FormElementKind,
  field: string,
  pattern?: string | null,
): Record<string, unknown> | null {
  if (kind === 'email') return emailValidationRule(field);
  if (kind === 'phone') return phoneValidationRule(field, pattern);
  return null;
}

/** Options for {@link createFormElement}. */
export interface CreateFormElementOptions {
  /** Label (data kinds), text (instruction) or title (divider). */
  label?: string;
  /** Child fields of a repeating group (default: one text child). */
  children?: RepeaterChildField[];
  /** Validation message of an email or phone field. */
  validationMessage?: string;
  /** Format pattern of a phone field (default {@link PHONE_PATTERN}). */
  pattern?: string;
}

/**
 * The `FormFieldConfig` a new element is placed as. Data kinds (decimal,
 * phone, repeating group) are stored in the extras JSON, so adding one needs
 * no DDL; display kinds store nothing.
 *
 * @param kind  The element kind.
 * @param field The key: the extras key of a data kind, a unique id of a display kind.
 */
export function createFormElement(
  kind: FormElementKind,
  field: string,
  opts: CreateFormElementOptions = {},
): FormFieldConfig {
  const { label } = opts;
  switch (kind) {
    case 'decimal':
      return {
        field,
        kind,
        store: 'extras',
        extra: { type: 'decimal', interface: 'input', label },
      };
    case 'email':
    case 'phone':
      return {
        field,
        kind,
        store: 'extras',
        extra: { type: 'string', interface: 'input', label },
        validation:
          kind === 'email' ? emailValidationRule(field) : phoneValidationRule(field, opts.pattern),
        ...(opts.validationMessage ? { validation_message: opts.validationMessage } : {}),
      };
    case 'repeater':
      return {
        field,
        kind,
        store: 'extras',
        width: 'full',
        extra: {
          type: 'json',
          interface: REPEATER_INTERFACE,
          label,
          options: { fields: opts.children ?? [{ field: 'item', name: 'Item', type: 'string' }] },
        },
      };
    case 'instruction':
    case 'divider':
      return { field, kind, width: 'full', ...(label ? { note: label } : {}) };
  }
}

/** One problem found in a repeating group's rows. */
export interface RepeaterRowProblem {
  /** 0-based row index. */
  row: number;
  /** Child field key. */
  field: string;
  kind: 'required' | 'type';
}

function isEmpty(v: unknown): boolean {
  return v === null || v === undefined || v === '';
}

/**
 * Check a repeating group's rows against its child fields: a required child
 * must hold a value, a numeric child a number, a boolean child a boolean.
 * A non-array value is treated as no rows.
 */
export function validateRepeaterRows(
  rows: unknown,
  children: RepeaterChildField[],
): RepeaterRowProblem[] {
  if (!Array.isArray(rows)) return [];
  const problems: RepeaterRowProblem[] = [];
  rows.forEach((raw, row) => {
    const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    for (const child of children) {
      const v = r[child.field];
      if (isEmpty(v)) {
        if (child.required) problems.push({ row, field: child.field, kind: 'required' });
        continue;
      }
      const type = child.type ?? 'string';
      const bad =
        ((type === 'integer' || type === 'decimal') &&
          (typeof v !== 'number' || !Number.isFinite(v) || (type === 'integer' && !Number.isInteger(v)))) ||
        (type === 'boolean' && typeof v !== 'boolean');
      if (bad) problems.push({ row, field: child.field, kind: 'type' });
    }
  });
  return problems;
}
