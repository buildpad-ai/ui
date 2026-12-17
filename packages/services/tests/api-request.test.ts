/**
 * apiRequest / ApiRequestError Unit Tests
 *
 * A response that is not OK is thrown as an ApiRequestError: the message
 * keeps the "API error: <status> - <body>" text callers parse, and the
 * status, the DaaS `errors` array and the backend's own sentence are fields.
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import { apiRequest, ApiRequestError, NO_PROVIDER_HINT, resetNoProviderWarning } from '../src/api-request';

vi.mock('../src/daas-context', () => ({
  buildApiUrl: (path: string) => `https://daas.test${path}`,
  getApiHeadersAsync: async () => ({}),
  getGlobalDaaSConfig: () => null,
}));

function respond(status: number, body: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(body, { status, headers: { 'Content-Type': 'application/json' } })),
  );
}

describe('apiRequest', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('throws an ApiRequestError that keeps the message callers parse', async () => {
    respond(500, '{"error":"null value in column \\"title\\""}');

    const error = await apiRequest('/api/items/posts').catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiRequestError);
    expect(error).toBeInstanceOf(Error);
    expect((error as ApiRequestError).message).toBe('API error: 500 - {"error":"null value in column \\"title\\""}');
    expect((error as ApiRequestError).status).toBe(500);
    expect((error as ApiRequestError).detail).toBe('null value in column "title"');
    expect((error as ApiRequestError).errors).toBeUndefined();
  });

  it('reads the DaaS errors array and its first message', async () => {
    respond(400, JSON.stringify({ errors: [{ message: 'Value is required', extensions: { code: 'INVALID', field: 'code' } }] }));

    const error = (await apiRequest('/api/items/posts').catch((e: unknown) => e)) as ApiRequestError;

    expect(error.status).toBe(400);
    expect(error.errors).toEqual([{ message: 'Value is required', extensions: { code: 'INVALID', field: 'code' } }]);
    expect(error.detail).toBe('Value is required');
  });

  it('has no detail for a body that is not JSON', () => {
    const error = new ApiRequestError(502, '<html>Bad gateway</html>');

    expect(error.detail).toBeNull();
    expect(error.errors).toBeUndefined();
    expect(error.message).toBe('API error: 502 - <html>Bad gateway</html>');
  });

  it('reads a bare { message } body', () => {
    expect(new ApiRequestError(409, '{"message":"Transition not allowed"}').detail).toBe('Transition not allowed');
  });
});

describe('apiRequest on a 401', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function sequence(...responses: Response[]) {
    const fetchMock = vi.fn();
    responses.forEach((r) => fetchMock.mockResolvedValueOnce(r));
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }
  const json = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

  it('renews the token once and retries with it', async () => {
    const renewToken = vi.fn(async () => 'fresh');
    const fetchMock = sequence(json(401, { errors: [{ message: 'invalid token' }] }), json(200, { data: [{ id: 1 }] }));

    const result = await apiRequest('/api/items/posts', { daasConfig: { url: 'https://daas.test', getToken: async () => 'stale', renewToken } });

    expect(result).toEqual({ data: [{ id: 1 }] });
    expect(renewToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer fresh');
  });

  it('fails with the original 401 when no new token can be had', async () => {
    const fetchMock = sequence(json(401, { errors: [{ message: 'invalid token' }] }));

    const error = await apiRequest('/api/items/posts', {
      daasConfig: { url: 'https://daas.test', getToken: async () => 'stale', renewToken: async () => null },
    }).catch((e: unknown) => e);

    expect((error as ApiRequestError).status).toBe(401);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not renew a static token', async () => {
    const renewToken = vi.fn(async () => 'fresh');
    sequence(json(401, {}));

    const error = await apiRequest('/api/items/posts', { daasConfig: { url: 'https://daas.test', token: 'static', renewToken } }).catch((e: unknown) => e);

    expect((error as ApiRequestError).status).toBe(401);
    expect(renewToken).not.toHaveBeenCalled();
  });
});

describe('apiRequest with no DaaSProvider mounted', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    resetNoProviderWarning();
  });

  it('names the missing provider on a 401 and logs it once', async () => {
    respond(401, '{"errors":[{"message":"No token provided.","extensions":{"code":"UNAUTHENTICATED"}}]}');
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    const error = (await apiRequest('/api/fields/tasks').catch((e: unknown) => e)) as ApiRequestError;
    await apiRequest('/api/collections').catch(() => {});

    expect(error.status).toBe(401);
    expect(error.message).toBe('API error: 401 - {"errors":[{"message":"No token provided.","extensions":{"code":"UNAUTHENTICATED"}}]}');
    expect(error.hint).toBe(NO_PROVIDER_HINT);
    expect(NO_PROVIDER_HINT).toMatch(/DaaSProvider/);
    expect(NO_PROVIDER_HINT).toMatch(/authenticated layout/);
    expect(log).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0][0])).toContain('/api/fields/tasks');
  });

  it('adds no hint when a config was given', async () => {
    respond(401, '{}');
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    const error = (await apiRequest('/api/items/posts', { daasConfig: { url: 'https://daas.test', token: 'static' } }).catch((e: unknown) => e)) as ApiRequestError;

    expect(error.hint).toBeNull();
    expect(log).not.toHaveBeenCalled();
  });

  it('adds no hint to other statuses', async () => {
    respond(403, '{}');
    const error = (await apiRequest('/api/items/posts').catch((e: unknown) => e)) as ApiRequestError;
    expect(error.hint).toBeNull();
  });
});

describe('apiRequest onResponse', () => {
  it('hands the OK response over so a caller can read its headers', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"data":1}', { status: 200, headers: { ETag: '"e1"' } })));
    let etag: string | null = null;
    const { apiRequest } = await import('../src/api-request');
    await expect(apiRequest('/api/x', { onResponse: (r) => { etag = r.headers.get('etag'); } })).resolves.toEqual({ data: 1 });
    expect(etag).toBe('"e1"');
  });
});
