/**
 * useAuth: the users/me URL. A same-origin Engine app (DaaSProvider url "")
 * must call /api/users/me, not the page route /users/me.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';

const ctx = vi.hoisted(() => ({ value: null as unknown }));
vi.mock('../src/useDaaSContext', () => ({ useDaaSContext: () => ctx.value }));

import { useAuth } from '../src/useAuth';

afterEach(() => vi.unstubAllGlobals());

describe('useAuth', () => {
  it.each([
    ['', '/api/users/me'],
    ['https://engine.test/', 'https://engine.test/api/users/me'],
    ['https://daas.test/api', 'https://daas.test/api/users/me'],
    ['https://daas.test/api/', 'https://daas.test/api/users/me'],
  ])('with url %j fetches %s', async (url, expected) => {
    ctx.value = { isDirectMode: true, config: { url, token: null } };
    const fetchMock = vi.fn(async () => Response.json({ data: { id: 'u1' } }));
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.user).toEqual({ id: 'u1' }));
    expect(fetchMock.mock.calls[0][0]).toBe(expected);
  });
});
