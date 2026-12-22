/**
 * useFormVersions / useFormDefinitions (versioning additions) unit tests.
 *
 * `ItemsService` and `apiRequest` are mocked: the tests check what is read and
 * written — a refused publish writes nothing, a publish freezes the draft as
 * the next number with its column types, applies the state permission plan
 * and records the generated rows on the draft — and that a definition without
 * the new properties reads back exactly as before.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

const { apiRequestMock, stores } = vi.hoisted(() => ({
  apiRequestMock: vi.fn(),
  stores: {} as Record<string, {
    readByQuery: ReturnType<typeof vi.fn>;
    readOne: ReturnType<typeof vi.fn>;
    createOne: ReturnType<typeof vi.fn>;
    updateOne: ReturnType<typeof vi.fn>;
    deleteOne: ReturnType<typeof vi.fn>;
  }>,
}));

vi.mock('@buildpad/services', () => ({
  apiRequest: apiRequestMock,
  ItemsService: vi.fn().mockImplementation((collection: string) => {
    stores[collection] ??= {
      readByQuery: vi.fn(),
      readOne: vi.fn(),
      createOne: vi.fn(),
      updateOne: vi.fn(),
      deleteOne: vi.fn(),
    };
    return stores[collection];
  }),
}));

import { FormPublishRefusedError, formPermissionSetKey, useFormVersions } from '../src/useFormVersions';
import { useFormDefinitions } from '../src/useFormDefinitions';
import type { FormDefinition } from '@buildpad/types';

const DRAFT: FormDefinition = {
  id: 'f1',
  name: 'Application',
  target_collection: 'applications',
  key: 'application',
  sections: [{ id: 's', fields: [{ field: 'full_name' }] }],
};
const SCHEMA = [{ field: 'full_name', type: 'string' }];

/** What a backend without the permission-set endpoint answers. */
const notFound = () => Object.assign(new Error('API error: 404 - Not Found'), { status: 404 });
const isSetsCall = (path: string) => path.startsWith('/api/permissions/sets/');

beforeEach(() => {
  apiRequestMock.mockReset();
  for (const k of Object.keys(stores)) delete stores[k];
});

