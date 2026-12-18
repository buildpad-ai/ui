/** Release and "you" use the session user when no currentUserId is passed (WF-07). */
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock('@buildpad/services', async (orig) => ({
  ...(await orig<typeof import('@buildpad/services')>()),
  useDaaSContextOptional: () => ({ user: h.user }),
}));

import { useSessionUserId } from '../src/useSessionUserId';

describe('useSessionUserId', () => {
  it('reads the DaaSProvider user when nothing is passed', () => {
    h.user = { id: 'u-1' };
    expect(renderHook(() => useSessionUserId()).result.current).toBe('u-1');
  });
  it('keeps an explicit value, null included', () => {
    h.user = { id: 'u-1' };
    expect(renderHook(() => useSessionUserId('u-2')).result.current).toBe('u-2');
    expect(renderHook(() => useSessionUserId(null)).result.current).toBeNull();
  });
});
