/**
 * Published form versions — pure logic (`@buildpad/utils/form-versions`).
 *
 * Covers the publish gate (missing / retyped column), picking the version new
 * submissions use, submission stamps, the read-only collapse and the
 * permission-by-state plan, including that it never touches a hand-written
 * rule and never grants beyond the table.
 */
import { describe, expect, it } from 'vitest';
import type { FormDefinition } from '@buildpad/types';
import {
  buildSubmissionStamp,
  checkPublishable,
  columnFieldsOf,
  formKeyOf,
  nextVersionNumber,
  pickCurrentVersion,
  planStatePermissions,
  snapshotFieldTypes,
  toReadOnlyDefinition,
} from '@buildpad/utils';

const DEF: FormDefinition = {
  id: 'f1',
  name: 'Application',
  target_collection: 'applications',
  key: 'application',
  sections: [
    {
      id: 's1',
      fields: [
        { field: 'full_name', required: true },
        { field: 'nric', store: 'column' },
        { field: 'living', store: 'extras', extra: { type: 'string' } },
      ],
    },
  ],
};

const SCHEMA = [
  { field: 'id', type: 'uuid' },
  { field: 'full_name', type: 'string' },
  { field: 'nric', type: 'string' },
  { field: 'status', type: 'string' },
];

describe('columnFieldsOf / formKeyOf', () => {
  it('lists column-stored fields only (store defaults to column)', () => {
    expect(columnFieldsOf(DEF)).toEqual(['full_name', 'nric']);
  });
  it('uses the key, else the id', () => {
    expect(formKeyOf(DEF)).toBe('application');
    expect(formKeyOf({ ...DEF, key: null })).toBe('f1');
  });
});

describe('checkPublishable', () => {
  it('passes when every column exists', () => {
    expect(checkPublishable(DEF, SCHEMA)).toEqual([]);
  });
  it('refuses a missing column (extras fields need none)', () => {
    expect(checkPublishable(DEF, SCHEMA.filter((f) => f.field !== 'nric'))).toEqual([
      { field: 'nric', kind: 'missing' },
    ]);
  });
  it('refuses a column whose type differs from the last version', () => {
    const previous = { field_types: { full_name: 'string', nric: 'integer' } };
    expect(checkPublishable(DEF, SCHEMA, previous)).toEqual([
      { field: 'nric', kind: 'typeChanged', expected: 'integer', actual: 'string' },
    ]);
  });
  it('snapshots column types for the next check', () => {
    expect(snapshotFieldTypes(DEF, SCHEMA)).toEqual({ full_name: 'string', nric: 'string' });
  });
});

describe('versions', () => {
  const now = new Date('2026-06-01T00:00:00Z');
  const versions = [
    { version: 1, effective_date: '2026-01-01T00:00:00Z' },
    { version: 2, effective_date: '2026-05-01T00:00:00Z' },
    { version: 3, effective_date: '2026-07-01T00:00:00Z' }, // scheduled
  ];
  it('current = highest effective version', () => {
    expect(pickCurrentVersion(versions, now)?.version).toBe(2);
  });
  it('none effective → null (render the draft)', () => {
    expect(pickCurrentVersion([versions[2]], now)).toBeNull();
    expect(pickCurrentVersion([], now)).toBeNull();
  });
  it('next number', () => {
    expect(nextVersionNumber([])).toBe(1);
    expect(nextVersionNumber(versions)).toBe(4);
  });
});

describe('buildSubmissionStamp', () => {
  it('stamps only columns the collection has', () => {
    expect(buildSubmissionStamp('application', 2, ['fb_form_key', 'fb_form_version'])).toEqual({
      fb_form_key: 'application',
      fb_form_version: 2,
    });
    expect(buildSubmissionStamp('application', 2, ['fb_form_key'])).toEqual({
      fb_form_key: 'application',
    });
    expect(buildSubmissionStamp('application', 2, ['title'])).toEqual({});
  });
  it('omits the version when rendered from the draft', () => {
    expect(buildSubmissionStamp('k', null, ['fb_form_key', 'fb_form_version'])).toEqual({
      fb_form_key: 'k',
    });
  });
  it('honours custom stamp columns', () => {
    expect(buildSubmissionStamp('k', 1, ['form', 'form_v'], { key: 'form', version: 'form_v' })).toEqual({
      form: 'k',
      form_v: 1,
    });
  });
});