describe('useFormVersions.publish', () => {
  it('refuses a draft whose column is missing, writing nothing', async () => {
    const { result } = renderHook(() => useFormVersions());
    stores.fb_form_versions.readByQuery.mockResolvedValue({ data: [] });
    await act(async () => {
      await expect(result.current.publish({ draft: DRAFT, schema: [] })).rejects.toBeInstanceOf(
        FormPublishRefusedError,
      );
    });
    expect(stores.fb_form_versions.createOne).not.toHaveBeenCalled();
    expect(apiRequestMock).not.toHaveBeenCalled();
  });

  it('refuses a column retyped since the last version', async () => {
    const { result } = renderHook(() => useFormVersions());
    stores.fb_form_versions.readByQuery.mockResolvedValue({
      data: [{ id: 'v1', form: 'f1', form_key: 'application', version: 1, effective_date: '2026-01-01', definition: { ...DRAFT, field_types: { full_name: 'integer' } } }],
    });
    await act(async () => {
      await expect(result.current.publish({ draft: DRAFT, schema: SCHEMA })).rejects.toThrow(/integer/);
    });
  });

  it('freezes the draft as the next version with its column types', async () => {
    const { result } = renderHook(() => useFormVersions());
    stores.fb_form_versions.readByQuery.mockResolvedValue({
      data: [{ id: 'v1', form: 'f1', form_key: 'application', version: 1, effective_date: '2026-01-01', definition: DRAFT }],
    });
    stores.fb_form_versions.createOne.mockImplementation(async (row: Record<string, unknown>) => ({ id: 'v2', ...row }));
    let out: Awaited<ReturnType<typeof result.current.publish>> | undefined;
    await act(async () => {
      out = await result.current.publish({ draft: DRAFT, schema: SCHEMA, effectiveDate: '2026-06-01T00:00:00.000Z' });
    });
    const row = stores.fb_form_versions.createOne.mock.calls[0][0];
    expect(row).toMatchObject({ form: 'f1', form_key: 'application', version: 2, effective_date: '2026-06-01T00:00:00.000Z' });
    expect(row.definition.field_types).toEqual({ full_name: 'string' });
    expect(row.definition.id).toBeUndefined();
    expect(out?.version.version).toBe(2);
    expect(out?.permissions).toBeNull();
    // No workflow → no permission calls and the draft is not rewritten.
    expect(apiRequestMock).not.toHaveBeenCalled();
    expect(stores.fb_definitions.updateOne).not.toHaveBeenCalled();
  });

  it('applies the state table and records the generated rows on the draft', async () => {
    const { result } = renderHook(() => useFormVersions());
    stores.fb_form_versions.readByQuery.mockResolvedValue({ data: [] });
    stores.fb_form_versions.createOne.mockImplementation(async (row: Record<string, unknown>) => ({ id: 'v1', ...row }));
    apiRequestMock.mockImplementation(async (path: string, init?: { method?: string }) => {
      if (isSetsCall(path)) throw notFound();
      if (path.startsWith('/api/permissions?')) {
        return { data: [{ id: 'old', policy: 'officer', action: 'update', collection: 'applications' }] };
      }
      if (init?.method === 'POST') return { data: { id: 'new-1' } };
      return {};
    });
    const draft: FormDefinition = {
      ...DRAFT,
      workflow: { workflow: 'wf', status_field: 'status' },
      state_permissions: [{ policy: 'applicant', state: 'Draft', access: 'view' }],
      managed_permissions: [{ id: 'old', policy: 'officer', action: 'update' }],
    };
    let out: Awaited<ReturnType<typeof result.current.publish>> | undefined;
    await act(async () => {
      out = await result.current.publish({ draft, schema: SCHEMA });
    });
    const calls = apiRequestMock.mock.calls.map(([p, i]) => `${i?.method ?? 'GET'} ${String(p).split('?')[0]}`);
    expect(calls).toEqual([
      'GET /api/permissions/sets/form:application',
      'GET /api/permissions',
      'GET /api/policies',
      'POST /api/permissions',
      'DELETE /api/permissions/old',
    ]);
    const posted = JSON.parse(apiRequestMock.mock.calls[3][1].body);
    expect(posted).toMatchObject({ policy: 'applicant', action: 'read', collection: 'applications', permissions: { status: { _in: ['Draft'] } } });
    expect(out?.draft.managed_permissions).toEqual([{ id: 'new-1', policy: 'applicant', action: 'read' }]);
    // The non-atomic path is said out loud.
    expect(out?.atomic).toBe(false);
    expect(out?.warnings).toEqual([{ code: 'non_atomic_permissions' }]);
    expect(stores.fb_definitions.updateOne).toHaveBeenCalledWith('f1', {
      definition: expect.objectContaining({ managed_permissions: [{ id: 'new-1', policy: 'applicant', action: 'read' }] }),
    });
  });
});

