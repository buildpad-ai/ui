/**
 * Engine cards of the instance detail: running a command through the remark
 * dialog, Claim / Release / Assign / Unassign on the assignment card, and the
 * timers card with its due status. `@buildpad/hooks` is mocked.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { WorkflowInstanceRecord } from '@buildpad/types';
import { interpolate } from '@buildpad/utils';
import { workflowsEngineDefaults as t } from '../../utils/src/i18n/namespaces/workflows-engine';
import {
  WorkflowInstanceAssigneeCard,
  WorkflowInstanceCommandsCard,
  WorkflowInstanceTimersCard,
} from '../src/WorkflowInstanceEnginePanels';

const mocks = vi.hoisted(() => ({
  fetchCommands: vi.fn(),
  transition: vi.fn(),
  claimInstance: vi.fn(),
  releaseInstance: vi.fn(),
  assignInstance: vi.fn(),
  fetchUsers: vi.fn(),
  getUser: vi.fn(),
  getRole: vi.fn(),
}));

vi.mock('@buildpad/hooks', () => ({
  useWorkflowInstances: () => ({
    fetchCommands: mocks.fetchCommands,
    transition: mocks.transition,
    claimInstance: mocks.claimInstance,
    releaseInstance: mocks.releaseInstance,
    assignInstance: mocks.assignInstance,
  }),
  useUsers: () => ({ fetchUsers: mocks.fetchUsers, getUser: mocks.getUser }),
  useRoles: () => ({ getRole: mocks.getRole }),
}));

const BASE = {
  id: 'i1',
  workflow: 'wf',
  collection: 'cases',
  item: '1',
  current_state: 'Review',
  terminated: false,
  owner_role: 'role-officer',
  owner_scope: 'north',
  assignee: null,
  assigned_at: null,
} as unknown as WorkflowInstanceRecord;

const inst = (patch: Record<string, unknown> = {}) => ({ ...BASE, ...patch }) as WorkflowInstanceRecord;
const wrap = (node: React.ReactNode) => render(<MantineProvider>{node}</MantineProvider>);

let show: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchCommands.mockResolvedValue([
    { name: 'Approve', next_state: 'Done', remark_required: false },
    { name: 'Reject', next_state: 'Draft', remark_required: true },
  ]);
  mocks.transition.mockResolvedValue({});
  mocks.claimInstance.mockResolvedValue(inst({ assignee: 'me' }));
  mocks.releaseInstance.mockResolvedValue(inst());
  mocks.assignInstance.mockResolvedValue(inst({ assignee: 'u1' }));
  mocks.getRole.mockResolvedValue(null);
  mocks.getUser.mockResolvedValue(null);
  mocks.fetchUsers.mockResolvedValue({ users: [{ id: 'u1', email: 'ann@x.test' }, { id: 'u2' }], total: 2 });
  show = vi.spyOn(notifications, 'show').mockImplementation(() => '');
});

afterEach(() => {
  show.mockRestore();
});

describe('WorkflowInstanceCommandsCard', () => {
  function renderCommands(instance = inst()) {
    const onChanged = vi.fn();
    const utils = wrap(
      <WorkflowInstanceCommandsCard instance={instance} onChanged={onChanged} t={t} cancelLabel="Cancel" />,
    );
    return { ...utils, onChanged };
  }

  const button = async (name: string) =>
    (await screen.findAllByTestId('workflow-instance-command-btn')).find((b) => b.dataset.command === name)!;

  it('runs a command with an optional remark', async () => {
    const { onChanged } = renderCommands();
    fireEvent.click(await button('Approve'));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(
      interpolate(t.instance.remarkModalTitle, { command: 'Approve', from: 'Review', to: 'Done' }),
    );
    expect(dialog).toHaveTextContent(t.instance.remarkOptionalHint);
    fireEvent.change(within(dialog).getByTestId('workflow-instance-remark'), { target: { value: 'ok' } });
    fireEvent.click(within(dialog).getByTestId('workflow-instance-remark-confirm'));
    await waitFor(() => expect(mocks.transition).toHaveBeenCalledWith('i1', 'Approve', 'ok'));
    expect(show).toHaveBeenCalledWith(
      expect.objectContaining({ message: interpolate(t.instance.transitioned, { state: 'Done' }) }),
    );
    expect(onChanged).toHaveBeenCalled();
  });

  it('asks for a required remark before running', async () => {
    renderCommands();
    fireEvent.click(await button('Reject'));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(t.instance.remarkRequiredHint);
    fireEvent.click(within(dialog).getByTestId('workflow-instance-remark-confirm'));
    expect(await within(dialog).findByText(t.instance.remarkMissing)).toBeInTheDocument();
    expect(mocks.transition).not.toHaveBeenCalled();
    fireEvent.change(within(dialog).getByTestId('workflow-instance-remark'), { target: { value: 'why' } });
    expect(within(dialog).queryByText(t.instance.remarkMissing)).not.toBeInTheDocument();
  });

  it('reports a failed transition, then closes on cancel', async () => {
    mocks.transition.mockRejectedValueOnce(new Error('gate closed')).mockRejectedValueOnce(null);
    const { onChanged } = renderCommands();
    fireEvent.click(await button('Approve'));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByTestId('workflow-instance-remark-confirm'));
    await waitFor(() =>
      expect(show).toHaveBeenCalledWith(
        expect.objectContaining({ title: t.instance.transitionFailed, message: 'gate closed', color: 'red' }),
      ),
    );
    fireEvent.click(within(dialog).getByTestId('workflow-instance-remark-confirm'));
    await waitFor(() =>
      expect(show).toHaveBeenLastCalledWith(expect.objectContaining({ message: t.instance.transitionFailed })),
    );
    expect(onChanged).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('says when there is nothing to do', async () => {
    mocks.fetchCommands.mockResolvedValue([]);
    renderCommands();
    expect(await screen.findByTestId('workflow-instance-commands-empty')).toBeInTheDocument();
  });

  it('shows a failed load', async () => {
    mocks.fetchCommands.mockRejectedValue(new Error('down'));
    renderCommands();
    expect(await screen.findByTestId('workflow-instance-commands-error')).toHaveTextContent('down');
  });

  it('is hidden for a finished instance', () => {
    renderCommands(inst({ terminated: true }));
    expect(screen.queryByTestId('workflow-instance-commands')).not.toBeInTheDocument();
  });
});

describe('WorkflowInstanceAssigneeCard', () => {
  function renderAssignee(instance = inst(), currentUserId: string | null = 'me') {
    const onChanged = vi.fn();
    const utils = wrap(
      <WorkflowInstanceAssigneeCard
        instance={instance}
        currentUserId={currentUserId}
        onChanged={onChanged}
        t={t}
        cancelLabel="Cancel"
        emptyValue="-"
      />,
    );
    return { ...utils, onChanged };
  }

  it('claims an unassigned instance', async () => {
    const { onChanged } = renderAssignee();
    expect(screen.getByTestId('workflow-instance-assignee-value')).toHaveTextContent(t.instance.assignee.unassigned);
    // A role without a name is not shown by its raw id
    expect(await screen.findByTestId('workflow-instance-owner-role')).toHaveTextContent(t.instance.assignee.owningRoleUnknown);
    fireEvent.click(screen.getByTestId('workflow-instance-claim-btn'));
    await waitFor(() => expect(mocks.claimInstance).toHaveBeenCalledWith('i1'));
    expect(show).toHaveBeenCalledWith(expect.objectContaining({ message: t.instance.assignee.claimed }));
    expect(onChanged).toHaveBeenCalledWith(expect.objectContaining({ assignee: 'me' }));
  });

  it('releases my own instance', async () => {
    const { onChanged } = renderAssignee(inst({ assignee: 'me', assigned_at: '2026-12-01T00:00:00Z' }));
    expect(screen.getByTestId('workflow-instance-assignee-value')).toHaveTextContent(t.instance.assignee.me);
    expect(screen.queryByTestId('workflow-instance-claim-btn')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('workflow-instance-release-btn'));
    await waitFor(() => expect(mocks.releaseInstance).toHaveBeenCalledWith('i1'));
    expect(show).toHaveBeenCalledWith(expect.objectContaining({ message: t.instance.assignee.released }));
    expect(onChanged).toHaveBeenCalled();
  });

  it('reports a failed action', async () => {
    mocks.claimInstance.mockRejectedValueOnce(new Error('taken')).mockRejectedValueOnce({});
    renderAssignee();
    fireEvent.click(screen.getByTestId('workflow-instance-claim-btn'));
    await waitFor(() =>
      expect(show).toHaveBeenCalledWith(expect.objectContaining({ title: t.instance.assignee.failed, message: 'taken' })),
    );
    fireEvent.click(screen.getByTestId('workflow-instance-claim-btn'));
    await waitFor(() =>
      expect(show).toHaveBeenLastCalledWith(expect.objectContaining({ message: t.instance.assignee.failed })),
    );
  });

  it('assigns a listed member', async () => {
    const { onChanged } = renderAssignee();
    fireEvent.click(screen.getByTestId('workflow-instance-assign-btn'));
    const dialog = await screen.findByRole('dialog');
    const confirm = within(dialog).getByTestId('workflow-instance-assign-confirm');
    expect(confirm).toBeDisabled();
    expect(within(dialog).getByTestId('workflow-instance-unassign-btn')).toBeDisabled();
    await waitFor(() => expect(mocks.fetchUsers).toHaveBeenCalled());
    fireEvent.click(within(dialog).getByTestId('workflow-instance-assign-target'));
    fireEvent.click(await screen.findByRole('option', { name: 'ann@x.test', hidden: true }));
    expect(screen.getByRole('option', { name: 'u2', hidden: true })).toBeInTheDocument();
    fireEvent.click(confirm);
    await waitFor(() => expect(mocks.assignInstance).toHaveBeenCalledWith('i1', 'u1'));
    expect(show).toHaveBeenCalledWith(expect.objectContaining({ message: t.instance.assignee.assigned }));
    expect(onChanged).toHaveBeenCalled();
  });

  it('unassigns, keeping the current assignee choosable by name', async () => {
    mocks.getUser.mockResolvedValue({ id: 'u9', first_name: 'Zed', last_name: null, email: null });
    renderAssignee(inst({ assignee: 'u9' }), null);
    await waitFor(() =>
      expect(screen.getByTestId('workflow-instance-assignee-value')).toHaveTextContent('Zed (u9)'),
    );
    // No current user: nothing is "mine", so no Release
    expect(screen.queryByTestId('workflow-instance-release-btn')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('workflow-instance-assign-btn'));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(within(dialog).getByTestId('workflow-instance-assign-target')).toHaveValue('Zed (u9)'));
    fireEvent.click(within(dialog).getByTestId('workflow-instance-unassign-btn'));
    await waitFor(() => expect(mocks.assignInstance).toHaveBeenCalledWith('i1', null));
  });

  it('takes a pasted user id when the users cannot be read', async () => {
    mocks.fetchUsers.mockRejectedValue(new Error('no'));
    renderAssignee();
    fireEvent.click(screen.getByTestId('workflow-instance-assign-btn'));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(t.instance.assignee.usersUnavailable)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByTestId('workflow-instance-assign-target'), { target: { value: ' u7 ' } });
    fireEvent.click(within(dialog).getByTestId('workflow-instance-assign-confirm'));
    await waitFor(() => expect(mocks.assignInstance).toHaveBeenCalledWith('i1', 'u7'));
  });

  it('closes the assign dialog on cancel', async () => {
    renderAssignee();
    fireEvent.click(screen.getByTestId('workflow-instance-assign-btn'));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('names the root and any-scope owners', () => {
    const { unmount } = renderAssignee(inst({ owner_scope: '' }));
    expect(screen.getByTestId('workflow-instance-owner-scope')).toHaveTextContent(t.instance.assignee.root);
    unmount();
    renderAssignee(inst({ owner_scope: null }));
    expect(screen.getByTestId('workflow-instance-owner-scope')).toHaveTextContent(t.instance.assignee.anyScope);
  });

  it('says when the state has no owning team, and offers no actions', () => {
    renderAssignee(inst({ owner_role: null }));
    expect(screen.getByTestId('workflow-instance-no-team')).toBeInTheDocument();
    expect(screen.queryByTestId('workflow-instance-assign-btn')).not.toBeInTheDocument();
  });

  it('offers no actions on a finished instance', () => {
    renderAssignee(inst({ terminated: true }));
    expect(screen.queryByTestId('workflow-instance-assign-btn')).not.toBeInTheDocument();
  });

  it('ignores a role lookup that fails', async () => {
    mocks.getRole.mockRejectedValue(new Error('x'));
    mocks.getUser.mockRejectedValue(new Error('y'));
    renderAssignee(inst({ assignee: 'u5' }));
    await waitFor(() => expect(mocks.getRole).toHaveBeenCalled());
    expect(screen.getByTestId('workflow-instance-owner-role')).toHaveTextContent(t.instance.assignee.owningRoleUnknown);
    expect(screen.getByTestId('workflow-instance-assignee-value')).toHaveTextContent('u5');
  });
});

describe('WorkflowInstanceTimersCard', () => {
  const DAY = 24 * 60 * 60 * 1000;
  const renderTimers = (instance: WorkflowInstanceRecord) =>
    wrap(<WorkflowInstanceTimersCard instance={instance} t={t} emptyValue="-" />);

  it('says when the state has no timers', () => {
    renderTimers(inst());
    expect(screen.getByTestId('workflow-instance-timers-none')).toBeInTheDocument();
    expect(screen.queryByTestId('workflow-instance-due-status')).not.toBeInTheDocument();
  });

  it('shows an overdue instance with its inactivity point', () => {
    renderTimers(
      inst({ due_at: new Date(Date.now() - DAY).toISOString(), inactive_at: new Date(Date.now() + DAY).toISOString() }),
    );
    expect(screen.getByTestId('workflow-instance-due-status')).toHaveTextContent(t.instance.timers.status.overdue);
    expect(screen.getByTestId('workflow-instance-next-reminder')).toHaveTextContent('-');
    expect(screen.getByTestId('workflow-instance-inactive-at')).toBeInTheDocument();
  });

  it('shows an instance on track without an inactivity point', () => {
    renderTimers(inst({ due_at: new Date(Date.now() + 5 * DAY).toISOString() }));
    expect(screen.getByTestId('workflow-instance-due-status')).toHaveTextContent(t.instance.timers.status.onTrack);
    expect(screen.queryByTestId('workflow-instance-inactive-at')).not.toBeInTheDocument();
  });

  it('shows a reminder without a due date', () => {
    renderTimers(inst({ next_reminder_at: new Date(Date.now() + DAY).toISOString() }));
    expect(screen.getByTestId('workflow-instance-due-at')).toHaveTextContent('-');
  });
});
