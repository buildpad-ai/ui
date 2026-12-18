'use client';

import { useDaaSContextOptional } from '@buildpad/services';

/**
 * The signed-in user's id: the explicit value when one is given (null
 * included), else the DaaSProvider's current user, else null. Lets the inbox
 * and the instance detail mark "you" and offer Release without the app
 * passing `currentUserId`.
 */
export function useSessionUserId(explicit?: string | null): string | null {
  const ctx = useDaaSContextOptional();
  if (explicit !== undefined) return explicit;
  return ctx?.user?.id ?? null;
}
