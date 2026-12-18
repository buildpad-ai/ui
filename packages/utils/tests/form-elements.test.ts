/**
 * Form elements (FB-02): decimal, phone, repeating group, instruction text and
 * divider — the configs they are placed as, how they render through
 * buildFieldsFromDefinition, and that display-only elements are never
 * treated as columns.
 */
import { describe, expect, it } from 'vitest';
import type { Field, FormDefinition } from '@buildpad/types';
import {
  createFormElement,
  isDisplayElement,
  isFormElementKind,
  PHONE_PATTERN,
  validateRepeaterRows,
} from '../src/form-elements';
import { buildFieldsFromDefinition } from '../src/build-fields-from-definition';
import { checkPublishable, columnFieldsOf, statePermissionFields } from '../src/form-versions';
import { getFieldInterface } from '../src/field-interface-mapper';

const def = (fields: FormDefinition['sections'][number]['fields']): FormDefinition => ({
  name: 'Case',
  target_collection: 'cls_cases',
  sections: [{ id: 's1', fields }],
});

describe('createFormElement', () => {
  it('stores data kinds in extras and display kinds nowhere', () => {
    expect(createFormElement('decimal', 'amount', { label: 'Amount' })).toEqual({
      field: 'amount',
      kind: 'decimal',
      store: 'extras',
      extra: { type: 'decimal', interface: 'input', label: 'Amount' },
    });
    const phone = createFormElement('phone', 'mobile', { validationMessage: 'Bad' });
    expect(phone.store).toBe('extras');
    expect(phone.validation).toEqual({ mobile: { _regex: PHONE_PATTERN } });
    expect(phone.validation_message).toBe('Bad');
    const rep = createFormElement('repeater', 'household');
    expect(rep.extra).toMatchObject({ type: 'json', interface: 'repeater' });
    expect((rep.extra?.options as { fields: unknown[] }).fields).toHaveLength(1);
    const ins = createFormElement('instruction', 'instruction_1', { label: 'Read me' });
    expect(ins).toEqual({ field: 'instruction_1', kind: 'instruction', width: 'full', note: 'Read me' });
    expect(ins.store).toBeUndefined();
  });

  it('tells display kinds apart', () => {
    expect(isDisplayElement({ kind: 'divider' })).toBe(true);
    expect(isDisplayElement({ kind: 'instruction' })).toBe(true);
    expect(isDisplayElement({ kind: 'phone' })).toBe(false);
    expect(isDisplayElement({})).toBe(false);
    expect(isFormElementKind('repeater')).toBe(true);
    expect(isFormElementKind('dropdown')).toBe(false);
  });
});

describe('PHONE_PATTERN', () => {
  const re = new RegExp(PHONE_PATTERN);
  it.each(['+65 9123 4567', '91234567', '(021) 555-0100', '+1.202.555.0100'])('accepts %s', (v) => {
    expect(re.test(v)).toBe(true);
  });
  it.each(['abc', '12', '+65 9123 4567 x', '-91234567'])('refuses %s', (v) => {
    expect(re.test(v)).toBe(false);
  });
});

describe('buildFieldsFromDefinition with elements', () => {
  const schema: Field[] = [
    { collection: 'cls_cases', field: 'title', type: 'string', meta: { id: 1, collection: 'cls_cases', field: 'title', interface: 'input' } as Field['meta'] },
  ];

  it('renders instruction and divider as alias presentation fields', () => {
    const out = buildFieldsFromDefinition(
      schema,
      def([
        { field: 'instruction_1', kind: 'instruction', note: 'Fill in all parts.' },
        { field: 'divider_1', kind: 'divider', note: 'Household' },
        { field: 'title' },
      ]),
    );
    const ins = out.find((f) => f.field === 'instruction_1')!;
    expect(ins.type).toBe('alias');
    expect(ins.meta?.interface).toBe('presentation-notice');
    expect(ins.meta?.options).toMatchObject({ text: 'Fill in all parts.' });
    expect(ins.meta?.store).toBeUndefined();
    const div = out.find((f) => f.field === 'divider_1')!;
    expect(div.meta?.interface).toBe('presentation-divider');
    expect(div.meta?.options).toMatchObject({ title: 'Household' });
    // Not flagged missing although no such column exists.
    expect(div.meta?.special).not.toContain('__missing__');
  });

  it('carries a validation rule onto extras and column fields', () => {
    const phone = createFormElement('phone', 'mobile', { validationMessage: 'Bad phone' });
    const out = buildFieldsFromDefinition(
      schema,
      def([phone, { field: 'title', validation: { title: { _nempty: true } } }]),
    );
    const m = out.find((f) => f.field === 'mobile')!;
    expect(m.meta?.validation).toEqual(phone.validation);
    expect(m.meta?.validation_message).toBe('Bad phone');
    expect(out.find((f) => f.field === 'title')!.meta?.validation).toEqual({ title: { _nempty: true } });
  });

  it('renders a repeating group with the repeater interface', () => {
    const out = buildFieldsFromDefinition(schema, def([createFormElement('repeater', 'household')]));
    const f = out.find((x) => x.field === 'household')!;
    expect(f.type).toBe('json');
    expect(f.meta?.store).toBe('extras');
    expect(getFieldInterface(f).type).toBe('repeater');
  });

  it('leaves a definition without elements unchanged', () => {
    const out = buildFieldsFromDefinition(schema, def([{ field: 'title' }]));
    const t = out.find((f) => f.field === 'title')!;
    expect(t.meta?.validation).toBeUndefined();
  });
});

describe('display elements and publishing', () => {
  const d = def([
    { field: 'title' },
    { field: 'instruction_1', kind: 'instruction', note: 'x' },
    { field: 'divider_1', kind: 'divider' },
    createFormElement('decimal', 'amount'),
  ]);

  it('are not column fields', () => {
    expect(columnFieldsOf(d)).toEqual(['title']);
  });

  it('do not block publishing as missing columns', () => {
    const problems = checkPublishable(d, [{ collection: 'cls_cases', field: 'title', type: 'string' } as Field], null);
    expect(problems).toEqual([]);
  });

  it('are not in generated permission fields', () => {
    expect(statePermissionFields(d, { statusField: 'status' }, 'read')).toEqual(['extras', 'id', 'status', 'title']);
  });
});

describe('validateRepeaterRows', () => {
  const children = [
    { field: 'name', required: true },
    { field: 'age', type: 'integer' as const },
    { field: 'income', type: 'decimal' as const },
    { field: 'carer', type: 'boolean' as const },
  ];
  it('reports required and type problems per row', () => {
    expect(
      validateRepeaterRows(
        [
          { name: 'A', age: 3, income: 1.5, carer: true },
          { name: '', age: 2.5, carer: 'yes' },
        ],
        children,
      ),
    ).toEqual([
      { row: 1, field: 'name', kind: 'required' },
      { row: 1, field: 'age', kind: 'type' },
      { row: 1, field: 'carer', kind: 'type' },
    ]);
  });
  it('treats a non-list as no rows', () => {
    expect(validateRepeaterRows(null, children)).toEqual([]);
  });
});
