/** The config-transfer and export clients (FB-14, FB-15). */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiRequestMock } = vi.hoisted(() => ({ apiRequestMock: vi.fn() }));
vi.mock('../src/api-request', async (orig) => ({
  ...(await orig<typeof import('../src/api-request')>()),
  apiRequest: apiRequestMock,
}));

import { configTransfer, idMapEntryFor, importRequestFromExport, localObjectConflicts } from '../src/config-transfer';
import { exportCollection } from '../src/export';

beforeEach(() => apiRequestMock.mockReset());

describe('importRequestFromExport', () => {
  it('builds the import body from a downloaded revision', () => {
    const rev = { template_id: '7f0c2a8e-0000-4000-8000-000000000001', number: 3, hash: 'a'.repeat(64), document: { format: 1 } };
    expect(importRequestFromExport(rev, ' dev ')).toEqual({
      source: { deployment: 'dev', tenant_id: rev.template_id },
      number: 3,
      hash: rev.hash,
      document: rev.document,
      id_map: {},
    });
  });
  it('refuses a file that is not a revision export', () => {
    expect(() => importRequestFromExport({ number: 1 }, 'dev')).toThrow(/revision export/);
  });
});

describe('configTransfer', () => {
  it('calls the project routes', async () => {
    apiRequestMock.mockResolvedValue({ data: { id: 'r', state: 'done' } });
    await configTransfer.publish('n');
    expect(apiRequestMock).toHaveBeenLastCalledWith('/api/config-transfer/revisions', expect.objectContaining({ method: 'POST', body: '{"note":"n"}' }));
    await configTransfer.dryRun(4, { overwrite_drift: true });
    expect(apiRequestMock).toHaveBeenLastCalledWith(
      '/api/config-transfer/imported-revisions/4/dry-run',
      expect.objectContaining({ body: '{"overwrite_drift":true}' }),
    );
    await configTransfer.apply(4, { allow_destructive: true, confirm: 'p' });
    expect(apiRequestMock).toHaveBeenLastCalledWith(
      '/api/config-transfer/imported-revisions/4/apply',
      expect.objectContaining({ body: '{"allow_destructive":true,"confirm":"p"}' }),
    );
    await configTransfer.importState();
    expect(apiRequestMock).toHaveBeenLastCalledWith('/api/config-transfer/import-state');
  });

  it('waitForRun polls until done', async () => {
    apiRequestMock
      .mockResolvedValueOnce({ data: { id: 'r', state: 'running' } })
      .mockResolvedValueOnce({ data: { id: 'r', state: 'done', outcome: 'applied' } });
    await expect(configTransfer.waitForRun('r', 1)).resolves.toMatchObject({ state: 'done' });
    expect(apiRequestMock).toHaveBeenCalledTimes(2);
  });
});

describe('exportCollection', () => {
  it('posts the export body and returns the stored file', async () => {
    apiRequestMock.mockResolvedValue({ data: { id: 'f', filename: 'export-c.csv', rows: 2 } });
    await expect(exportCollection('c', { fields: ['a'], filter: { a: { _eq: 1 } } })).resolves.toEqual({ id: 'f', filename: 'export-c.csv', rows: 2 });
    expect(JSON.parse(apiRequestMock.mock.calls[0][1].body)).toEqual({ format: 'csv', fields: ['a'], filter: { a: { _eq: 1 } } });
  });
});