describe('useFormVersions.publish (partial failure and concurrency)', () => {
  const WF_DRAFT: FormDefinition = {
    ...DRAFT,
    workflow: { workflow: 'wf', status_field: 'status' },
    state_permissions: [
      { policy: 'applicant', state: 'Draft', access: 'view' },
      { policy: 'officer', state: 'Draft', access: 'view' },
    ],
  };

  it('records each created rule on the draft before the next write, so a later failure leaves none unrecorded', async () => {
    const { result } = renderHook(() => useFormVersions());
    stores.fb_form_versions.readByQuery.mockResolvedValue({ data: [] });
    let posts = 0;
    apiRequestMock.mockImplementation(async (path: string, init?: { method?: string }) => {
      if (isSetsCall(path)) throw notFound();
      if (path.startsWith('/api/permissions?')) return { data: [] };
      if (init?.method === 'POST') {
        posts++;
        if (posts === 2) throw new Error('boom');
        return { data: { id: 'new-1' } };
      }
      return {};
    });
    await act(async () => {
      await expect(result.current.publish({ draft: WF_DRAFT, schema: SCHEMA })).rejects.toThrow('boom');
    });
    expect(stores.fb_definitions.updateOne).toHaveBeenCalledWith('f1', {
      definition: expect.objectContaining({ managed_permissions: [expect.objectContaining({ id: 'new-1' })] }),
    });
    expect(stores.fb_form_versions.createOne).not.toHaveBeenCalled();
  });

  it('treats a created rule without an id as an error', async () => {
    const { result } = renderHook(() => useFormVersions());
    stores.fb_form_versions.readByQuery.mockResolvedValue({ data: [] });
    apiRequestMock.mockImplementation(async (path: string) => {
      if (isSetsCall(path)) throw notFound();
      return path.startsWith('/api/permissions?') ? { data: [] } : {};
    });
    await act(async () => {
      await expect(result.current.publish({ draft: WF_DRAFT, schema: SCHEMA })).rejects.toThrow(/returned no id/);
    });
    expect(stores.fb_form_versions.createOne).not.toHaveBeenCalled();
  });

  it('retries with a fresh number when the unique index refuses the version', async () => {
    const { result } = renderHook(() => useFormVersions());
    const v1 = { id: 'v1', form: 'f1', form_key: 'application', version: 1, effective_date: '2026-01-01', definition: DRAFT };
    stores.fb_form_versions.readByQuery
      .mockResolvedValueOnce({ data: [] }) // initial read
      .mockResolvedValueOnce({ data: [v1] }) // re-read after the conflict
      .mockResolvedValue({ data: [{ id: 'v2', version: 2 }] }); // duplicate check
    stores.fb_form_versions.createOne
      .mockRejectedValueOnce(Object.assign(new Error('Value has to be unique'), { status: 400 }))
      .mockImplementation(async (row: Record<string, unknown>) => ({ id: 'v2', ...row }));
    let out: Awaited<ReturnType<typeof result.current.publish>> | undefined;
    await act(async () => {
      out = await result.current.publish({ draft: DRAFT, schema: SCHEMA });
    });
    expect(stores.fb_form_versions.createOne.mock.calls.map((c) => c[0].version)).toEqual([1, 2]);
    expect(out?.version.version).toBe(2);
  });

  it('removes its own row and retries when another publish took the same number first (no index)', async () => {
    const { result } = renderHook(() => useFormVersions());
    const theirs = { id: 'theirs', form: 'f1', form_key: 'application', version: 1, effective_date: '2026-01-01', definition: DRAFT };
    stores.fb_form_versions.readByQuery
      .mockResolvedValueOnce({ data: [] })
      .mockResolvedValueOnce({ data: [theirs, { id: 'mine-1', version: 1 }] }) // duplicate check: theirs first
      .mockResolvedValueOnce({ data: [theirs] }) // re-read
      .mockResolvedValue({ data: [{ id: 'mine-2', version: 2 }] });
    stores.fb_form_versions.createOne
      .mockImplementationOnce(async (row: Record<string, unknown>) => ({ id: 'mine-1', ...row }))
      .mockImplementation(async (row: Record<string, unknown>) => ({ id: 'mine-2', ...row }));
    let out: Awaited<ReturnType<typeof result.current.publish>> | undefined;
    await act(async () => {
      out = await result.current.publish({ draft: DRAFT, schema: SCHEMA });
    });
    expect(stores.fb_form_versions.deleteOne).toHaveBeenCalledWith('mine-1');
    expect(out?.version).toMatchObject({ id: 'mine-2', version: 2 });
  });
});