describe('toReadOnlyDefinition', () => {
  it('makes every field readonly and not required, conditions included', () => {
    const def = toReadOnlyDefinition({
      ...DEF,
      sections: [
        {
          id: 's',
          fields: [{ field: 'a', required: true, conditions: [{ rule: {}, readonly: false, required: true }] }],
        },
      ],
    });
    const f = def.sections[0].fields[0];
    expect(f.readonly).toBe(true);
    expect(f.required).toBe(false);
    expect(f.conditions?.[0]).toMatchObject({ readonly: true, required: false });
  });
});

describe('planStatePermissions', () => {
  const withTable: FormDefinition = {
    ...DEF,
    workflow: { workflow: 'wf1', status_field: 'status' },
    state_permissions: [
      { policy: 'applicant', state: 'Draft', access: 'edit' },
      { policy: 'applicant', state: 'Screening', access: 'view' },
      { policy: 'officer', state: 'Screening', access: 'edit' },
    ],
  };

  it('creates filtered read/update rules with the form fields only', () => {
    const plan = planStatePermissions({
      collection: 'applications',
      definition: withTable,
      managed: [],
      existing: [],
    });
    expect(plan.update).toEqual([]);
    expect(plan.delete).toEqual([]);
    expect(plan.conflicts).toEqual([]);
    const read = plan.create.find((r) => r.policy === 'applicant' && r.action === 'read');
    expect(read?.permissions).toEqual({ status: { _in: ['Draft', 'Screening'] } });
    expect(read?.fields).toEqual(['extras', 'full_name', 'id', 'nric', 'status']);
    const update = plan.create.find((r) => r.policy === 'applicant' && r.action === 'update');
    expect(update?.permissions).toEqual({ status: { _in: ['Draft'] } });
    // The state column is moved by the workflow, never by an edit.
    expect(update?.fields).not.toContain('status');
    expect(plan.create.filter((r) => r.policy === 'officer')).toHaveLength(2);
    // No rule is ever unfiltered.
    for (const r of plan.create) expect(r.permissions).toHaveProperty('status');
  });

  it('updates its own rows and deletes those whose cells are gone', () => {
    const plan = planStatePermissions({
      collection: 'applications',
      definition: {
        ...withTable,
        state_permissions: [{ policy: 'applicant', state: 'Draft', access: 'view' }],
      },
      managed: [
        { id: 'p1', policy: 'applicant', action: 'read' },
        { id: 'p2', policy: 'applicant', action: 'update' },
        { id: 'p3', policy: 'officer', action: 'read' },
      ],
      existing: [
        { id: 'p1', policy: 'applicant', action: 'read', collection: 'applications' },
        { id: 'p2', policy: 'applicant', action: 'update', collection: 'applications' },
        { id: 'p3', policy: 'officer', action: 'read', collection: 'applications' },
      ],
    });
    expect(plan.create).toEqual([]);
    expect(plan.update.map((u) => u.id)).toEqual(['p1']);
    expect(plan.delete.sort()).toEqual(['p2', 'p3']);
  });

  it('leaves a hand-written rule alone and reports it', () => {
    const plan = planStatePermissions({
      collection: 'applications',
      definition: withTable,
      managed: [],
      existing: [{ id: 'hand', policy: 'officer', action: 'read', collection: 'applications' }],
    });
    expect(plan.conflicts).toEqual([{ policy: 'officer', action: 'read', permission: 'hand' }]);
    expect(plan.create.some((r) => r.policy === 'officer' && r.action === 'read')).toBe(false);
    expect(plan.delete).toEqual([]);
    expect(plan.update).toEqual([]);
  });

  it('recreates a managed row that was deleted by hand', () => {
    const plan = planStatePermissions({
      collection: 'applications',
      definition: { ...withTable, state_permissions: [{ policy: 'officer', state: 'Screening', access: 'view' }] },
      managed: [{ id: 'gone', policy: 'officer', action: 'read' }],
      existing: [],
    });
    expect(plan.create).toHaveLength(1);
    expect(plan.delete).toEqual([]);
  });
});