describe('configTransfer reads and writes', () => {
  it('lists revisions and imported revisions, empty when the answer has no data', async () => {
    apiRequestMock.mockResolvedValueOnce({ data: [{ number: 1 }] }).mockResolvedValueOnce({});
    await expect(configTransfer.listRevisions()).resolves.toEqual([{ number: 1 }]);
    await expect(configTransfer.listRevisions()).resolves.toEqual([]);
    expect(apiRequestMock).toHaveBeenCalledWith('/api/config-transfer/revisions');

    apiRequestMock.mockResolvedValueOnce({ data: [{ number: 2 }] }).mockResolvedValueOnce({});
    await expect(configTransfer.listImported()).resolves.toEqual([{ number: 2 }]);
    await expect(configTransfer.listImported()).resolves.toEqual([]);
    expect(apiRequestMock).toHaveBeenCalledWith('/api/config-transfer/imported-revisions');
  });

  it('reads one revision and one run', async () => {
    apiRequestMock.mockResolvedValue({ data: { id: 'x' } });
    await configTransfer.getRevision(3);
    expect(apiRequestMock).toHaveBeenLastCalledWith('/api/config-transfer/revisions/3');
    await configTransfer.getRun('a/b');
    expect(apiRequestMock).toHaveBeenLastCalledWith('/api/config-transfer/import-runs/a%2Fb');
  });

  it('publishes without a note, and runs without options', async () => {
    apiRequestMock.mockResolvedValue({ data: {} });
    await configTransfer.publish();
    expect(apiRequestMock).toHaveBeenLastCalledWith('/api/config-transfer/revisions', expect.objectContaining({ body: '{}' }));
    await configTransfer.dryRun(1);
    expect(apiRequestMock).toHaveBeenLastCalledWith(
      '/api/config-transfer/imported-revisions/1/dry-run',
      expect.objectContaining({ body: '{}' }),
    );
  });

  it('imports a downloaded revision', async () => {
    apiRequestMock.mockResolvedValue({ data: { number: 3 } });
    const rev = { template_id: 't', number: 3, hash: 'h', document: {} };
    await expect(configTransfer.importRevision(rev, 'dev')).resolves.toEqual({ number: 3 });
    const [url, init] = apiRequestMock.mock.calls[0];
    expect(url).toBe('/api/config-transfer/imported-revisions');
    expect(JSON.parse(init.body)).toMatchObject({ source: { deployment: 'dev', tenant_id: 't' }, number: 3 });
  });

  it('refuses to import nothing', () => {
    expect(() => importRequestFromExport(null, 'dev')).toThrow(/revision export/);
  });

  it('stops polling a run past the deadline', async () => {
    apiRequestMock.mockResolvedValue({ data: { id: 'r', state: 'running' } });
    await expect(configTransfer.waitForRun('r', 1, -1)).resolves.toMatchObject({ state: 'running' });
    expect(apiRequestMock).toHaveBeenCalledTimes(1);
  });

  it('adopts Id_Map entries, with or without a revision', async () => {
    apiRequestMock.mockResolvedValue({ data: { role: { a: 'b' } } });
    const entries = [{ kind: 'role', source_id: 'a', target_id: 'b' }];
    await expect(configTransfer.adoptIdMap(entries, 4)).resolves.toEqual({ role: { a: 'b' } });
    expect(JSON.parse(apiRequestMock.mock.calls[0][1].body)).toEqual({ revision: 4, entries });
    await configTransfer.adoptIdMap(entries);
    expect(JSON.parse(apiRequestMock.mock.calls[1][1].body)).toEqual({ entries });
    expect(apiRequestMock.mock.calls[1][0]).toBe('/api/config-transfer/id-map');
  });
});

describe('localObjectConflicts and idMapEntryFor', () => {
  const run = {
    plan: {
      conflicts: [
        { kind: 'role', name: 'Editors', reason: 'local_object' },
        { kind: 'policy', name: 'Read', reason: 'local_object' },
        { kind: 'collection', name: 'articles', reason: 'local_object' },
        { kind: 'role', name: 'Other', reason: 'drift' },
      ],
    },
    id_map_proposals: [{ kind: 'role', name: 'Editors', source_id: 's1', target_id: 't1' }],
  } as never;

  it('keeps the local-object conflicts the Id_Map covers, each with its proposal', () => {
    expect(localObjectConflicts(run)).toEqual([
      { kind: 'role', name: 'Editors', proposal: { kind: 'role', name: 'Editors', source_id: 's1', target_id: 't1' } },
      { kind: 'policy', name: 'Read', proposal: null },
    ]);
  });

  it('answers nothing for a run without a plan or proposals', () => {
    expect(localObjectConflicts({} as never)).toEqual([]);
    expect(localObjectConflicts({ plan: { conflicts: [{ kind: 'role', name: 'x', reason: 'local_object' }] } } as never)).toEqual([
      { kind: 'role', name: 'x', proposal: null },
    ]);
  });

  it('adopts the existing object, or maps onto a fresh id', () => {
    const [withProposal, without] = localObjectConflicts(run);
    expect(idMapEntryFor(withProposal, 'adopt')).toEqual({ kind: 'role', source_id: 's1', target_id: 't1' });
    expect(idMapEntryFor(withProposal, 'new', () => 'fresh')).toEqual({ kind: 'role', source_id: 's1', target_id: 'fresh' });
    expect(idMapEntryFor(withProposal, 'new').target_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(idMapEntryFor(without, 'adopt')).toBeNull();
  });
});

describe('exportCollection defaults', () => {
  it('asks for CSV of everything by default, and passes sort, limit and format', async () => {
    apiRequestMock.mockResolvedValue({ data: { id: 'f', filename: 'x', rows: 0 } });
    await exportCollection('my coll');
    expect(apiRequestMock.mock.calls[0][0]).toBe('/api/utils/export/my%20coll');
    expect(JSON.parse(apiRequestMock.mock.calls[0][1].body)).toEqual({ format: 'csv' });
    await exportCollection('c', { format: 'json', sort: ['-id'], limit: 0, fields: [], filter: {} });
    expect(JSON.parse(apiRequestMock.mock.calls[1][1].body)).toEqual({ format: 'json', sort: ['-id'], limit: 0 });
  });
});
