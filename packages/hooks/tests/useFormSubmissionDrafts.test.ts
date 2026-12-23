/**
 * useFormSubmissionDrafts.load: own draft by user id, $CURRENT_USER, and the
 * fallback when the backend refuses $CURRENT_USER in a query filter (FB-06).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';

const h = vi.hoisted(() => ({ readByQuery: vi.fn(), apiRequest: vi.fn() }));
vi.mock('@buildpad/services', () => ({
  apiRequest: h.apiRequest,
  ItemsService: vi.fn().mockImplementation(() => ({ readByQuery: h.readByQuery })),
}));

import { useFormSubmissionDrafts } from '../src/useFormSubmissionDrafts';

const row = { id: 'd1', form_key: 'app', form_version: 1, data: { a: 1 }, user_created: 'u1' };
const owner = (call: number) => h.readByQuery.mock.calls[call][0].filter.user_created._eq;

beforeEach(() => {
  h.readByQuery.mockReset();
  h.apiRequest.mockReset();
});

describe('useFormSubmissionDrafts.load', () => {
  it('filters on the given user id', async () => {
    h.readByQuery.mockResolvedValue({ data: [row] });
    const { result } = renderHook(() => useFormSubmissionDrafts());
    expect((await result.current.load('app', { userId: 'u1' }))?.id).toBe('d1');
    expect(owner(0)).toBe('u1');
  });

  it('falls back to /api/users/me when $CURRENT_USER is refused with 400', async () => {
    h.readByQuery
      .mockRejectedValueOnce(Object.assign(new Error('API error: 400 - INVALID_QUERY'), { status: 400 }))
      .mockResolvedValueOnce({ data: [row] });
    h.apiRequest.mockResolvedValue({ data: { id: 'u1' } });
    const { result } = renderHook(() => useFormSubmissionDrafts());
    expect((await result.current.load('app'))?.data).toEqual({ a: 1 });
    expect([owner(0), owner(1)]).toEqual(['$CURRENT_USER', 'u1']);
  });

  it('throws other errors instead of hiding them', async () => {
    h.readByQuery.mockRejectedValue(Object.assign(new Error('API error: 403 - Forbidden'), { status: 403 }));
    const { result } = renderHook(() => useFormSubmissionDrafts());
    await expect(result.current.load('app')).rejects.toThrow(/403/);
  });
});
