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
 *
 * Opt-in extras (off by default, so an existing inbox looks the same):
 * - `fields` adds record columns (the Engine joins them as `item`).
 * - `showFilters` adds state / workflow / collection filters; `state`,
 *   `workflowId` and `collection` fix them instead.
 * - `enableBulkReassign` adds row selection and a Reassign dialog: the
 *   selected rows one by one (the single assign rules), or every live
 *   instance matching the filters through the Engine's bulk reassign
 *   (POST /api/workflow-instances/reassign, as Studio's inbox).
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Group,
  Modal,
  Pagination,
  Paper,
  SegmentedControl,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconInbox, IconRefresh, IconUsers } from '@tabler/icons-react';
import {
  DaaSRequestError,
  useUsers,
  useWorkflowAssignments,
  useWorkflowDefinitions,
  useWorkflowInstances,
} from '@buildpad/hooks';
import { useBuildpadI18n, useBuildpadTranslations } from '@buildpad/services';
import { useSessionUserId } from './useSessionUserId';
import type { WorkflowInboxEntry, WorkflowReassignFilter, WorkflowReassignResult } from '@buildpad/types';
import { humanizeWorkflowKey, formatLocalDateTime,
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
  /**
   * The signed-in user's id, to mark "you" in the Assignee column. Default:
   * the DaaSProvider's signed-in user.
   */
  currentUserId?: string | null;
  /** Per-instance overrides of the `workflows` dictionary namespace (prop > provider > defaults). */
  translations?: DeepPartial<WorkflowsTranslations>;
  /** Record fields shown as extra columns (read from the record as `item`). */
  fields?: string[];
  /** Column headers of `fields` (default: the field name). */
  fieldLabels?: Record<string, string>;
  /** Show state / workflow / collection filters. Default `false`. */
  showFilters?: boolean;
  /** Fixed state filter (also the initial value when `showFilters`). */
  state?: string;
  /** Fixed workflow id filter (also the initial value when `showFilters`). */
  workflowId?: string;
  /** Fixed collection filter (also the initial value when `showFilters`). */
  collection?: string;
  /** Row selection and a Reassign dialog. Default `false`. */
  enableBulkReassign?: boolean;
}

interface InboxFilters {
  state: string;
  workflow: string;
  collection: string;
}

function shortUserLabel(user: { id: string; first_name?: string | null; last_name?: string | null; email?: string | null }): string {
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ');
  return name || user.email || user.id;
}

function userLabel(user: { id: string; first_name?: string | null; last_name?: string | null; email?: string | null }): string {
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ');
  return name ? `${name} (${user.email ?? user.id})` : user.email || user.id;
}

/** A record value as table text. */
function cellText(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  // A timestamp column (date_created, a due date) reads as a local date-time.
  if (typeof value === 'string' && ISO_DATE_TIME.test(value)) {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return formatLocalDateTime(d);
  }
  return String(value);
}

const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

type InboxState =
  | { status: 'loading' }
  | { status: 'loaded'; rows: WorkflowInboxEntry[]; total: number; totalPages: number; loadedAt: number }
  | { status: 'accessDenied' }
  | { status: 'error'; message: string };

