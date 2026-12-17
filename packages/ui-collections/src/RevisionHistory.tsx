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
export interface RevisionEntry {
  id: string | number;
  delta: Record<string, unknown> | null;
  activity: {
    action?: string | null;
    timestamp?: string | null;
    user?: { first_name?: string | null; last_name?: string | null; email?: string | null } | string | null;
  } | null;
}

/** The query the history sends (exported for tests and custom callers). */
export function revisionsPath(collection: string, itemId: string | number, limit = 50): string {
  const params = new URLSearchParams();
  params.set('filter[collection][_eq]', collection);
  params.set('filter[item][_eq]', String(itemId));
  params.set(
    'fields',
    'id,delta,activity.action,activity.timestamp,activity.user.first_name,activity.user.last_name,activity.user.email',
  );
  params.set('sort', '-id');
  params.set('limit', String(limit));
  return `/api/revisions?${params.toString()}`;
}

function userLabel(user: NonNullable<RevisionEntry['activity']>['user'], unknown: string): string {
  if (!user) return unknown;
  if (typeof user === 'string') return user;
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ').trim();
  return name || user.email || unknown;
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
  const [rows, setRows] = useState<RevisionEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const load = useCallback(async () => {
    const resp = await apiRequest<{ data?: RevisionEntry[] }>(revisionsPath(collection, itemId, limit));
    return resp?.data ?? [];
  }, [collection, itemId, limit]);

  useEffect(() => {
    let cancelled = false;
    setRows(null);
    setError(null);
    load()
      .then((data) => {
        if (!cancelled) setRows(data);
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
                  {r.activity?.timestamp ? new Date(r.activity.timestamp).toLocaleString() : ''}
                </Table.Td>
                <Table.Td>{userLabel(r.activity?.user ?? null, t.unknownUser)}</Table.Td>
                <Table.Td>
                  <Badge variant="light" size="sm">
                    {actionLabel(r.activity?.action)}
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
