/**
 * Item rights (FB-07): the submission view is editable or read-only according
 * to the permission-by-state rules. `rightsFromAccess` decides from the merged
 * `/permissions/me` rules; `applyItemRights` turns the decision into the
 * definition to render.
 */
import { describe, expect, it } from 'vitest';
import type { FormDefinition } from '@buildpad/types';
import { applyItemRights, dataFieldsOf, rightsFromAccess } from '../src/item-rights';

const status = (states: string[]) => ({ status: { _in: states } });

describe('rightsFromAccess', () => {
  const access = {
    read: { fields: ['id', 'status', 'title', 'notes'], permissions: status(['Draft', 'Screening']) },
    update: { fields: ['title'], permissions: status(['Draft']) },
  };

  it('edits a record in a state the user may edit', () => {
    const r = rightsFromAccess(access, { status: 'Draft' }, ['title', 'notes', 'secret']);
    expect(r.view).toBe(true);
    expect(r.edit).toBe(true);
    expect(r.fields).toEqual({
      title: { readable: true, writable: true },
      notes: { readable: true, writable: false },
      secret: { readable: false, writable: false },
    });
  });

  it('only views a record in a state the user may view', () => {
    const r = rightsFromAccess(access, { status: 'Screening' }, ['title']);
    expect(r).toMatchObject({ view: true, edit: false });
    expect(r.fields?.title).toEqual({ readable: true, writable: false });
  });

  it('refuses a record in a state outside the rules', () => {
    expect(rightsFromAccess(access, { status: 'Closed' }, [])).toMatchObject({ view: false, edit: false });
    expect(rightsFromAccess(undefined, { status: 'Draft' }, [])).toMatchObject({ view: false, edit: false });
  });

  it('treats a rule with a dynamic variable as not matching (never widens)', () => {
    const r = rightsFromAccess(
      { read: { permissions: null }, update: { permissions: { user_created: { _eq: '$CURRENT_USER' } } } },
      { user_created: 'u1' },
      [],
    );
    expect(r).toMatchObject({ view: true, edit: false });
  });

  it('gives an admin everything', () => {
    expect(rightsFromAccess(undefined, {}, ['x'], true)).toEqual({ view: true, edit: true });
  });
});

describe('applyItemRights', () => {
  const def: FormDefinition = {
    name: 'Case',
    target_collection: 'cls_cases',
    sections: [
      {
        id: 's',
        fields: [
          { field: 'title', required: true },
          { field: 'notes' },
          { field: 'secret' },
          { field: 'phone', store: 'extras', extra: { type: 'string' } },
          { field: 'intro', kind: 'instruction', note: 'Read me' },
        ],
      },
    ],
  };

  it('makes everything read-only when the item is not editable', () => {
    const out = applyItemRights(def, { view: true, edit: false });
    expect(out.sections[0].fields.every((f) => f.kind === 'instruction' || f.readonly === true)).toBe(true);
  });

  it('locks unwritable and hides unreadable fields; extras follow the extras column', () => {
    const out = applyItemRights(def, {
      view: true,
      edit: true,
      fields: {
        title: { readable: true, writable: true },
        notes: { readable: true, writable: false },
        secret: { readable: false, writable: false },
        extras: { readable: true, writable: false },
      },
    });
    const [title, notes, secret, phone, intro] = out.sections[0].fields;
    expect(title).toEqual({ field: 'title', required: true });
    expect(notes).toMatchObject({ readonly: true, required: false });
    expect(secret).toMatchObject({ hidden: true });
    expect(phone).toMatchObject({ readonly: true });
    expect(intro).toEqual(def.sections[0].fields[4]);
  });

  it('lists data fields only', () => {
    expect(dataFieldsOf(def)).toEqual(['title', 'notes', 'secret', 'phone']);
  });
});
