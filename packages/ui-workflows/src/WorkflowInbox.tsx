'use client';

/**
 * Workflow Inbox (Engine only): the caller's work, soonest due first
 * (GET /api/workflow-inbox).
 *
 * - "My work" (`view=mine`): instances assigned to me, and the unassigned
 *   instances of every team I am a member of.
 * - "My teams" (`view=team`): every instance of my teams, assigned or not.
 *   Open to every member of the team, with no further permission.
 *
 * A team is a state's owning role held at the record's scope node. An
 * unassigned row offers Claim; a row opens the instance detail. The Engine
 * sorts by due date (none last), then by age, and answers only what the
 * caller may see.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Badge,
  Button,
  Group,
  Pagination,
  Paper,
  SegmentedControl,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconInbox, IconRefresh } from '@tabler/icons-react';
import { DaaSRequestError, useWorkflowInstances } from '@buildpad/hooks';
import { useBuildpadI18n, useBuildpadTranslations } from '@buildpad/services';
import type { WorkflowInboxEntry } from '@buildpad/types';
import {
  interpolate,
  workflowDueStatus,
  type DeepPartial,
  type WorkflowsTranslations,
} from '@buildpad/utils';
import { WorkflowListEmptyState } from './WorkflowListEmptyState';
import { WorkflowPageState } from './WorkflowPageState';

const PAGE_SIZE = 50;
const DUE_COLORS = { onTrack: 'green', dueSoon: 'orange', overdue: 'red' } as const;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface WorkflowInboxProps {
  /** Called when a row is opened. Without it rows do not open. */
  onOpenInstance?: (entry: WorkflowInboxEntry) => void;
  /** The signed-in user's id, to mark "you" in the Assignee column */
  currentUserId?: string | null;
  /** Per-instance overrides of the `workflows` dictionary namespace (prop > provider > defaults). */
  translations?: DeepPartial<WorkflowsTranslations>;
}

type InboxState =
  | { status: 'loading' }
  | { status: 'loaded'; rows: WorkflowInboxEntry[]; total: number; totalPages: number; loadedAt: number }
  | { status: 'accessDenied' }
  | { status: 'error'; message: string };

