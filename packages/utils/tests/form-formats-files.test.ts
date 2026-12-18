/**
 * Form builder gaps found in review:
 * - FB-02: email and phone format checks (phone pattern configurable, E.164 preset);
 * - FB-04: file limits (allowed types, size, count), checked before upload;
 * - FB-08: the standard collection specs and the unique index statement;
 * - FB-09: server-side FIELD_VALIDATION_FAILED errors mapped per field.
 */
import { describe, expect, it } from 'vitest';
import type { Field, FormDefinition } from '@buildpad/types';
import {
  createFormElement,
  E164_PHONE_PATTERN,
  EMAIL_PATTERN,
  formatPatternOf,
  formatValidationRule,
  PHONE_PATTERN,
  phoneValidationRule,
} from '../src/form-elements';
import { checkFileLimits, fileLimitsToOptions, formatFileSize, matchesAccept } from '../src/file-limits';
import { buildFieldsFromDefinition } from '../src/build-fields-from-definition';
import {
  formVersionsCollectionSpec,
  formVersionsUniqueIndexSql,
  submissionCollectionSpec,
  submissionDraftsCollectionSpec,
} from '../src/form-collections';
import { FIELD_VALIDATION_FAILED, fieldValidationErrors, fieldValidationFailures } from '../src/field-validation-errors';

const re = (p: string) => new RegExp(p);

describe('email and phone formats (FB-02)', () => {
  it('places an email element with the email rule and message', () => {
    expect(createFormElement('email', 'contact', { label: 'Email', validationMessage: 'Bad email' })).toEqual({
      field: 'contact',
      kind: 'email',
      store: 'extras',
      extra: { type: 'string', interface: 'input', label: 'Email' },
      validation: { contact: { _regex: EMAIL_PATTERN } },
      validation_message: 'Bad email',
    });
  });

  it('accepts ordinary addresses and refuses broken ones', () => {
    for (const ok of ['a@b.co', 'first.last+tag@sub.example.com.sg', "o'neil@x.io"]) expect(re(EMAIL_PATTERN).test(ok)).toBe(true);
    for (const bad of ['a@b', 'a b@c.com', '@c.com', 'a@@c.com', 'a@.com', 'a@c.com ']) expect(re(EMAIL_PATTERN).test(bad)).toBe(false);
  });

  it('checks a phone against E.164 when chosen, the loose default otherwise', () => {
    expect(re(E164_PHONE_PATTERN).test('+6591234567')).toBe(true);
    expect(re(E164_PHONE_PATTERN).test('6591234567')).toBe(false);
    expect(re(E164_PHONE_PATTERN).test('+65 9123 4567')).toBe(false);
    expect(re(PHONE_PATTERN).test('+65 9123 4567')).toBe(true);
  });

  it('takes a configured pattern, and keeps it across a rename', () => {
    const custom = '^[689][0-9]{7}$';
    const phone = createFormElement('phone', 'mobile', { pattern: custom });
    expect(phone.validation).toEqual({ mobile: { _regex: custom } });
    expect(formatPatternOf(phone)).toBe(custom);
    expect(formatValidationRule('phone', 'cell', formatPatternOf(phone))).toEqual({ cell: { _regex: custom } });
    expect(phoneValidationRule('x', '  ')).toEqual({ x: { _regex: PHONE_PATTERN } });
    expect(formatValidationRule('email', 'e')).toEqual({ e: { _regex: EMAIL_PATTERN } });
    expect(formatValidationRule('decimal', 'd')).toBeNull();
  });
});

describe('file limits (FB-04)', () => {
  const pdf = { name: 'a.PDF', type: 'application/pdf', size: 1000 };
  const png = { name: 'b.png', type: 'image/png', size: 5000 };
  const exe = { name: 'c.exe', type: 'application/octet-stream', size: 10 };

  it('matches the HTML accept syntax', () => {
    expect(matchesAccept(pdf, '.pdf')).toBe(true);
    expect(matchesAccept(png, 'image/*')).toBe(true);
    expect(matchesAccept(png, 'application/pdf')).toBe(false);
    expect(matchesAccept(exe, '')).toBe(true);
  });

  it('refuses by type, then size, then count (counting the files already held)', () => {
    const out = checkFileLimits([pdf, exe, png, { ...pdf, name: 'd.pdf' }], { accept: '.pdf,image/*', maxSize: 4000, maxFiles: 2 }, 1);
    expect(out.accepted.map((f) => f.name)).toEqual(['a.PDF']);
    expect(out.rejected).toEqual([
      { name: 'c.exe', reason: 'type' },
      { name: 'b.png', reason: 'size' },
      { name: 'd.pdf', reason: 'count' },
    ]);
  });

  it('turns field limits into interface options, leaving absent ones out', () => {
    expect(fileLimitsToOptions({ accept: ' .pdf ', max_size: 2048, max_files: 3 })).toEqual({ accept: '.pdf', maxSize: 2048, maxFiles: 3 });
    expect(fileLimitsToOptions({ max_size: 0 })).toEqual({});
    expect(fileLimitsToOptions(null)).toEqual({});
    expect(formatFileSize(10 * 1024 * 1024)).toBe('10 MB');
    expect(formatFileSize(1536)).toBe('1.5 KB');
  });

  it('carries the limits onto the rendered field options', () => {
    const schema: Field[] = [
      { collection: 'c', field: 'docs', type: 'alias', meta: { interface: 'files', options: { folder: 'x' } } } as unknown as Field,
    ];
    const def: FormDefinition = {
      name: 'F',
      target_collection: 'c',
      sections: [{ id: 's', fields: [{ field: 'docs', file_limits: { accept: '.pdf', max_size: 1024, max_files: 2 } }] }],
    };
    const docs = buildFieldsFromDefinition(schema, def).find((f) => f.field === 'docs');
    expect(docs?.meta?.options).toEqual({ folder: 'x', accept: '.pdf', maxSize: 1024, maxFiles: 2 });
  });
});

