import { describe, expect, it } from 'vitest';
import { buildSubmissionListConfig } from '../src/form-submissions';

const def = {
  id: 'def-1',
  key: 'grant',
  workflow: { workflow: 'wf-1', status_field: 'state' },
  sections: [
    {
      id: 's1',
      fields: [
        { field: 'company' },
        { field: 'amount' },
        { field: 'not_a_column' },
        { field: 'email' },
        { field: 'phone' },
        { field: 'notes' },
      ],
    },
  ],
} as never;

const schema = ['id', 'state', 'status', 'date_created', 'user_created', 'fb_form_key', 'fb_form_version', 'company', 'amount', 'email', 'phone', 'notes'];

describe('buildSubmissionListConfig', () => {
  it('filters to the form key, newest first, standard columns then the first four form fields', () => {
    const c = buildSubmissionListConfig(def, schema);
    expect(c.filter).toEqual({ fb_form_key: { _eq: 'grant' } });
    expect(c.sort).toEqual({ by: 'date_created', desc: true });
    expect(c.statusField).toBe('state');
    expect(c.fields).toEqual(['company', 'state', 'date_created', 'user_created', 'amount', 'email', 'phone', 'id']);
    expect(c.dateField).toBe('date_created');
    expect(c.userField).toBe('user_created');
  });

  it('shows every row when the collection has no form-key column, and falls back to the id sort', () => {
    const c = buildSubmissionListConfig({ ...(def as object), workflow: null } as never, ['id', 'company']);
    expect(c.filter).toBeUndefined();
    expect(c.statusField).toBeNull();
    expect(c.sort).toEqual({ by: 'id', desc: true });
    expect(c.fields).toEqual(['company', 'id']);
    expect(c.dateField).toBeNull();
  });

  it('falls back to created_at / created_by columns for the date and the submitter', () => {
    const c = buildSubmissionListConfig(def, ['id', 'state', 'created_at', 'created_by', 'company']);
    expect(c.sort).toEqual({ by: 'created_at', desc: true });
    expect(c.fields).toEqual(['company', 'state', 'created_at', 'created_by', 'id']);
  });

  it('uses the definition id as the key when the form has none, and a custom stamp column', () => {
    const c = buildSubmissionListConfig({ ...(def as object), key: null } as never, ['id', 'form_ref'], { key: 'form_ref' });
    expect(c.filter).toEqual({ form_ref: { _eq: 'def-1' } });
  });
});
