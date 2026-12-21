import { describe, it, expect } from 'vitest';
import { formStampFieldSpecs, missingFormStampFieldSpecs, SUBMISSION_STANDARD_FIELDS } from '../src';

describe('formStampFieldSpecs', () => {
  it('gives fb_form_key and fb_form_version as on the shared submission collection', () => {
    const specs = formStampFieldSpecs();
    expect(specs.map((f) => f.field)).toEqual(['fb_form_key', 'fb_form_version']);
    expect(specs[0]).toEqual(SUBMISSION_STANDARD_FIELDS.find((f) => f.field === 'fb_form_key'));
    expect(specs[0]).toMatchObject({ type: 'string', readonly: true, addIndex: true });
    expect(specs[1]).toMatchObject({ type: 'integer', readonly: true });
  });

  it('missingFormStampFieldSpecs leaves out the ones present (idempotent)', () => {
    expect(missingFormStampFieldSpecs(['id', 'fb_form_key']).map((f) => f.field)).toEqual(['fb_form_version']);
    expect(missingFormStampFieldSpecs(['fb_form_key', 'fb_form_version'])).toEqual([]);
  });
});