describe('useFormVersions.publish (atomic permission set)', () => {
  const WF_DRAFT: FormDefinition = {
    ...DRAFT,
    workflow: { workflow: 'wf', status_field: 'status' },
    state_permissions: [
      { policy: 'applicant', state: 'Draft', access: 'edit' },
      { policy: 'officer', state: 'Submitted', access: 'view' },
    ],
    // One rule from an earlier, non-atomic publish (not tagged).
    managed_permissions: [{ id: 'legacy-1', policy: 'officer', action: 'read' }],
  };

  function engine(opts: { applyFails?: boolean } = {}) {
    apiRequestMock.mockImplementation(async (path: string, init?: { method?: string; body?: string }) => {
      if (path === '/api/permissions/sets/form:application') {
        return { data: [{ id: 'tagged-1', policy: 'applicant', action: 'read', collection: 'applications' }] };
      }
      if (path.startsWith('/api/permissions?')) {
        return {
          data: [
            { id: 'tagged-1', policy: 'applicant', action: 'read', collection: 'applications' },
            { id: 'legacy-1', policy: 'officer', action: 'read', collection: 'applications' },
          ],
        };
      }
      if (path === '/api/permissions/sets/form:application/apply') {
        if (opts.applyFails) throw Object.assign(new Error('API error: 400 - bad'), { status: 400 });
        const body = JSON.parse(init!.body!);
        return {
          data: {
            set_key: 'form:application',
            removed: 1,
            created: body.rules.map((_: unknown, i: number) => `r${i + 1}`),
            item: { id: 'v1', ...body.item.data },
          },
        };
      }
      return {};
    });
  }

  it('replaces the rules and creates the version in one call', async () => {
    const { result } = renderHook(() => useFormVersions());
    stores.fb_form_versions.readByQuery.mockResolvedValue({ data: [] });
    engine();
    let out: Awaited<ReturnType<typeof result.current.publish>> | undefined;
    await act(async () => {
      out = await result.current.publish({ draft: WF_DRAFT, schema: SCHEMA });
    });
    const applyCall = apiRequestMock.mock.calls.find(([p]) => String(p).endsWith('/apply'))!;
    expect(applyCall[1].method).toBe('POST');
    const body = JSON.parse(applyCall[1].body);
    expect(body.dry_run).toBe(false);
    expect(body.item).toMatchObject({ collection: 'fb_form_versions', data: { form: 'f1', form_key: 'application', version: 1 } });
    expect(body.rules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ policy: 'applicant', action: 'read', permissions: { status: { _in: ['Draft'] } } }),
        expect.objectContaining({ policy: 'applicant', action: 'update', permissions: { status: { _in: ['Draft'] } } }),
        expect.objectContaining({ policy: 'officer', action: 'read', permissions: { status: { _in: ['Submitted'] } } }),
      ]),
    );
    expect(body.rules).toHaveLength(3);
    // No stamp columns in SCHEMA: the read rules list none.
    expect(body.rules.find((r: { action: string }) => r.action === 'read').fields).not.toContain('fb_form_key');
    // No per-rule writes, and the version row came from the set call.
    expect(apiRequestMock.mock.calls.filter(([p, i]) => p === '/api/permissions' && i?.method === 'POST')).toHaveLength(0);
    expect(stores.fb_form_versions.createOne).not.toHaveBeenCalled();
    // The untagged rule of the earlier publish is removed afterwards.
    expect(apiRequestMock).toHaveBeenCalledWith('/api/permissions/legacy-1', { method: 'DELETE' });
    expect(out?.atomic).toBe(true);
    expect(out?.warnings).toEqual([]);
    expect(out?.version).toMatchObject({ id: 'v1', version: 1 });
    expect(out?.draft.managed_permissions?.map((m) => m.id)).toEqual(['r1', 'r2', 'r3']);
  });

  it('publishes own-records and my-team cells as the Engine rule shape', async () => {
    const { result } = renderHook(() => useFormVersions());
    stores.fb_form_versions.readByQuery.mockResolvedValue({ data: [] });
    engine();
    const scoped: FormDefinition = {
      ...WF_DRAFT,
      workflow: { workflow: 'wf', status_field: 'status', team_field: 'team' },
      state_permissions: [
        { policy: 'applicant', state: 'Draft', access: 'edit', scope: 'own' },
        { policy: 'officer', state: 'Submitted', access: 'view', scope: 'team' },
      ],
    };
    await act(async () => {
      await result.current.publish({ draft: scoped, schema: SCHEMA });
    });
    const body = JSON.parse(apiRequestMock.mock.calls.find(([p]) => String(p).endsWith('/apply'))![1].body);
    expect(body.rules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          policy: 'applicant',
          action: 'update',
          permissions: { _and: [{ status: { _in: ['Draft'] } }, { user_created: { _eq: '$CURRENT_USER' } }] },
        }),
        expect.objectContaining({
          policy: 'officer',
          action: 'read',
          permissions: { _and: [{ status: { _in: ['Submitted'] } }, { team: { _eq: '$CURRENT_USER.team' } }] },
        }),
      ]),
    );
  });

  it('writes nothing else when the set call fails (the server rolled it back)', async () => {
    const { result } = renderHook(() => useFormVersions());
    stores.fb_form_versions.readByQuery.mockResolvedValue({ data: [] });
    engine({ applyFails: true });
    await act(async () => {
      await expect(result.current.publish({ draft: WF_DRAFT, schema: SCHEMA })).rejects.toThrow(/400/);
    });
    expect(apiRequestMock.mock.calls.filter(([, i]) => i?.method === 'DELETE')).toHaveLength(0);
    expect(stores.fb_form_versions.createOne).not.toHaveBeenCalled();
    expect(stores.fb_definitions.updateOne).not.toHaveBeenCalled();
  });
});

