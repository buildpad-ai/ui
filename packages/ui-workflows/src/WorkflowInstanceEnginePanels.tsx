'use client';

/**
 * Engine-only cards of the workflow instance detail:
 *
 * - `WorkflowInstanceCommandsCard` — the commands the caller may run now
 *   (GET /api/workflow-instances/:id/commands, the transition's own gate),
 *   each a button that opens the remark dialog and runs the transition.
 * - `WorkflowInstanceAssigneeCard` — the current state's owning team and the
 *   instance assignee, with Claim / Release / Assign.
 * - `WorkflowInstanceTimersCard` — due date, next reminder and inactivity
 *   point stored on the instance, with its due status.
 *
 * Each card calls `onChanged` after a write so the page reloads the instance
 * and its history (every change is a history row).
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Grid,
  Group,
  Loader,
  Modal,
  Paper,
  Select,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconClock, IconPlayerPlay, IconUserCheck } from '@tabler/icons-react';
import { useRoles, useUsers, useWorkflowInstances } from '@buildpad/hooks';
import { apiRequest, createItemsService, useBuildpadI18n } from '@buildpad/services';
import type { WorkflowAvailableCommand, WorkflowInstanceRecord } from '@buildpad/types';
import { humanizeWorkflowKey, formatLocalDateTime, interpolate, workflowDueStatus, type WorkflowsEngineTranslations } from '@buildpad/utils';

const DUE_COLORS = { onTrack: 'green', dueSoon: 'orange', overdue: 'red' } as const;

const Labelled: React.FC<{ label: string; children: React.ReactNode; 'data-testid'?: string }> = ({
  label,
  children,
  'data-testid': testId,
}) => (
  <Grid.Col span={{ base: 12, sm: 6 }}>
    <Stack gap={4} align="flex-start" data-testid={testId}>
      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>
        {label}
      </Text>
      {children}
    </Stack>
  </Grid.Col>
);

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

// ============================================================================
// Commands for me + remark dialog
// ============================================================================


/** Scope item ids in a node URI: each segment is `<scopeTypeId>:<scopeItemId>`. */
function scopeItemIds(uri: string): string[] {
  return uri
    .split('/')
    .filter(Boolean)
    .map((segment) => segment.split(':')[1] ?? segment);
}

/**
 * Resolve a scope node URI to its path of names ("Region › Team A") from
 * daas_scope_items. Returns null while loading or when names are unreadable,
 * so callers fall back to the raw URI.
 */
