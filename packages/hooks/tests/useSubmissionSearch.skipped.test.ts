import { describe, expect, it } from 'vitest';
import { normalizeSkipped } from '../src/useSubmissionSearch';

describe('normalizeSkipped', () => {
  it("maps the Engine's string list and reasons map to {source, reason}", () => {
    expect(
      normalizeSkipped({ skipped: ['visits', 'cases'], skipped_reasons: { visits: 'no_read_access' } }),
    ).toEqual([
      { source: 'visits', reason: 'no_read_access' },
      { source: 'cases', reason: '' },
    ]);
  });
  it('keeps objects as they are and treats a missing list as empty', () => {
    expect(normalizeSkipped({ skipped: [{ source: 'a', reason: 'r' }] })).toEqual([{ source: 'a', reason: 'r' }]);
    expect(normalizeSkipped(undefined)).toEqual([]);
  });
});