export const WorkflowInbox: React.FC<WorkflowInboxProps> = ({
  onOpenInstance,
  currentUserId: currentUserIdProp,
  translations,
  fields,
  fieldLabels,
  showFilters = false,
  state: fixedState,
  workflowId,
  collection: fixedCollection,
  enableBulkReassign = false,
}) => {
  const t = useBuildpadTranslations((d) => d.workflows, translations);
  const common = useBuildpadTranslations((d) => d.common);
  const { locale } = useBuildpadI18n();
  const formatDateTime = (value: string | null | undefined) => formatLocalDateTime(value, locale);
  const currentUserId = useSessionUserId(currentUserIdProp);
  const { fetchUsers } = useUsers();
  const [userNames, setUserNames] = useState<Record<string, string>>({});
  const { fetchInbox, claimInstance, assignInstance, reassignInstances } = useWorkflowInstances();
  const [view, setView] = useState<'mine' | 'team'>('mine');
  const [filters, setFilters] = useState<InboxFilters>({
    state: fixedState ?? '',
    workflow: workflowId ?? '',
    collection: fixedCollection ?? '',
  });
  useEffect(() => {
    setFilters({ state: fixedState ?? '', workflow: workflowId ?? '', collection: fixedCollection ?? '' });
  }, [fixedState, workflowId, fixedCollection]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const fieldsKey = (fields ?? []).join(',');
  const [page, setPage] = useState(1);
  const [state, setState] = useState<InboxState>({ status: 'loading' });
  const [claiming, setClaiming] = useState<string | null>(null);
  const requestRef = useRef(0);
  const e = t.engine.inbox;

  const load = useCallback(async () => {
    const request = ++requestRef.current;
    setState({ status: 'loading' });
    try {
      const result = await fetchInbox({
        view,
        page,
        limit: PAGE_SIZE,
        ...(filters.state ? { state: filters.state } : {}),
        ...(filters.workflow ? { workflow_id: filters.workflow } : {}),
        ...(filters.collection ? { collection: filters.collection } : {}),
        ...(fieldsKey ? { fields: fieldsKey.split(',') } : {}),
      });
      if (request !== requestRef.current) return;
      setSelected(new Set());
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
  }, [fetchInbox, view, page, filters, fieldsKey]);

  useEffect(() => {
    void load();
  }, [load]);

  // Assignee names: one users read per page of rows, best effort (without
  // read on users the column keeps the ids).
  const assigneeKey =
    state.status === 'loaded'
      ? [...new Set(state.rows.map((r) => r.assignee).filter((a): a is string => !!a))].sort().join(',')
      : '';
  useEffect(() => {
    const ids = assigneeKey ? assigneeKey.split(',').filter((id) => !(id in userNames)) : [];
    if (ids.length === 0) return undefined;
    let cancelled = false;
    fetchUsers({ filter: { id: { _in: ids } }, limit: ids.length, fields: 'id,first_name,last_name,email' })
      .then((r) => {
        if (cancelled) return;
        setUserNames((prev) => {
          const next = { ...prev };
          for (const u of r.users) next[u.id] = shortUserLabel(u);
          return next;
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // userNames is read only to skip known ids; a change to it must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assigneeKey, fetchUsers]);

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

      {(showFilters || enableBulkReassign) && (
        <Group justify="space-between" align="flex-end">
          {showFilters ? (
            <InboxFilterBar
              value={filters}
              onChange={(next) => {
                setFilters(next);
                setPage(1);
              }}
              rows={state.status === 'loaded' ? state.rows : []}
              labels={e.filters}
            />
          ) : (
            <span />
          )}
          {enableBulkReassign && (
            <Group gap="sm">
              {selected.size > 0 && (
                <Text size="sm" c="dimmed" data-testid="workflow-inbox-selected-count">
                  {interpolate(e.bulk.selected, { count: selected.size })}
                </Text>
              )}
              <Button
                variant="default"
                leftSection={<IconUsers size={16} />}
                onClick={() => setBulkOpen(true)}
                data-testid="workflow-inbox-bulk-open"
              >
                {e.bulk.open}
              </Button>
            </Group>
          )}
        </Group>
      )}

      {enableBulkReassign && (
        <InboxBulkReassignModal
          opened={bulkOpen}
          onClose={() => setBulkOpen(false)}
          selected={[...selected]}
          filters={filters}
          labels={e.bulk}
          assign={assignInstance}
          reassign={reassignInstances}
          onDone={() => void load()}
        />
      )}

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
                    {enableBulkReassign && (
                      <Table.Th w={36}>
                        <Checkbox
                          aria-label={e.bulk.selectAll}
                          checked={state.status === 'loaded' && state.rows.length > 0 && selected.size === state.rows.length}
                          indeterminate={selected.size > 0 && state.status === 'loaded' && selected.size < state.rows.length}
                          onChange={(event) =>
                            setSelected(
                              event.currentTarget.checked && state.status === 'loaded'
                                ? new Set(state.rows.map((r) => r.id))
                                : new Set(),
                            )
                          }
                          data-testid="workflow-inbox-select-all"
                        />
                      </Table.Th>
                    )}
                    <Table.Th>{e.columns.due}</Table.Th>
                    <Table.Th>{e.columns.workflow}</Table.Th>
                    <Table.Th>{e.columns.state}</Table.Th>
                    <Table.Th>{e.columns.record}</Table.Th>
                    {(fields ?? []).map((f) => (
                      <Table.Th key={`field-${f}`}>{fieldLabels?.[f] ?? f}</Table.Th>
                    ))}
                    <Table.Th>{e.columns.assignee}</Table.Th>
                    <Table.Th>{e.columns.waiting}</Table.Th>
                    <Table.Th />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {state.status === 'loading' && (
                    <Table.Tr>
                      <Table.Td colSpan={7 + (fields?.length ?? 0) + (enableBulkReassign ? 1 : 0)}>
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
                          {enableBulkReassign && (
                            <Table.Td onClick={(event) => event.stopPropagation()}>
                              <Checkbox
                                aria-label={e.bulk.selectRow}
                                checked={selected.has(entry.id)}
                                onChange={(event) => {
                                  const on = event.currentTarget.checked;
                                  setSelected((prev) => {
                                    const next = new Set(prev);
                                    if (on) next.add(entry.id);
                                    else next.delete(entry.id);
                                    return next;
                                  });
                                }}
                                data-testid="workflow-inbox-select-row"
                              />
                            </Table.Td>
                          )}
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
                              {humanizeWorkflowKey(entry.current_state)}
                            </Badge>
                          </Table.Td>
                          <Table.Td>
                            <Text size="sm" ff="monospace">
                              {interpolate(e.record, { collection: entry.collection, id: entry.item_id })}
                            </Text>
                          </Table.Td>
                          {(fields ?? []).map((f) => (
                            <Table.Td key={`field-${f}`} data-testid={`workflow-inbox-field-${f}`}>
                              <Text size="sm">{cellText(entry.item?.[f])}</Text>
                            </Table.Td>
                          ))}
                          <Table.Td>
                            {entry.assignee ? (
                              <Badge variant="light" style={{ textTransform: 'none' }}>
                                {currentUserId && entry.assignee === currentUserId
                                  ? t.engine.instance.assignee.me
                                  : userNames[entry.assignee] ?? entry.assignee}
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

type InboxTexts = WorkflowsTranslations['engine']['inbox'];

/** Keep a set value in a picker's options even when no source lists it. */
function withValue(options: { value: string; label: string }[], value: string) {
  if (!value || options.some((o) => o.value === value)) return options;
  return [{ value, label: value }, ...options];
}

/**
 * State / workflow / collection filters, as pickers. Workflow names and
 * states come from the definitions (when readable), collections from the
 * workflow assignments (when readable); the rows seen add to both.
 */
function InboxFilterBar({
  value,
  onChange,
  rows,
  labels,
}: {
  value: InboxFilters;
  onChange: (next: InboxFilters) => void;
  rows: WorkflowInboxEntry[];
  labels: InboxTexts['filters'];
}) {
  const { fetchAllDefinitions } = useWorkflowDefinitions();
  const { fetchAssignments } = useWorkflowAssignments();
  const [known, setKnown] = useState<Record<string, string>>({});
  const [statesByWorkflow, setStatesByWorkflow] = useState<Record<string, string[]>>({});
  const [collections, setCollections] = useState<string[]>([]);
  useEffect(() => {
    let cancelled = false;
    fetchAllDefinitions()
      .then((defs) => {
        if (cancelled) return;
        setKnown((prev) => ({ ...Object.fromEntries(defs.map((d) => [d.id, d.name || d.id])), ...prev }));
        setStatesByWorkflow(
          Object.fromEntries(defs.map((d) => [d.id, (d.workflow_json?.states ?? []).map((st) => st.name)])),
        );
      })
      .catch(() => undefined); // Not readable by this user: the rows' workflows still list.
    fetchAssignments({ limit: 1000 })
      .then((r) => {
        if (!cancelled) setCollections([...new Set(r.items.map((a) => a.collection).filter(Boolean))]);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [fetchAllDefinitions, fetchAssignments]);
  useEffect(() => {
    const seen: Record<string, string> = {};
    for (const r of rows) if (r.workflow?.id) seen[r.workflow.id] = r.workflow.name || r.workflow.id;
    if (Object.keys(seen).length) setKnown((prev) => ({ ...prev, ...seen }));
  }, [rows]);
  const workflowOptions = useMemo(
    () => Object.entries(known).map(([id, name]) => ({ value: id, label: name })),
    [known],
  );
  const stateOptions = useMemo(() => {
    const names = new Set<string>();
    const lists = value.workflow ? [statesByWorkflow[value.workflow] ?? []] : Object.values(statesByWorkflow);
    for (const l of lists) for (const n of l) names.add(n);
    for (const r of rows) if (r.current_state && (!value.workflow || r.workflow?.id === value.workflow)) names.add(r.current_state);
    return withValue([...names].sort().map((n) => ({ value: n, label: n })), value.state);
  }, [statesByWorkflow, rows, value.workflow, value.state]);
  const collectionOptions = useMemo(() => {
    const names = new Set(collections);
    for (const r of rows) if (r.collection) names.add(r.collection);
    return withValue([...names].sort().map((n) => ({ value: n, label: n })), value.collection);
  }, [collections, rows, value.collection]);
  return (
    <Group gap="sm" align="flex-end" data-testid="workflow-inbox-filters">
      <Select
        size="sm"
        label={labels.state}
        placeholder={labels.any}
        data={stateOptions}
        value={value.state || null}
        onChange={(v) => onChange({ ...value, state: v ?? '' })}
        clearable
        searchable
        data-testid="workflow-inbox-filter-state"
      />
      <Select
        size="sm"
        label={labels.workflow}
        placeholder={labels.any}
        data={workflowOptions}
        value={value.workflow || null}
        onChange={(v) => onChange({ ...value, workflow: v ?? '' })}
        clearable
        searchable
        data-testid="workflow-inbox-filter-workflow"
      />
      <Select
        size="sm"
        label={labels.collection}
        placeholder={labels.any}
        data={collectionOptions}
        value={value.collection || null}
        onChange={(v) => onChange({ ...value, collection: v ?? '' })}
        clearable
        searchable
        data-testid="workflow-inbox-filter-collection"
      />
    </Group>
  );
}

/** Reassign the selected rows (one assign each) or every match of the filters (the Engine's bulk reassign). */
function InboxBulkReassignModal({
  opened,
  onClose,
  selected,
  filters,
  labels,
  assign,
  reassign,
  onDone,
}: {
  opened: boolean;
  onClose: () => void;
  selected: string[];
  filters: InboxFilters;
  labels: InboxTexts['bulk'];
  assign: (id: string, assignee: string | null) => Promise<unknown>;
  reassign: (filter: WorkflowReassignFilter, assignee: string | null) => Promise<WorkflowReassignResult>;
  onDone: () => void;
}) {
  const { fetchUsers } = useUsers();
  const [mode, setMode] = useState<'selected' | 'matching'>('selected');
  const [from, setFrom] = useState('');
  const [target, setTarget] = useState('');
  const [search, setSearch] = useState('');
  const [fromSearch, setFromSearch] = useState('');
  const [options, setOptions] = useState<{ value: string; label: string }[] | null>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (opened) setMode(selected.length > 0 ? 'selected' : 'matching');
  }, [opened, selected.length]);

  useEffect(() => {
    if (!opened) return undefined;
    const timer = setTimeout(() => {
      const term = (search || fromSearch).trim();
      fetchUsers({ search: term || undefined, limit: 25, sort: 'first_name' })
        .then((r) => setOptions(r.users.map((u) => ({ value: u.id, label: userLabel(u) }))))
        .catch(() => setOptions(null)); // No user list: type the id.
    }, search || fromSearch ? 300 : 0);
    return () => clearTimeout(timer);
  }, [opened, search, fromSearch, fetchUsers]);

  const matchFilter: WorkflowReassignFilter | null = (() => {
    const f: WorkflowReassignFilter = {};
    if (filters.state.trim()) f.state = filters.state.trim();
    if (filters.workflow.trim()) f.workflow = filters.workflow.trim();
    if (from.trim()) f.assignee = from.trim();
    return Object.keys(f).length ? f : null;
  })();
  // The Engine's bulk reassign has no collection filter: with one set,
  // "matching" would move instances outside the rows shown.
  const collectionBlocks = filters.collection.trim() !== '';

  const close = () => {
    setTarget('');
    setFrom('');
    setError(null);
    onClose();
  };

  const submit = async () => {
    const to = target.trim() || null;
    setBusy(true);
    setError(null);
    try {
      let result: WorkflowReassignResult;
      if (mode === 'selected') {
        result = { reassigned: [], unchanged: [], skipped: [] };
        for (const id of selected) {
          try {
            await assign(id, to);
            result.reassigned.push(id);
          } catch (err) {
            result.skipped.push({ id, reason: err instanceof Error ? err.message : String(err) });
          }
        }
      } else {
        if (collectionBlocks) {
          setError(labels.collectionBlocksMatching);
          return;
        }
        if (!matchFilter) {
          setError(labels.needFilter);
          return;
        }
        result = await reassign(matchFilter, to);
      }
      notifications.show({
        color: result.skipped.length ? 'yellow' : 'green',
        message: interpolate(labels.result, {
          reassigned: result.reassigned.length,
          unchanged: result.unchanged.length,
          skipped: result.skipped.length,
        }),
      });
      onDone();
      close();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : labels.failed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal opened={opened} onClose={close} title={labels.title} data-testid="workflow-inbox-bulk-modal">
      <Stack gap="sm">
        <SegmentedControl
          value={mode}
          onChange={(v) => setMode(v === 'matching' ? 'matching' : 'selected')}
          data={[
            { value: 'selected', label: `${labels.modeSelected} (${selected.length})`, disabled: selected.length === 0 },
            { value: 'matching', label: labels.modeMatching },
          ]}
          data-testid="workflow-inbox-bulk-mode"
        />
        {mode === 'matching' && (
          <>
            <Text size="sm" c="dimmed">
              {labels.matchingDescription}
            </Text>
            {collectionBlocks && (
              <Alert color="yellow" data-testid="workflow-inbox-bulk-collection-warning">
                {labels.collectionBlocksMatching}
              </Alert>
            )}
            {options ? (
              <Select
                label={labels.fromAssignee}
                data={withValue(options, from)}
                value={from || null}
                onChange={(v) => setFrom(v ?? '')}
                searchable
                searchValue={fromSearch}
                onSearchChange={setFromSearch}
                filter={({ options: o }) => o}
                clearable
                data-testid="workflow-inbox-bulk-from"
              />
            ) : (
              <TextInput
                label={labels.fromAssignee}
                value={from}
                onChange={(event) => setFrom(event.currentTarget.value)}
                data-testid="workflow-inbox-bulk-from"
              />
            )}
          </>
        )}
        {options ? (
          <Select
            label={labels.toAssignee}
            description={labels.toAssigneeDescription}
            data={withValue(options, target)}
            value={target || null}
            onChange={(v) => setTarget(v ?? '')}
            searchable
            searchValue={search}
            onSearchChange={setSearch}
            filter={({ options: o }) => o}
            clearable
            data-testid="workflow-inbox-bulk-target"
          />
        ) : (
          <TextInput
            label={labels.toAssignee}
            description={labels.toAssigneeDescription}
            value={target}
            onChange={(event) => setTarget(event.currentTarget.value)}
            data-testid="workflow-inbox-bulk-target"
          />
        )}
        {error && (
          <Alert color="red" data-testid="workflow-inbox-bulk-error">
            {error}
          </Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={close}>
            {labels.cancel}
          </Button>
          <Button
            loading={busy}
            disabled={mode === 'selected' ? selected.length === 0 : !matchFilter || collectionBlocks}
            onClick={() => void submit()}
            data-testid="workflow-inbox-bulk-submit"
          >
            {labels.submit}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

export default WorkflowInbox;