function useScopeNodeLabel(uri: string | null | undefined): string | null {
  const [label, setLabel] = useState<string | null>(null);
  useEffect(() => {
    setLabel(null);
    if (!uri) return undefined;
    const ids = scopeItemIds(uri);
    if (ids.length === 0) return undefined;
    let cancelled = false;
    type Row = { id: string; name?: string | null };
    // GET /api/scope/available answers for any signed-in user (officers
    // cannot read daas_scope_items); the items read is the fallback.
    apiRequest<{ data?: Row[] }>('/api/scope/available')
      .then((res) => res?.data ?? [])
      .catch(() => [] as Row[])
      .then(async (rows) => {
        if (ids.every((id) => rows.some((r) => r.id === id && r.name))) return rows;
        const res = await createItemsService('daas_scope_items').readByQuery({
          fields: ['id', 'name'],
          filter: { id: { _in: ids } },
          limit: ids.length,
        });
        return ((res as { data?: Row[] }).data ?? []);
      })
      .then((rows) => {
        if (cancelled) return;
        const names = new Map(rows.map((r) => [r.id, r.name]));
        if (!ids.every((id) => names.get(id))) return;
        setLabel(ids.map((id) => names.get(id)).join(' \u203a '));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [uri]);
  return label;
}

export interface WorkflowInstanceCommandsCardProps {
  instance: WorkflowInstanceRecord;
  onChanged: () => void;
  t: WorkflowsEngineTranslations;
  cancelLabel: string;
}

export const WorkflowInstanceCommandsCard: React.FC<WorkflowInstanceCommandsCardProps> = ({
  instance,
  onChanged,
  t,
  cancelLabel,
}) => {
  const { fetchCommands, transition } = useWorkflowInstances();
  const [commands, setCommands] = useState<WorkflowAvailableCommand[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [chosen, setChosen] = useState<WorkflowAvailableCommand | null>(null);
  const [remark, setRemark] = useState('');
  const [remarkError, setRemarkError] = useState<string | undefined>(undefined);
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    setLoadError(null);
    setCommands(null);
    try {
      setCommands(await fetchCommands(instance.id));
    } catch (err) {
      setCommands([]);
      setLoadError(errorMessage(err, ''));
    }
  }, [fetchCommands, instance.id]);

  // Reloaded whenever the instance moves (its state or its last update)
  useEffect(() => {
    void load();
  }, [load, instance.current_state, instance.date_updated, instance.assignee]);

  const open = (command: WorkflowAvailableCommand) => {
    setChosen(command);
    setRemark('');
    setRemarkError(undefined);
  };

  const run = async () => {
    if (!chosen) return;
    if (chosen.remark_required && !remark.trim()) {
      setRemarkError(t.instance.remarkMissing);
      return;
    }
    setRunning(true);
    try {
      await transition(instance.id, chosen.name, remark);
      notifications.show({
        message: interpolate(t.instance.transitioned, { state: chosen.next_state }),
        color: 'green',
      });
      setChosen(null);
      onChanged();
    } catch (err) {
      notifications.show({
        title: t.instance.transitionFailed,
        message: errorMessage(err, t.instance.transitionFailed),
        color: 'red',
      });
    } finally {
      setRunning(false);
    }
  };

  if (instance.terminated) return null;

  return (
    <Paper shadow="xs" radius="md" p="xl" withBorder data-testid="workflow-instance-commands">
      <Stack gap="sm">
        <Group gap="xs">
          <IconPlayerPlay size={20} />
          <Title order={4}>{t.instance.commandsTitle}</Title>
        </Group>
        {commands === null ? (
          <Group justify="center" py="sm">
            <Loader size="sm" />
          </Group>
        ) : loadError ? (
          <Text size="sm" c="red" data-testid="workflow-instance-commands-error">
            {interpolate(t.instance.commandsError, { error: loadError })}
          </Text>
        ) : commands.length === 0 ? (
          <Text size="sm" c="dimmed" data-testid="workflow-instance-commands-empty">
            {t.instance.commandsEmpty}
          </Text>
        ) : (
          <Group gap="sm">
            {commands.map((command) => (
              <Button
                key={command.name}
                variant="light"
                onClick={() => open(command)}
                data-testid="workflow-instance-command-btn"
                data-command={command.name}
              >
                {humanizeWorkflowKey(command.name)}
              </Button>
            ))}
          </Group>
        )}
      </Stack>

      <Modal
        opened={chosen !== null}
        onClose={() => setChosen(null)}
        title={
          chosen
            ? interpolate(t.instance.remarkModalTitle, {
                command: chosen.name,
                from: instance.current_state,
                to: chosen.next_state,
              })
            : ''
        }
        data-testid="workflow-instance-remark-modal"
      >
        <Stack gap="md">
          <Textarea
            label={t.instance.remarkLabel}
            description={chosen?.remark_required ? t.instance.remarkRequiredHint : t.instance.remarkOptionalHint}
            placeholder={t.instance.remarkPlaceholder}
            value={remark}
            onChange={(e) => {
              setRemark(e.currentTarget.value);
              setRemarkError(undefined);
            }}
            error={remarkError}
            required={chosen?.remark_required}
            maxLength={4000}
            minRows={3}
            autosize
            data-autofocus
            data-testid="workflow-instance-remark"
          />
          <Group justify="flex-end">
            <Button variant="light" onClick={() => setChosen(null)}>
              {cancelLabel}
            </Button>
            <Button onClick={() => void run()} loading={running} data-testid="workflow-instance-remark-confirm">
              {t.instance.confirm}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Paper>
  );
};

// ============================================================================
// Assignment (owning team + instance assignee)
// ============================================================================

export interface WorkflowInstanceAssigneeCardProps {
  instance: WorkflowInstanceRecord;
  /** The signed-in user's id, to tell "you" and to offer Release */
  currentUserId?: string | null;
  onChanged: (instance: WorkflowInstanceRecord) => void;
  t: WorkflowsEngineTranslations;
  cancelLabel: string;
  emptyValue: string;
}

/** Users offered per search in the Assign picker. */
const ASSIGNEE_PAGE_SIZE = 50;

function userLabel(user: { id: string; first_name?: string | null; last_name?: string | null; email?: string | null }): string {
  const name = [user.first_name, user.last_name].filter(Boolean).join(' ');
  return name ? `${name} (${user.email ?? user.id})` : user.email || user.id;
}

/** Keep the chosen user in the list while another search is shown. */
function withSelected(
  options: { value: string; label: string }[],
  selected: string,
  names: Record<string, string>,
): { value: string; label: string }[] {
  if (!selected || options.some((o) => o.value === selected)) return options;
  return [{ value: selected, label: names[selected] ?? selected }, ...options];
}

export const WorkflowInstanceAssigneeCard: React.FC<WorkflowInstanceAssigneeCardProps> = ({
  instance,
  currentUserId,
  onChanged,
  t,
  cancelLabel,
  emptyValue,
}) => {
  const { claimInstance, releaseInstance, assignInstance } = useWorkflowInstances();
  const { fetchUsers, getUser } = useUsers();
  const { getRole } = useRoles();
  const { locale } = useBuildpadI18n();
  const formatDateTime = (value: string | null | undefined) => formatLocalDateTime(value, locale);
  const [pending, setPending] = useState<'claim' | 'release' | 'assign' | null>(null);
  const [assignOpened, setAssignOpened] = useState(false);
  const [target, setTarget] = useState('');
  const [userOptions, setUserOptions] = useState<{ value: string; label: string }[] | null>(null);
  const [role, setRole] = useState<{ id: string; name: string | null } | null>(null);
  const [userNames, setUserNames] = useState<Record<string, string>>({});
  const [userSearch, setUserSearch] = useState('');

  const ownerRole = instance.owner_role ?? null;

  // The owning role by id (not the first page of every role).
  useEffect(() => {
    let cancelled = false;
    if (!ownerRole) return undefined;
    getRole(ownerRole)
      .then((found) => {
        if (!cancelled) setRole({ id: ownerRole, name: found?.name ?? null });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [ownerRole, getRole]);

  // Members of the owning role only, searched on the server, so a member past
  // any first page can still be picked. Holding the role at the instance's
  // scope is still checked by the Engine when the assignment is made.
  const loadUsers = useCallback(
    async (search: string) => {
      if (!ownerRole) {
        setUserOptions([]);
        return;
      }
      try {
        const result = await fetchUsers({
          role: ownerRole,
          search: search.trim() || undefined,
          limit: ASSIGNEE_PAGE_SIZE,
          sort: 'first_name',
        });
        const options = result.users.map((user) => ({ value: user.id, label: userLabel(user) }));
        setUserOptions(options);
        setUserNames((prev) => ({ ...prev, ...Object.fromEntries(options.map((o) => [o.value, o.label])) }));
      } catch {
        setUserOptions(null);
      }
    },
    [fetchUsers, ownerRole],
  );

  useEffect(() => {
    if (!assignOpened) return undefined;
    const timer = setTimeout(() => void loadUsers(userSearch), userSearch ? 300 : 0);
    return () => clearTimeout(timer);
  }, [assignOpened, userSearch, loadUsers]);

  // Name the current assignee even when it is not among the users listed.
  const assigneeId = instance.assignee ?? null;
  useEffect(() => {
    let cancelled = false;
    if (!assigneeId || userNames[assigneeId]) return undefined;
    getUser(assigneeId, { fields: 'id,first_name,last_name,email' })
      .then((user) => {
        if (!cancelled && user) setUserNames((prev) => ({ ...prev, [assigneeId]: userLabel(user) }));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
    // userNames is read, not watched: a fetched name must not refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assigneeId, getUser]);

  const act = async (kind: 'claim' | 'release' | 'assign', assignee?: string | null) => {
    setPending(kind);
    try {
      let updated: WorkflowInstanceRecord;
      if (kind === 'claim') updated = await claimInstance(instance.id);
      else if (kind === 'release') updated = await releaseInstance(instance.id);
      else updated = await assignInstance(instance.id, assignee ?? null);
      notifications.show({
        message:
          kind === 'claim' ? t.instance.assignee.claimed : kind === 'release' ? t.instance.assignee.released : t.instance.assignee.assigned,
        color: 'green',
      });
      setAssignOpened(false);
      onChanged(updated);
    } catch (err) {
      notifications.show({
        title: t.instance.assignee.failed,
        message: errorMessage(err, t.instance.assignee.failed),
        color: 'red',
      });
    } finally {
      setPending(null);
    }
  };

  const describeUser = (id: string | null | undefined) => {
    if (!id) return t.instance.assignee.unassigned;
    if (currentUserId && id === currentUserId) return t.instance.assignee.me;
    return userNames[id] ?? id;
  };

  const scope =
    instance.owner_scope === null || instance.owner_scope === undefined
      ? t.instance.assignee.anyScope
      : instance.owner_scope === ''
        ? t.instance.assignee.root
        : instance.owner_scope;

  const scopeLabel = useScopeNodeLabel(instance.owner_scope);
  const live = !instance.terminated;
  const mine = Boolean(currentUserId && instance.assignee === currentUserId);

  return (
    <Paper shadow="xs" radius="md" p="xl" withBorder data-testid="workflow-instance-assignee">
      <Stack gap="sm">
        <Group justify="space-between">
          <Group gap="xs">
            <IconUserCheck size={20} />
            <Title order={4}>{t.instance.assignee.title}</Title>
          </Group>
          {live && ownerRole && (
            <Group gap="xs">
              {!instance.assignee && (
                <Button
                  size="xs"
                  onClick={() => void act('claim')}
                  loading={pending === 'claim'}
                  data-testid="workflow-instance-claim-btn"
                >
                  {t.instance.assignee.claim}
                </Button>
              )}
              {mine && (
                <Button
                  size="xs"
                  variant="light"
                  onClick={() => void act('release')}
                  loading={pending === 'release'}
                  data-testid="workflow-instance-release-btn"
                >
                  {t.instance.assignee.release}
                </Button>
              )}
              <Button
                size="xs"
                variant="default"
                onClick={() => {
                  setTarget(instance.assignee ?? '');
                  setAssignOpened(true);
                }}
                data-testid="workflow-instance-assign-btn"
              >
                {t.instance.assignee.assign}
              </Button>
            </Group>
          )}
        </Group>

        {!ownerRole ? (
          <Text size="sm" c="dimmed" data-testid="workflow-instance-no-team">
            {t.instance.assignee.noTeam}
          </Text>
        ) : (
          <Grid>
            <Labelled label={t.instance.assignee.owningRole} data-testid="workflow-instance-owner-role">
              <Text size="sm">{(role?.id === ownerRole ? role.name : null) || t.instance.assignee.owningRoleUnknown}</Text>
            </Labelled>
            <Labelled label={t.instance.assignee.owningScope} data-testid="workflow-instance-owner-scope">
              {scopeLabel ? (
                <Text size="sm" title={instance.owner_scope ?? undefined}>
                  {scopeLabel}
                </Text>
              ) : (
                <Text size="sm" ff="monospace">
                  {scope}
                </Text>
              )}
            </Labelled>
            <Labelled label={t.instance.assignee.assignee} data-testid="workflow-instance-assignee-value">
              <Badge variant="light" color={instance.assignee ? 'blue' : 'gray'} style={{ textTransform: 'none' }}>
                {describeUser(instance.assignee)}
              </Badge>
            </Labelled>
            <Labelled label={t.instance.assignee.assignedAt}>
              <Text size="sm">{formatDateTime(instance.assigned_at) || emptyValue}</Text>
            </Labelled>
          </Grid>
        )}
      </Stack>

      <Modal
        opened={assignOpened}
        onClose={() => setAssignOpened(false)}
        title={t.instance.assignee.assignTitle}
        data-testid="workflow-instance-assign-modal"
      >
        <Stack gap="md">
          {userOptions ? (
            <Select
              label={t.instance.assignee.assignTo}
              description={t.instance.assignee.assignToDescription}
              placeholder={t.instance.assignee.assignToPlaceholder}
              data={withSelected(userOptions, target, userNames)}
              value={target || null}
              onChange={(value) => setTarget(value ?? '')}
              searchable
              searchValue={userSearch}
              onSearchChange={setUserSearch}
              filter={({ options }) => options}
              clearable
              data-testid="workflow-instance-assign-target"
            />
          ) : (
            <TextInput
              label={t.instance.assignee.assignTo}
              description={t.instance.assignee.usersUnavailable}
              value={target}
              onChange={(e) => setTarget(e.currentTarget.value)}
              data-testid="workflow-instance-assign-target"
            />
          )}
          <Group justify="space-between">
            <Button
              variant="subtle"
              color="red"
              onClick={() => void act('assign', null)}
              disabled={!instance.assignee}
              loading={pending === 'assign' && !target}
              data-testid="workflow-instance-unassign-btn"
            >
              {t.instance.assignee.unassign}
            </Button>
            <Group gap="xs">
              <Button variant="light" onClick={() => setAssignOpened(false)}>
                {cancelLabel}
              </Button>
              <Button
                onClick={() => void act('assign', target.trim() || null)}
                disabled={!target.trim()}
                loading={pending === 'assign' && Boolean(target)}
                data-testid="workflow-instance-assign-confirm"
              >
                {t.instance.assignee.assign}
              </Button>
            </Group>
          </Group>
        </Stack>
      </Modal>
    </Paper>
  );
};

// ============================================================================
// Timers
// ============================================================================

export interface WorkflowInstanceTimersCardProps {
  instance: WorkflowInstanceRecord;
  t: WorkflowsEngineTranslations;
  emptyValue: string;
}

export const WorkflowInstanceTimersCard: React.FC<WorkflowInstanceTimersCardProps> = ({
  instance,
  t,
  emptyValue,
}) => {
  const { locale } = useBuildpadI18n();
  const formatDateTime = (value: string | null | undefined) => formatLocalDateTime(value, locale);
  const status = workflowDueStatus(instance);
  const hasTimers = Boolean(instance.due_at || instance.next_reminder_at || instance.inactive_at);

  return (
    <Paper shadow="xs" radius="md" p="xl" withBorder data-testid="workflow-instance-timers">
      <Stack gap="sm">
        <Group justify="space-between">
          <Group gap="xs">
            <IconClock size={20} />
            <Title order={4}>{t.instance.timers.title}</Title>
          </Group>
          {status !== 'none' && (
            <Badge color={DUE_COLORS[status]} variant="light" data-testid="workflow-instance-due-status">
              {t.instance.timers.status[status]}
            </Badge>
          )}
        </Group>
        {!hasTimers ? (
          <Text size="sm" c="dimmed" data-testid="workflow-instance-timers-none">
            {t.instance.timers.none}
          </Text>
        ) : (
          <Grid>
            <Labelled label={t.instance.timers.dueAt} data-testid="workflow-instance-due-at">
              <Text size="sm">{formatDateTime(instance.due_at) || emptyValue}</Text>
            </Labelled>
            <Labelled label={t.instance.timers.nextReminderAt} data-testid="workflow-instance-next-reminder">
              <Text size="sm">{formatDateTime(instance.next_reminder_at) || emptyValue}</Text>
            </Labelled>
            {instance.inactive_at && (
              <Labelled label={t.instance.timers.inactiveAt} data-testid="workflow-instance-inactive-at">
                <Text size="sm">{formatDateTime(instance.inactive_at)}</Text>
              </Labelled>
            )}
          </Grid>
        )}
      </Stack>
    </Paper>
  );
};
