/**
 * RevisionHistory — the change history of one item
 *
 * Reads the item's revisions (with their activity: who, when, what action)
 * from `/api/revisions` and lists them newest first, with the fields each
 * change touched. Place it on an item page next to CollectionForm.
 *
 * The signed-in user needs read on `daas_revisions` and `daas_activity` (and
 * on `daas_users` to see names); without it the history shows its load error.
 *
 * @example
 * ```tsx
 * <CollectionForm collection="fb_submissions" id={id} mode="edit" />
 * <RevisionHistory collection="fb_submissions" itemId={id} />
 * ```
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Group, Loader, Paper, Table, Text, Title } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';
import { apiRequest, useBuildpadTranslations } from '@buildpad/services';
import type { CollectionsTranslations, DeepPartial } from '@buildpad/utils';

export interface RevisionHistoryProps {
  /** Collection of the item. */
  collection: string;
  /** Primary key of the item. */
  itemId: string | number;
  /** Most revisions shown (default 50). */
  limit?: number;
  /** Change it (e.g. after a save) to read the history again. */
  refreshKey?: unknown;
  /** Hide the heading. */
  hideTitle?: boolean;
  /** Per-instance overrides of the `collections` dictionary namespace. */
  translations?: DeepPartial<CollectionsTranslations>;
}

/** One revision as the history reads it. */
type RevisionUser = { id?: string; first_name?: string | null; last_name?: string | null; email?: string | null };

/**
 * One revision as the Engine returns it. `/api/revisions` on the Engine takes
 * only flat fields (`action`, `timestamp`, `user_id`, ...) and answers 400 to
 * `activity.*`, so the history asks for those; the nested `activity` shape is
 * still read when a backend returns it.
 */
export interface RevisionEntry {
  id: string | number;
  delta: Record<string, unknown> | null;
  action?: string | null;
  timestamp?: string | null;
  user_id?: string | null;
  activity?: {
    action?: string | null;
    timestamp?: string | null;
    user?: RevisionUser | string | null;
  } | null;
}

/** The query the history sends (exported for tests and custom callers). */
export function revisionsPath(collection: string, itemId: string | number, limit = 50): string {
  const params = new URLSearchParams();
  params.set('filter[collection][_eq]', collection);
  params.set('filter[item][_eq]', String(itemId));
  params.set('fields', 'id,delta,action,timestamp,user_id');
  params.set('sort', '-id');
  params.set('limit', String(limit));
  return `/api/revisions?${params.toString()}`;
}

/** The users query for the names of the given ids. */
export function revisionUsersPath(ids: string[]): string {
  const params = new URLSearchParams();
  params.set('filter', JSON.stringify({ id: { _in: ids } }));
  params.set('fields', 'id,first_name,last_name,email');
  params.set('limit', String(ids.length));
  return `/api/users?${params.toString()}`;
}

interface Row {
  id: string | number;
  delta: Record<string, unknown> | null;
  action: string | null;
  timestamp: string | null;
  user: RevisionUser | string | null;
}

function normalise(r: RevisionEntry): Row {
  const nestedUser = r.activity?.user ?? null;
  return {
    id: r.id,
    delta: r.delta,
    action: r.action ?? r.activity?.action ?? null,
    timestamp: r.timestamp ?? r.activity?.timestamp ?? null,
    user: nestedUser ?? r.user_id ?? null,
  };
}

function userLabel(user: Row['user'], names: Record<string, RevisionUser>, unknown: string): string {
  if (!user) return unknown;
  const u = typeof user === 'string' ? names[user] : user;
  if (!u) return typeof user === 'string' ? user : unknown;
  const name = [u.first_name, u.last_name].filter(Boolean).join(' ').trim();
  return name || u.email || (typeof user === 'string' ? user : unknown);
}

export function RevisionHistory({
  collection,
  itemId,
  limit = 50,
  refreshKey,
  hideTitle = false,
  translations,
}: RevisionHistoryProps) {
  const t = useBuildpadTranslations((d) => d.collections, translations).revisionHistory;
  const [rows, setRows] = useState<Row[] | null>(null);
  const [names, setNames] = useState<Record<string, RevisionUser>>({});
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const load = useCallback(async () => {
    const resp = await apiRequest<{ data?: RevisionEntry[] }>(revisionsPath(collection, itemId, limit));
    return (resp?.data ?? []).map(normalise);
  }, [collection, itemId, limit]);

  useEffect(() => {
    let cancelled = false;
    setRows(null);
    setError(null);
    load()
      .then((data) => {
        if (cancelled) return;
        setRows(data);
        // Names for the user ids, best effort: without read on daas_users the
        // history still shows, with the ids.
        const ids = [...new Set(data.map((r) => r.user).filter((u): u is string => typeof u === 'string'))];
        if (ids.length === 0) return;
        apiRequest<{ data?: RevisionUser[] }>(revisionUsersPath(ids))
          .then((resp) => {
            if (cancelled) return;
            const map: Record<string, RevisionUser> = {};
            for (const u of resp?.data ?? []) if (u?.id) map[u.id] = u;
            setNames(map);
          })
          .catch(() => undefined);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, [load, attempt, refreshKey]);

  const actionLabel = (action?: string | null) =>
    (action && (t.actions as Record<string, string>)[action]) || action || '';

  return (
    <Paper p="md" withBorder data-testid="revision-history">
      {!hideTitle && (
        <Title order={5} mb="sm">
          {t.title}
        </Title>
      )}
      {error ? (
        <Alert icon={<IconAlertCircle size={16} />} color="red" data-testid="revision-history-error">
          <Group justify="space-between" gap="sm">
            <Text size="sm">
              {t.loadFailed} {error}
            </Text>
            <Button size="xs" variant="light" color="red" onClick={() => setAttempt((a) => a + 1)}>
              {t.retry}
            </Button>
          </Group>
        </Alert>
      ) : rows == null ? (
        <Loader size="sm" />
      ) : rows.length === 0 ? (
        <Text c="dimmed" size="sm" data-testid="revision-history-empty">
          {t.empty}
        </Text>
      ) : (
        <Table striped withTableBorder>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t.columns.when}</Table.Th>
              <Table.Th>{t.columns.who}</Table.Th>
              <Table.Th>{t.columns.action}</Table.Th>
              <Table.Th>{t.columns.changes}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.map((r) => (
              <Table.Tr key={String(r.id)} data-testid="revision-history-row">
                <Table.Td>
                  {r.timestamp ? new Date(r.timestamp).toLocaleString() : ''}
                </Table.Td>
                <Table.Td>{userLabel(r.user, names, t.unknownUser)}</Table.Td>
                <Table.Td>
                  <Badge variant="light" size="sm">
                    {actionLabel(r.action)}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  <Text size="sm">{Object.keys(r.delta ?? {}).join(', ')}</Text>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Paper>
  );
}

export default RevisionHistory;