describe('standard form collections (FB-08)', () => {
  it('describes the submission collection with the standard columns and one JSON column', () => {
    const spec = submissionCollectionSpec();
    expect(spec.collection).toBe('fb_submissions');
    expect(spec.strategy).toBe('full'); // id, status, user_created, date_created, …
    const fields = spec.fields!.map((f) => f.field);
    expect(fields).toEqual([
      'fb_form_key',
      'fb_form_version',
      'submitter',
      'submitting_org',
      'submitted_at',
      'priority',
      'parent_collection',
      'parent_id',
      'extras',
    ]);
    expect(spec.fields!.filter((f) => f.type === 'json').map((f) => f.field)).toEqual(['extras']);
  });

  it('describes the versions and drafts collections', () => {
    expect(formVersionsCollectionSpec().fields!.map((f) => f.field)).toEqual([
      'form',
      'form_key',
      'version',
      'effective_date',
      'definition',
      'note',
    ]);
    expect(submissionDraftsCollectionSpec().fields!.map((f) => f.field)).toEqual(['form_key', 'form_version', 'data']);
  });

  it('gives the unique index statement, refusing a name it cannot quote safely', () => {
    expect(formVersionsUniqueIndexSql()).toBe(
      'CREATE UNIQUE INDEX IF NOT EXISTS fb_form_versions_form_key_version_uq ON "fb_form_versions" (form_key, version);',
    );
    expect(() => formVersionsUniqueIndexSql('x"; drop')).toThrow();
  });
});

describe('server-side field validation errors (FB-09)', () => {
  const err = {
    status: 400,
    errors: [
      {
        message: 'Validation failed',
        extensions: {
          code: FIELD_VALIDATION_FAILED,
          fields: [
            { field: 'email', rule: 'validation', message: 'Enter a valid email' },
            { field: 'name', rule: 'required', message: '' },
            { field: 'email', rule: 'required', message: 'second' },
          ],
        },
      },
      { message: 'other', extensions: { code: 'FAILED_VALIDATION', field: 'x' } },
    ],
  };

  it('names every failing field', () => {
    expect(fieldValidationFailures(err)).toHaveLength(3);
    expect(fieldValidationErrors(err, 'Required')).toEqual({ email: 'Enter a valid email', name: 'Required' });
  });

  it('ignores anything else', () => {
    expect(fieldValidationErrors(new Error('x'))).toEqual({});
    expect(fieldValidationErrors(null)).toEqual({});
    expect(fieldValidationErrors({ errors: [{ extensions: { code: 'FORBIDDEN' } }] })).toEqual({});
  });
});

describe('file limits reach the files interface (FB-04)', () => {
  it('maps maxSize / maxFiles / libraryScope onto the files and file-image interfaces', async () => {
    const { getFieldInterface } = await import('../src/field-interface-mapper');
    const files = { collection: 'c', field: 'docs', type: 'alias', meta: { interface: 'files', options: { accept: '.pdf', maxSize: 1048576, maxFiles: 2, libraryScope: 'related' } } } as unknown as Field;
    expect(getFieldInterface(files).props).toMatchObject({ accept: '.pdf', maxSize: 1048576, maxFiles: 2, libraryScope: 'related' });
    const image = { collection: 'c', field: 'pic', type: 'uuid', meta: { interface: 'file-image', options: { maxSize: 500 } } } as unknown as Field;
    expect(getFieldInterface(image).props).toMatchObject({ maxSize: 500 });
  });

  it('turns library into libraryScope / enableSelect', () => {
    expect(fileLimitsToOptions({ library: 'related' })).toEqual({ libraryScope: 'related' });
    expect(fileLimitsToOptions({ library: 'none' })).toEqual({ enableSelect: false });
    expect(fileLimitsToOptions({ library: 'all' })).toEqual({});
  });
});
