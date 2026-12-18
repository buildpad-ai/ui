/**
 * useUserNames: display names for a set of user ids, read once per new set
 * through the users service (one `/api/users` read with an `_in` filter).
 * Best effort: without read on users, or for an id the read does not return,
 * the label is the id itself.
 *
 * @package @buildpad/ui-workflows
 */

import { useEffect, useState } from 'react';
import { useUsers } from '@buildpad/hooks';

type UserLike = { id: string; first_name?: string | null; last_name?: string | null; email?: string | null };

/** A user as a short label: full name, else email, else id. */
export function userDisplayName(user: UserLike): string {
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ');
  return name || user.email || user.id;
}

/**
 * Names of `ids` (null/empty entries ignored). Answers a lookup that falls
 * back to the id while the read is pending or when it found nothing.
 */
export function useUserNames(ids: Array<string | null | undefined>): (id: string | null | undefined) => string {
  const { fetchUsers } = useUsers();
  const [names, setNames] = useState<Record<string, string>>({});
  const key = [...new Set(ids.filter((id): id is string => !!id))].sort().join(',');

  useEffect(() => {
    const wanted = key ? key.split(',').filter((id) => !(id in names)) : [];
    if (wanted.length === 0) return undefined;
    let cancelled = false;
    fetchUsers({ filter: { id: { _in: wanted } }, limit: wanted.length, fields: 'id,first_name,last_name,email' })
      .then((r) => {
        if (cancelled) return;
        setNames((prev) => {
          const next = { ...prev };
          for (const u of r.users ?? []) next[u.id] = userDisplayName(u);
          return next;
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // names is read only to skip known ids; a change to it must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, fetchUsers]);

  return (id) => (id ? names[id] ?? id : '');
}
