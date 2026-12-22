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
  removeHiddenFields,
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

describe('planStatePermissions (own records / my team, Engine ledger 298 shape)', () => {
  const scoped = (cells: FormDefinition['state_permissions'], workflow: FormDefinition['workflow'] = { workflow: 'wf1', status_field: 'status' }): FormDefinition => ({
    ...DEF,
    workflow,
    state_permissions: cells,
  });
  const rule = (def: FormDefinition, policy: string, action: string) =>
    planStatePermissions({ collection: 'applications', definition: def, managed: [], existing: [] }).create.find(
      (r) => r.policy === policy && r.action === action,
    );

  it('own records only wraps the state in _and with user_created = $CURRENT_USER', () => {
    const def = scoped([{ policy: 'applicant', state: 'Draft', access: 'edit', scope: 'own' }]);
    const expected = { _and: [{ status: { _in: ['Draft'] } }, { user_created: { _eq: '$CURRENT_USER' } }] };
    expect(rule(def, 'applicant', 'read')?.permissions).toEqual(expected);
    expect(rule(def, 'applicant', 'update')?.permissions).toEqual(expected);
  });

  it('my team compares the record team column with $CURRENT_USER.<user column>', () => {
    const def = scoped(
      [{ policy: 'officer', state: 'In Review', access: 'edit', scope: 'team' }],
      { workflow: 'wf1', status_field: 'status', team_field: 'team', user_team_field: 'unit' },
    );
    expect(rule(def, 'officer', 'update')?.permissions).toEqual({
      _and: [{ status: { _in: ['In Review'] } }, { team: { _eq: '$CURRENT_USER.unit' } }],
    });
  });

  it('the user team column defaults to the record team column', () => {
    const def = scoped(
      [{ policy: 'officer', state: 'In Review', access: 'view', scope: 'team' }],
      { workflow: 'wf1', status_field: 'status', team_field: 'team' },
    );
    expect(rule(def, 'officer', 'read')?.permissions).toEqual({
      _and: [{ status: { _in: ['In Review'] } }, { team: { _eq: '$CURRENT_USER.team' } }],
    });
  });

  it('mixed scopes of one role join with _or, one branch per scope', () => {
    const def = scoped([
      { policy: 'applicant', state: 'Draft', access: 'edit', scope: 'own' },
      { policy: 'applicant', state: 'Approved', access: 'view' },
    ]);
    expect(rule(def, 'applicant', 'read')?.permissions).toEqual({
      _or: [
        { status: { _in: ['Approved'] } },
        { _and: [{ status: { _in: ['Draft'] } }, { user_created: { _eq: '$CURRENT_USER' } }] },
      ],
    });
    expect(rule(def, 'applicant', 'update')?.permissions).toEqual({
      _and: [{ status: { _in: ['Draft'] } }, { user_created: { _eq: '$CURRENT_USER' } }],
    });
  });

  it('a team cell with no team column grants nothing rather than every record', () => {
    const def = scoped([{ policy: 'officer', state: 'In Review', access: 'view', scope: 'team' }]);
    expect(rule(def, 'officer', 'read')?.permissions).toEqual({ status: { _in: [] } });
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

describe('planStatePermissions: system policies and editable fields', () => {
  const def: FormDefinition = {
    ...DEF,
    workflow: { workflow: 'wf1', status_field: 'status' },
    state_permissions: [
      { policy: 'officer', state: 'Screening', access: 'edit' },
      { policy: 'adm', state: 'Screening', access: 'edit' },
      { policy: '00000000-0000-0000-0000-000000000001', state: 'Screening', access: 'edit' },
    ],
  };

  it('never writes rules for seeded or admin-access policies', () => {
    const plan = planStatePermissions({
      collection: 'applications',
      definition: def,
      managed: [],
      existing: [],
      skipPolicies: ['adm'],
    });
    expect(new Set(plan.create.map((r) => r.policy))).toEqual(new Set(['officer']));
  });

  it('restricts update rule fields per policy and leaves read rules alone', () => {
    const plan = planStatePermissions({
      collection: 'applications',
      definition: { ...def, state_editable_fields: { officer: ['nric'] } },
      managed: [],
      existing: [],
      skipPolicies: ['adm'],
    });
    expect(plan.create.find((r) => r.action === 'update')?.fields).toEqual(['nric']);
    expect(plan.create.find((r) => r.action === 'read')?.fields).toContain('full_name');
  });

  it('writes no update rule when the restriction leaves no field', () => {
    const plan = planStatePermissions({
      collection: 'applications',
      definition: { ...def, state_editable_fields: { officer: ['gone'] } },
      managed: [],
      existing: [],
      skipPolicies: ['adm'],
    });
    expect(plan.create.filter((r) => r.action === 'update')).toEqual([]);
  });
});

describe('planStatePermissions: hidden fields', () => {
  const def: FormDefinition = {
    ...DEF,
    workflow: { workflow: 'wf1', status_field: 'status' },
    state_permissions: [
      { policy: 'officer', state: 'Screening', access: 'edit' },
      { policy: 'applicant', state: 'Screening', access: 'edit' },
      { policy: '00000000-0000-0000-0000-000000000001', state: 'Screening', access: 'view' },
    ],
  };
  const plan = (d: FormDefinition) =>
    planStatePermissions({ collection: 'applications', definition: d, managed: [], existing: [], skipPolicies: [] });
  const rule = (p: ReturnType<typeof plan>, policy: string, action: string) =>
    p.create.find((r) => r.policy === policy && r.action === action);

  it('removes hidden fields from the read and update rules of that policy only', () => {
    const p = plan({ ...def, state_hidden_fields: { applicant: ['nric'] } });
    expect(rule(p, 'applicant', 'read')?.fields).not.toContain('nric');
    expect(rule(p, 'applicant', 'update')?.fields).not.toContain('nric');
    expect(rule(p, 'applicant', 'read')?.fields).toContain('full_name');
    expect(rule(p, 'officer', 'read')?.fields).toContain('nric');
    expect(rule(p, 'officer', 'update')?.fields).toContain('nric');
  });

  it('combines with editable fields', () => {
    const p = plan({ ...def, state_editable_fields: { applicant: ['nric', 'full_name'] }, state_hidden_fields: { applicant: ['nric'] } });
    expect(rule(p, 'applicant', 'update')?.fields).toEqual(['full_name']);
  });

  it('still skips seeded policies', () => {
    const p = plan({ ...def, state_hidden_fields: { '00000000-0000-0000-0000-000000000001': ['nric'] } });
    expect(p.create.some((r) => r.policy === '00000000-0000-0000-0000-000000000001')).toBe(false);
  });

  it('removeHiddenFields leaves fields alone without an entry', () => {
    expect(removeHiddenFields(def, 'officer', ['a', 'b'])).toEqual(['a', 'b']);
  });
});