describe('useFormVersions.publish (stamp readable, FB-11)', () => {
  it('generated read rules cover fb_form_key / fb_form_version when the collection has them', async () => {
    const { result } = renderHook(() => useFormVersions());
    stores.fb_form_versions.readByQuery.mockResolvedValue({ data: [] });
    stores.fb_definitions ??= { readByQuery: vi.fn(), readOne: vi.fn(), createOne: vi.fn(), updateOne: vi.fn(), deleteOne: vi.fn() };
    apiRequestMock.mockImplementation(async (path: string, init?: { method?: string; body?: string }) => {
      if (String(path).endsWith('/apply')) {
        const body = JSON.parse(init!.body!);
        return { data: { set_key: 'form:application', removed: 0, created: body.rules.map((_: unknown, i: number) => `r${i}`), item: { id: 'v1', ...body.item.data } } };
      }
      if (isSetsCall(String(path))) return { data: [] };
      if (String(path).startsWith('/api/permissions')) return { data: [] };
      return {};
    });
    const draft: FormDefinition = {
      ...DRAFT,
      workflow: { workflow: 'wf', status_field: 'status' },
      state_permissions: [{ policy: 'applicant', state: 'Draft', access: 'edit' }],
    } as FormDefinition;
    const schema = [...SCHEMA, { field: 'status', type: 'string' }, { field: 'fb_form_key', type: 'string' }, { field: 'fb_form_version', type: 'integer' }];
    await act(async () => {
      await result.current.publish({ draft, schema });
    });
    const rules = JSON.parse(apiRequestMock.mock.calls.find(([p]) => String(p).endsWith('/apply'))![1].body).rules;
    const read = rules.find((r: { action: string }) => r.action === 'read');
    const update = rules.find((r: { action: string }) => r.action === 'update');
    expect(read.fields).toEqual(expect.arrayContaining(['fb_form_key', 'fb_form_version']));
    expect(update.fields).not.toContain('fb_form_key');
  });
});

describe('useFormVersions.current', () => {
  it('returns the effective version, or null', async () => {
    const { result } = renderHook(() => useFormVersions());
    stores.fb_form_versions.readByQuery.mockResolvedValue({
      data: [
        { id: 'v2', form: 'f1', version: 2, effective_date: '2999-01-01', definition: DRAFT },
        { id: 'v1', form: 'f1', version: 1, effective_date: '2020-01-01', definition: DRAFT },
      ],
    });
    let v: unknown;
    await act(async () => {
      v = await result.current.current('f1');
    });
    expect((v as { version: number }).version).toBe(1);
  });
});

describe('useFormDefinitions (backward compatibility)', () => {
  it('reads an old definition back without the new properties', async () => {
    const { result } = renderHook(() => useFormDefinitions());
    stores.fb_definitions.readOne.mockResolvedValue({
      id: 'f1',
      name: 'A',
      target_collection: 'applications',
      key: null,
      definition: { sections: [] },
    });
    let def: FormDefinition | undefined;
    await act(async () => {
      def = await result.current.get('f1');
    });
    expect(def).toEqual({ id: 'f1', name: 'A', target_collection: 'applications', key: null, sections: [] });
  });

  it('carries the workflow table through', async () => {
    const { result } = renderHook(() => useFormDefinitions());
    stores.fb_definitions.readOne.mockResolvedValue({
      id: 'f1',
      name: 'A',
      target_collection: 'applications',
      definition: { sections: [], workflow: { workflow: 'wf' }, state_permissions: [] },
    });
    let def: FormDefinition | undefined;
    await act(async () => {
      def = await result.current.get('f1');
    });
    expect(def?.workflow).toEqual({ workflow: 'wf' });
    expect(def?.state_permissions).toEqual([]);
  });

  it('carries api_groups and parent_link through (FB-03, FB-10)', async () => {
    const { result } = renderHook(() => useFormDefinitions());
    const api_groups = [{ id: 'g', action: 'lookup', inputs: [], outputs: [] }];
    const parent_link = { collection: 'applications', field: 'parent' };
    stores.fb_definitions.readOne.mockResolvedValue({
      id: 'f1',
      name: 'A',
      target_collection: 'applications',
      definition: { sections: [], api_groups, parent_link },
    });
    let def: FormDefinition | undefined;
    await act(async () => {
      def = await result.current.get('f1');
    });
    expect(def?.api_groups).toEqual(api_groups);
    expect(def?.parent_link).toEqual(parent_link);
  });
});

