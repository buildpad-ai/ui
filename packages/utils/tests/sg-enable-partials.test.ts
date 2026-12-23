/**
 * Helpers added for SG Enable partials: the local date-time fallbacks, the
 * file-limit options a form field stores, and the per-policy field
 * restrictions of the state permission table.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FormDefinition } from '@buildpad/types';
import {
  formatLocalDateTime,
  isSystemPolicy,
  localTimeZone,
  removeHiddenFields,
  restrictEditableFields,
  stateScopeFilter,
  withFieldFileLimits,
} from '../src';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('localTimeZone', () => {
  it('answers the runtime zone, or undefined when Intl cannot tell', () => {
    expect(typeof localTimeZone()).toBe('string');
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
      throw new Error('no Intl');
    });
    expect(localTimeZone()).toBeUndefined();
  });
});

describe('formatLocalDateTime', () => {
  it('takes a Date or a number', () => {
    const at = Date.UTC(2026, 11, 16, 7, 20);
    expect(formatLocalDateTime(new Date(at), 'en-US', 'UTC')).toContain('Dec 16, 2026');
    expect(formatLocalDateTime(at, 'en-US', 'UTC')).toContain('7:20');
    expect(formatLocalDateTime('', 'en-US')).toBe('');
  });

  it('formats without a zone when none is known', () => {
    expect(formatLocalDateTime('2026-12-16T07:20:00Z', 'en-US', undefined)).toContain('2026');
  });

  it('falls back to the default locale for a locale Intl refuses', () => {
    expect(formatLocalDateTime('2026-12-16T07:20:00Z', 'not a locale!!', 'UTC')).toContain('2026');
  });
});

describe('withFieldFileLimits', () => {
  it('writes the Engine and browser spellings of the limits, keeping other options', () => {
    expect(
      withFieldFileLimits({ folder: 'f', accept: 'old', allowed_types: ['x'] }, { accept: ' .pdf ', max_size: 1024.4, max_files: 2.9 }),
    ).toEqual({
      folder: 'f',
      file_limits: { accept: '.pdf', max_size: 1024, max_files: 2 },
      accept: '.pdf',
      maxSize: 1024,
      maxFiles: 2,
    });
  });

  it('removes every limit when none is set', () => {
    expect(withFieldFileLimits({ file_limits: { accept: '.pdf' }, maxSize: 5, file_access: 'private' }, null)).toEqual({
      file_access: 'private',
    });
    expect(withFieldFileLimits(null, { accept: '  ', max_size: 0, max_files: -1 })).toEqual({});
  });
});

describe('state permission field restrictions', () => {
  const def = {
    sections: [
      {
        fields: [
          { field: 'name', store: 'column' },
          { field: 'note', store: 'extras' },
          { field: 'memo', store: 'extras' },
        ],
      },
    ],
  } as unknown as FormDefinition;

  it('keeps extras for an editable field stored there, and drops it otherwise', () => {
    const fields = ['extras', 'name', 'other'];
    expect(restrictEditableFields({ ...def, state_editable_fields: { p: ['note'] } }, 'p', fields)).toEqual(['extras']);
    expect(restrictEditableFields({ ...def, state_editable_fields: { p: ['name'] } }, 'p', fields)).toEqual(['name']);
    expect(restrictEditableFields({ ...def, state_editable_fields: { p: ['name'] } }, 'q', fields)).toEqual(fields);
    expect(restrictEditableFields({ state_editable_fields: { p: ['name'] } } as never, 'p', fields)).toEqual(['name']);
  });

  it('drops extras only when every field stored there is hidden', () => {
    const fields = ['extras', 'name'];
    expect(removeHiddenFields({ ...def, state_hidden_fields: { p: ['note'] } }, 'p', fields)).toEqual(fields);
    expect(removeHiddenFields({ ...def, state_hidden_fields: { p: ['note', 'memo'] } }, 'p', fields)).toEqual(['name']);
    expect(removeHiddenFields({ ...def, state_hidden_fields: { p: [] } }, 'p', fields)).toEqual(fields);
    expect(removeHiddenFields({ state_hidden_fields: { p: ['name'] } } as never, 'p', fields)).toEqual(['extras']);
  });

  it('builds the scope filters', () => {
    expect(stateScopeFilter('own', null)).toEqual({ user_created: { _eq: '$CURRENT_USER' } });
    expect(stateScopeFilter('team', { team_field: ' agency ' })).toEqual({ agency: { _eq: '$CURRENT_USER.agency' } });
    expect(stateScopeFilter('team', { team_field: 'agency', user_team_field: 'org' })).toEqual({
      agency: { _eq: '$CURRENT_USER.org' },
    });
    expect(stateScopeFilter('team', { team_field: ' ' })).toBeNull();
    expect(stateScopeFilter('team', null)).toBeNull();
    expect(stateScopeFilter('all', null)).toBeNull();
  });

  it('tells seeded and admin policies apart from app ones', () => {
    expect(isSystemPolicy({ id: '00000000-0000-0000-0000-000000000001' })).toBe(true);
    expect(isSystemPolicy({ id: 'app', admin_access: true })).toBe(true);
    expect(isSystemPolicy({ id: 'app', admin_access: null })).toBe(false);
  });
});
