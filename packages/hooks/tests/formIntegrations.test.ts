/**
 * Form integrations data layer: searchable fields (create / adopt / refuse /
 * retire), structured search, form actions, related forms and marking the
 * config collections. `ItemsService` and `apiRequest` are mocked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

const { apiRequestMock, stores, ApiRequestErrorMock } = vi.hoisted(() => {
  class ApiRequestErrorMock extends Error {
    status: number;
    errors?: unknown[];
    detail: string | null;
    constructor(status: number, body: string) {
      super(`API error: ${status}`);
      this.status = status;
      const parsed = (() => {
        try {
          return JSON.parse(body);
        } catch {
          return null;
        }
      })();
      this.errors = parsed?.errors;
      this.detail = parsed?.errors?.[0]?.message ?? null;
    }
  }
  return {
    apiRequestMock: vi.fn(),
    ApiRequestErrorMock,
    stores: {} as Record<string, Record<string, ReturnType<typeof vi.fn>>>,
  };
});

vi.mock('@buildpad/services', () => ({
  apiRequest: apiRequestMock,
  ApiRequestError: ApiRequestErrorMock,
  ItemsService: vi.fn().mockImplementation((collection: string) => {
    stores[collection] ??= {
      readByQuery: vi.fn().mockResolvedValue({ data: [] }),
      createOne: vi.fn(async (item: Record<string, unknown>) => ({ id: 1, ...item })),
      updateOne: vi.fn(),
    };
    return stores[collection];
  }),
}));

import {
  createSearchableField,
  retireSearchableField,
  SearchableFieldRefusedError,
} from '../src/useSearchableFields';
import { searchItems } from '../src/useSubmissionSearch';
import { callFormAction, FormActionError, fetchFormActionServiceOptions, toFormActionServiceOption } from '../src/useFormAction';
import { useRelatedForms } from '../src/useRelatedForms';
import { markConfigCollections } from '../src/configCollections';

beforeEach(() => {
  apiRequestMock.mockReset();
  for (const k of Object.keys(stores)) delete stores[k];
});

const INPUT = { key: 'nric', label: 'NRIC', type: 'string' as const, collection: 'fb_submissions' };

describe('createSearchableField', () => {
  it('creates an indexed, type-locked column and then the config row', async () => {
    apiRequestMock.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (!opts?.method) throw new ApiRequestErrorMock(404, '');
      return { data: { field: 'nric' } };
    });
    const created = await createSearchableField(INPUT);
    const post = apiRequestMock.mock.calls.find((c) => c[1]?.method === 'POST');
    expect(post?.[0]).toBe('/api/fields/fb_submissions');
    const body = JSON.parse(post?.[1].body);
    expect(body).toMatchObject({ field: 'nric', type: 'string', add_index: true, meta: { type_locked: true } });
    expect(stores.fb_searchable_fields.createOne).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'nric', type: 'string', status: 'active', collection: 'fb_submissions' }),
    );
    expect(created.key).toBe('nric');
  });

  it('refuses a column that exists with another type, writing nothing', async () => {
    apiRequestMock.mockResolvedValue({ data: { field: 'nric', type: 'integer', meta: {} } });
    await expect(createSearchableField(INPUT)).rejects.toMatchObject({
      problem: 'type_conflict',
      actualType: 'integer',
    });
    expect(apiRequestMock.mock.calls.some((c) => c[1]?.method)).toBe(false);
  });

  it('adopts a column of the same type by locking its type and indexing it', async () => {
    apiRequestMock.mockImplementation(async (_p: string, opts?: { method?: string }) =>
      opts?.method ? {} : { data: { field: 'nric', type: 'string', meta: { note: 'x' }, schema: { has_index: false } } },
    );
    await createSearchableField(INPUT);
    const patch = apiRequestMock.mock.calls.find((c) => c[1]?.method === 'PATCH');
    expect(JSON.parse(patch?.[1].body)).toEqual({ meta: { note: 'x', type_locked: true }, add_index: true });
  });

  it('adopts an already indexed column without asking for a second index', async () => {
    apiRequestMock.mockImplementation(async (_p: string, opts?: { method?: string }) =>
      opts?.method ? {} : { data: { field: 'nric', type: 'string', meta: {}, schema: { has_index: true } } },
    );
    await createSearchableField(INPUT);
    const patch = apiRequestMock.mock.calls.find((c) => c[1]?.method === 'PATCH');
    expect(JSON.parse(patch?.[1].body)).toEqual({ meta: { type_locked: true } });
  });

  it('allows a key used by another collection or only by a retired row (reactivating it)', async () => {
    apiRequestMock.mockImplementation(async (_p: string, opts?: { method?: string }) => {
      if (!opts?.method) throw new ApiRequestErrorMock(404, '');
      return {};
    });
    stores.fb_searchable_fields = {
      readByQuery: vi.fn().mockResolvedValue({
        data: [
          { id: 3, key: 'nric', type: 'string', status: 'active', collection: 'other_cases' },
          { id: 4, key: 'nric', type: 'string', status: 'retired', collection: 'fb_submissions' },
        ],
      }),
      createOne: vi.fn(),
      updateOne: vi.fn(async (id: number, d: Record<string, unknown>) => ({ id, key: 'nric', collection: 'fb_submissions', ...d })),
    };
    const created = await createSearchableField(INPUT);
    expect(stores.fb_searchable_fields.updateOne).toHaveBeenCalledWith(4, expect.objectContaining({ status: 'active' }));
    expect(stores.fb_searchable_fields.createOne).not.toHaveBeenCalled();
    expect(created.status).toBe('active');
  });

  it('refuses a key active in the same collection', async () => {
    stores.fb_searchable_fields = {
      readByQuery: vi.fn().mockResolvedValue({ data: [{ key: 'nric', type: 'string', status: 'active', collection: 'fb_submissions' }] }),
      createOne: vi.fn(),
      updateOne: vi.fn(),
    };
    await expect(createSearchableField(INPUT)).rejects.toBeInstanceOf(SearchableFieldRefusedError);
    expect(apiRequestMock).not.toHaveBeenCalled();
  });

  it('retires by key, keeping the column', async () => {
    stores.fb_searchable_fields = {
      readByQuery: vi.fn().mockResolvedValue({ data: [{ id: 7 }] }),
      createOne: vi.fn(),
      updateOne: vi.fn(),
    };
    await retireSearchableField({ key: 'nric' });
    expect(stores.fb_searchable_fields.updateOne).toHaveBeenCalledWith(7, { status: 'retired' });
    expect(apiRequestMock).not.toHaveBeenCalled();
  });
});

describe('searchItems', () => {
  it('posts the body and fills missing meta', async () => {
    apiRequestMock.mockResolvedValue({ data: [{ source: 'a', id: 1 }], meta: { total: 1 } });
    const res = await searchItems({ sources: ['a'] });
    expect(apiRequestMock).toHaveBeenCalledWith('/api/search/items', expect.objectContaining({ method: 'POST' }));
    expect(res.meta).toEqual({ total: 1, skipped: [] });
  });
});

describe('callFormAction', () => {
  it('returns the values', async () => {
    apiRequestMock.mockResolvedValue({ values: { company_name: 'Acme' } });
    await expect(callFormAction('uen-lookup', { collection: 'c', values: { uen: '1' } })).resolves.toEqual({
      company_name: 'Acme',
    });
    expect(apiRequestMock.mock.calls[0][0]).toBe('/api/form-actions/uen-lookup');
  });

  it('maps an Engine error to FormActionError with its code', async () => {
    apiRequestMock.mockRejectedValue(
      new ApiRequestErrorMock(
        502,
        JSON.stringify({ errors: [{ message: 'Lookup failed', extensions: { code: 'FORM_ACTION_FAILED' } }] }),
      ),
    );
    const err = await callFormAction('x', { collection: 'c', values: {} }).catch((e) => e);
    expect(err).toBeInstanceOf(FormActionError);
    expect(err).toMatchObject({ status: 502, code: 'FORM_ACTION_FAILED', message: 'Lookup failed' });
  });

  it("keeps the service's $error.field", async () => {
    apiRequestMock.mockRejectedValue(
      new ApiRequestErrorMock(
        422,
        JSON.stringify({ errors: [{ message: 'Unknown UEN', extensions: { code: 'FORM_ACTION_REJECTED', field: 'uen' } }] }),
      ),
    );
    const err = await callFormAction('x', { collection: 'c', values: {}, form: 'grant' }).catch((e) => e);
    expect(err).toMatchObject({ status: 422, field: 'uen', message: 'Unknown UEN' });
    expect(JSON.parse(apiRequestMock.mock.calls[0][1].body).form).toBe('grant');
  });
});

describe('useRelatedForms', () => {
  it('reads one child collection through the items API', async () => {
    stores.appeals = {
      readByQuery: vi.fn().mockResolvedValue({ data: [{ id: 'c1' }] }),
      createOne: vi.fn(),
      updateOne: vi.fn(),
    };
    const { result } = renderHook(() => useRelatedForms({ parentId: 'p1', childCollections: ['appeals'] }));
    await waitFor(() => expect(result.current.rows).toHaveLength(1));
    expect(stores.appeals.readByQuery).toHaveBeenCalledWith(
      expect.objectContaining({ filter: { parent: { _eq: 'p1' } } }),
    );
    expect(result.current.rows[0]).toMatchObject({ source: 'appeals', id: 'c1' });
  });

  it('searches several child collections at once', async () => {
    apiRequestMock.mockResolvedValue({ data: [{ source: 'b', id: 2 }], meta: { total: 1, skipped: [{ source: 'c', reason: 'no_read_access' }] } });
    const { result } = renderHook(() => useRelatedForms({ parentId: 'p1', childCollections: ['b', 'c'] }));
    await waitFor(() => expect(result.current.skipped).toEqual([{ source: 'c', reason: 'no_read_access' }]));
    const body = JSON.parse(apiRequestMock.mock.calls[0][1].body);
    expect(body).toMatchObject({ sources: ['b', 'c'], filter: { parent: { _eq: 'p1' } } });
  });
});

describe('markConfigCollections', () => {
  it('patches each config collection and reports failures', async () => {
    apiRequestMock.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('403'));
    const res = await markConfigCollections();
    expect(apiRequestMock.mock.calls[0][0]).toBe('/api/collections/fb_form_versions');
    expect(JSON.parse(apiRequestMock.mock.calls[0][1].body)).toEqual({
      meta: { config_collection: true, config_key: ['form_key', 'version'] },
    });
    expect(res).toEqual([
      { collection: 'fb_form_versions', ok: true },
      { collection: 'fb_searchable_fields', ok: false, error: '403' },
    ]);
  });
});

describe('form action service options', () => {
  beforeEach(() => apiRequestMock.mockReset());

  it('uses the readable name and description, falling back to the key', () => {
    expect(toFormActionServiceOption({ name: 'uen_lookup', meta: { label: 'Company registry check', description: 'Looks up a UEN' } })).toEqual({
      name: 'uen_lookup',
      label: 'Company registry check',
      description: 'Looks up a UEN',
    });
    expect(toFormActionServiceOption({ name: 'plain' })).toEqual({ name: 'plain', label: 'plain', description: null });
  });

  it('lists only active form-action services, sorted by label', async () => {
    apiRequestMock.mockResolvedValue({
      data: [
        { name: 'b_svc', status: 'active', form_action: true, description: 'Zeta' , title: 'Zeta lookup' },
        { name: 'a_svc', status: 'active', meta: { form_action: true, title: 'Alpha lookup' } },
        { name: 'off', status: 'inactive', form_action: true },
        { name: 'other', status: 'active' },
      ],
    });
    const list = await fetchFormActionServiceOptions();
    expect(list.map((o) => [o.name, o.label])).toEqual([
      ['a_svc', 'Alpha lookup'],
      ['b_svc', 'Zeta lookup'],
    ]);
  });
});