export const WorkflowInbox: React.FC<WorkflowInboxProps> = ({ onOpenInstance, currentUserId, translations }) => {
  const t = useBuildpadTranslations((d) => d.workflows, translations);
  const common = useBuildpadTranslations((d) => d.common);
  const { formatDateTime } = useBuildpadI18n();
  const { fetchInbox, claimInstance } = useWorkflowInstances();
  const [view, setView] = useState<'mine' | 'team'>('mine');
  const [page, setPage] = useState(1);
  const [state, setState] = useState<InboxState>({ status: 'loading' });
  const [claiming, setClaiming] = useState<string | null>(null);
  const requestRef = useRef(0);
  const e = t.engine.inbox;

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    setState({ status: 'loading' });
    try {
      const result = await fetchInbox({ view, page, limit: PAGE_SIZE });
      if (request !== requestRef.current) return;
      setState({
        status: 'loaded',
        rows: result.items,
        total: result.total,
        totalPages: result.totalPages,
        loadedAt: Date.now(),
      });
    } catch (err) {
      if (request !== requestRef.current) return;
      const kind = err instanceof DaaSRequestError ? err.kind : 'failure';
      if (kind === 'forbidden' || kind === 'mfaRequired') setState({ status: 'accessDenied' });
      else setState({ status: 'error', message: err instanceof Error && err.message ? err.message : String(err) });
    }
  }, [fetchInbox, view, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const claim = async (entry: WorkflowInboxEntry) => {
    setClaiming(entry.id);
    try {
      await claimInstance(entry.id);
      notifications.show({ message: e.claimed, color: 'green' });
      void load();
    } catch (err) {
      notifications.show({
        title: e.claimFailed,
        message: err instanceof Error && err.message ? err.message : e.claimFailed,
        color: 'red',
      });
    } finally {
      setClaiming(null);
    }
  };

  return (
    <Stack gap="md" data-testid="workflow-inbox">
      <Group justify="space-between" align="flex-start">
        <Stack gap={2}>
          <Group gap="xs">
            <IconInbox size={24} />
            <Title order={2}>{e.title}</Title>
          </Group>
          <Text size="sm" c="dimmed">
            {e.subtitle}
          </Text>
        </Stack>
        <Group gap="sm">
          <SegmentedControl
            value={view}
            onChange={(value) => {
              setView(value === 'team' ? 'team' : 'mine');
              setPage(1);
            }}
            data={[
              { value: 'mine', label: e.viewMine },
              { value: 'team', label: e.viewTeam },
            ]}
            data-testid="workflow-inbox-view"
          />
          <Button
            variant="default"
            leftSection={<IconRefresh size={16} />}
            onClick={() => void load()}
            data-testid="workflow-inbox-refresh"
          >
            {e.refresh}
          </Button>
        </Group>
      </Group>

      {state.status === 'accessDenied' ? (
        <WorkflowPageState
          variant="accessDenied"
          title={t.accessDenied.title}
          description={t.accessDenied.description}
          data-testid="workflow-inbox-access-denied"
        />
      ) : (
        <Paper shadow="xs" radius="md" withBorder pos="relative">
          {state.status === 'error' ? (
            <WorkflowListEmptyState
              error
              title={interpolate(e.loadError, { error: state.message })}
              data-testid="workflow-inbox-error"
            />
          ) : state.status === 'loaded' && state.rows.length === 0 ? (
            <WorkflowListEmptyState
              title={view === 'team' ? e.emptyTeam : e.empty}
              data-testid="workflow-inbox-empty"
            />
          ) : (
            <Table.ScrollContainer minWidth={800}>
              <Table highlightOnHover data-testid="workflow-inbox-table">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{e.columns.due}</Table.Th>
                    <Table.Th>{e.columns.workflow}</Table.Th>
                    <Table.Th>{e.columns.state}</Table.Th>
                    <Table.Th>{e.columns.record}</Table.Th>
                    <Table.Th>{e.columns.assignee}</Table.Th>
                    <Table.Th>{e.columns.waiting}</Table.Th>
                    <Table.Th />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {state.status === 'loading' && (
                    <Table.Tr>
                      <Table.Td colSpan={7}>
                        <Text size="sm" c="dimmed" ta="center" py="md">
                          {common.loading}
                        </Text>
                      </Table.Td>
                    </Table.Tr>
                  )}
                  {state.status === 'loaded' &&
                    state.rows.map((entry) => {
                      const due = workflowDueStatus(entry);
                      const since = entry.date_updated || entry.date_created;
                      const days = since ? Math.max(0, Math.floor((state.loadedAt - Date.parse(since)) / DAY_MS)) : null;
                      return (
                        <Table.Tr
                          key={entry.id}
                          style={{ cursor: onOpenInstance ? 'pointer' : undefined }}
                          onClick={() => onOpenInstance?.(entry)}
                          data-testid="workflow-inbox-row"
                        >
                          <Table.Td>
                            {entry.due_at ? (
                              <Group gap={6} wrap="nowrap">
                                <Text size="sm">{formatDateTime(entry.due_at)}</Text>
                                {due !== 'none' && due !== 'onTrack' && (
                                  <Badge size="xs" color={DUE_COLORS[due]}>
                                    {t.engine.instance.timers.status[due]}
                                  </Badge>
                                )}
                              </Group>
                            ) : (
                              <Text size="sm" c="dimmed">
                                {e.noDue}
                              </Text>
                            )}
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{entry.workflow?.name || entry.workflow?.id || t.emptyValue}</Text>
                          </Table.Td>
                          <Table.Td>
                            <Badge variant="filled" color="blue" style={{ textTransform: 'none' }}>
                              {entry.current_state}
                            </Badge>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm" ff="monospace">
                              {interpolate(e.record, { collection: entry.collection, id: entry.item_id })}
                            </Text>
                          </Table.Td>
                          <Table.Td>
                            {entry.assignee ? (
                              <Badge variant="light" style={{ textTransform: 'none' }}>
                                {currentUserId && entry.assignee === currentUserId
                                  ? t.engine.instance.assignee.me
                                  : entry.assignee}
                              </Badge>
                            ) : (
                              <Badge variant="outline" color="gray" style={{ textTransform: 'none' }}>
                                {t.engine.instance.assignee.unassigned}
                              </Badge>
                            )}
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm">{days === null ? t.emptyValue : interpolate(e.age, { days })}</Text>
                          </Table.Td>
                          <Table.Td onClick={(event) => event.stopPropagation()}>
                            {!entry.assignee && entry.owner_role && (
                              <Button
                                size="xs"
                                variant="light"
                                loading={claiming === entry.id}
                                onClick={() => void claim(entry)}
                                data-testid="workflow-inbox-claim-btn"
                              >
                                {e.claim}
                              </Button>
                            )}
                          </Table.Td>
                        </Table.Tr>
                      );
                    })}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
        </Paper>
      )}

      {state.status === 'loaded' && state.totalPages > 1 && (
        <Group justify="flex-end">
          <Pagination value={page} onChange={setPage} total={state.totalPages} data-testid="workflow-inbox-pagination" />
        </Group>
      )}
    </Stack>
  );
};

export default WorkflowInbox;
