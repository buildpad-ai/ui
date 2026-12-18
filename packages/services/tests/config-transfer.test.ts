/** The config-transfer and export clients (FB-14, FB-15). */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiRequestMock } = vi.hoisted(() => ({ apiRequestMock: vi.fn() }));
vi.mock('../src/api-request', async (orig) => ({
  ...(await orig<typeof import('../src/api-request')>()),
  apiRequest: apiRequestMock,
}));

import { configTransfer, importRequestFromExport } from '../src/config-transfer';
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