describe('formPermissionSetKey', () => {
  it('keeps a lowercase key as is', () => {
    expect(formPermissionSetKey('visit_request')).toBe('form:visit_request');
  });

  it('refuses a key with uppercase letters instead of folding it onto another form', () => {
    expect(() => formPermissionSetKey('Visit_Request')).toThrow(/lowercase/);
  });
});

describe('useFormVersions.publish (FB-04 file limits onto the field)', () => {
  const FILE_DRAFT: FormDefinition = {
    ...DRAFT,
    sections: [
      {
        id: 's',
        fields: [
          { field: 'full_name' },
          { field: 'attachments', file_limits: { accept: '.pdf,image/*', max_size: 1048576, max_files: 2 } },
          { field: 'photo', file_limits: {} },
        ],
      },
    ],
  };
  const FILE_SCHEMA = [
    { field: 'full_name', type: 'string' },
    { field: 'attachments', type: 'alias' },
    { field: 'photo', type: 'uuid' },
  ];

  it('writes the limits to the field options in the Engine spelling, keeping other options', async () => {
    const { result } = renderHook(() => useFormVersions());
    stores.fb_form_versions.readByQuery.mockResolvedValue({ data: [] });
    stores.fb_form_versions.createOne.mockImplementation(async (row: Record<string, unknown>) => ({ id: 'v1', ...row }));
    apiRequestMock.mockImplementation(async (path: string, init?: { method?: string }) => {
      if (path === '/api/fields/applications/attachments' && !init?.method) {
        return { data: { field: 'attachments', meta: { options: { file_access: 'record', maxSize: 5 } } } };
      }
      return {};
    });
    let out: Awaited<ReturnType<typeof result.current.publish>> | undefined;
    await act(async () => {
      out = await result.current.publish({ draft: FILE_DRAFT, schema: FILE_SCHEMA });
    });
    const patch = apiRequestMock.mock.calls.find(([p, i]) => p === '/api/fields/applications/attachments' && i?.method === 'PATCH');
    expect(JSON.parse(patch![1].body)).toEqual({
      meta: {
        options: {
          file_access: 'record',
          file_limits: { accept: '.pdf,image/*', max_size: 1048576, max_files: 2 },
          accept: '.pdf,image/*',
          maxSize: 1048576,
          maxFiles: 2,
        },
      },
    });
    // Empty builder limits leave the field's own limits alone.
    expect(apiRequestMock.mock.calls.some(([p]) => String(p).includes('/photo'))).toBe(false);
    expect(out?.warnings).toEqual([]);
  });

  it('warns, without failing the publish, when the field cannot be written', async () => {
    const { result } = renderHook(() => useFormVersions());
    stores.fb_form_versions.readByQuery.mockResolvedValue({ data: [] });
    stores.fb_form_versions.createOne.mockImplementation(async (row: Record<string, unknown>) => ({ id: 'v1', ...row }));
    apiRequestMock.mockImplementation(async (path: string) => {
      if (path.startsWith('/api/fields/')) throw new Error('forbidden');
      return {};
    });
    let out: Awaited<ReturnType<typeof result.current.publish>> | undefined;
    await act(async () => {
      out = await result.current.publish({ draft: FILE_DRAFT, schema: FILE_SCHEMA });
    });
    expect(out?.warnings).toEqual([{ code: 'file_limits_sync_failed', fields: ['attachments'] }]);
  });
});
