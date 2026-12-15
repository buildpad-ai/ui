/**
 * Form elements — the field kinds the form builder adds beyond plain schema
 * fields (request FB-02): decimal, phone, repeating group, instruction text
 * and divider.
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

/** Whether a field config is a display-only element (instruction, divider). */
export function isDisplayElement(config: Pick<FormFieldConfig, 'kind'>): boolean {
  return config.kind != null && DISPLAY_KINDS.has(config.kind);
}

/** Whether a string is a known element kind. */
export function isFormElementKind(value: unknown): value is FormElementKind {
  return typeof value === 'string' && (FORM_ELEMENT_KINDS as readonly string[]).includes(value);
}

/** The phone validation rule for a field key. */
export function phoneValidationRule(field: string): Record<string, unknown> {
  return { [field]: { _regex: PHONE_PATTERN } };
}

/** Options for {@link createFormElement}. */
export interface CreateFormElementOptions {
  /** Label (data kinds), text (instruction) or title (divider). */
  label?: string;
  /** Child fields of a repeating group (default: one text child). */
  children?: RepeaterChildField[];
  /** Validation message of a phone field. */
  validationMessage?: string;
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
    case 'phone':
      return {
        field,
        kind,
        store: 'extras',
        extra: { type: 'string', interface: 'input', label },
        validation: phoneValidationRule(field),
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
