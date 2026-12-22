// @vitest-environment jsdom
/** downloadExport: fetches the stored file with the session's headers and saves it. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { headersMock } = vi.hoisted(() => ({ headersMock: vi.fn() }));
vi.mock('../src/daas-context', async (orig) => ({
  ...(await orig<typeof import('../src/daas-context')>()),
  getApiHeadersAsync: headersMock,
  buildApiUrl: (path: string) => `https://daas.test${path}`,
}));

import { ApiRequestError } from '../src/api-request';
import { downloadExport } from '../src/export';

const file = { id: 'f/1', filename: 'export.csv', rows: 2 };
let fetchMock: ReturnType<typeof vi.fn>;
const originalCreate = URL.createObjectURL;
const originalRevoke = URL.revokeObjectURL;

beforeEach(() => {
  headersMock.mockResolvedValue({ Authorization: 'Bearer t', 'Content-Type': 'application/json' });
  fetchMock = vi.fn().mockResolvedValue(new Response('a,b\n1,2', { status: 200 }));
  vi.stubGlobal('fetch', fetchMock);
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.unstubAllGlobals();
  URL.createObjectURL = originalCreate;
  URL.revokeObjectURL = originalRevoke;
});

describe('downloadExport', () => {
  it('downloads the file without a Content-Type header and clicks a link to save it', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await downloadExport(file);
    expect(fetchMock).toHaveBeenCalledWith('https://daas.test/api/assets/f%2F1?download', {
      headers: { Authorization: 'Bearer t' },
    });
    expect(click).toHaveBeenCalledTimes(1);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');
    expect(document.querySelector('a[download]')).toBeNull();
    click.mockRestore();
  });

  it('throws the API error of a failed download', async () => {
    fetchMock.mockResolvedValue(new Response('forbidden', { status: 403 }));
    await expect(downloadExport(file)).rejects.toBeInstanceOf(ApiRequestError);
  });

  it('saves nothing where object URLs are not available', async () => {
    (URL as unknown as { createObjectURL?: unknown }).createObjectURL = undefined;
    await expect(downloadExport(file)).resolves.toBeUndefined();
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  });
});
