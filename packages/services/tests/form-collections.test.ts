/**
 * ensureFormCollections (FB-08): creates the standard forms collections that
 * are missing, leaves existing ones alone, and hands back the unique-index
 * statement the schema API cannot run.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/api-request', () => ({ apiRequest: vi.fn() }));

import { ensureFormCollections } from '../src/form-collections';

function fakeService(existing: string[]) {
  return {
    readByQuery: vi.fn(async () => existing.map((collection) => ({ collection }))),
    createCollection: vi.fn(async (spec: { collection: string }) => ({ collection: spec.collection })),
  };
}

describe('ensureFormCollections', () => {
  it('creates only the missing collections', async () => {
    const service = fakeService(['fb_form_versions']);
    const out = await ensureFormCollections({ service: service as never });
    expect(out.created).toEqual(['fb_submissions', 'fb_submission_drafts']);
    expect(out.existing).toEqual(['fb_form_versions']);
    expect(out.uniqueIndexSql).toMatch(/CREATE UNIQUE INDEX IF NOT EXISTS .* \(form_key, version\)/);
    const submissions = service.createCollection.mock.calls[0][0] as { strategy: string; fields: Array<{ field: string }> };
    expect(submissions.strategy).toBe('full');
    expect(submissions.fields.map((f) => f.field)).toContain('extras');
  });

  it('names the submission collection with the builder prefix and can skip the others', async () => {
    const service = fakeService([]);
    const out = await ensureFormCollections({ service: service as never, submissions: 'visit_requests', versions: false, drafts: false });
    expect(out.created).toEqual(['fb_visit_requests']);
    expect(out.uniqueIndexSql).toBeNull();
  });
});
