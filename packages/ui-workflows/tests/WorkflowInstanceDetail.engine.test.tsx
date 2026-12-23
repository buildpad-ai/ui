/**
 * WorkflowInstanceDetail with `engineFeatures`: the definition version field,
 * the Engine cards (a command run reloads the instance), and the history's
 * assignment rows and remarks. `@buildpad/hooks` is mocked.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { WorkflowHistoryRecord } from '@buildpad/types';
import { WorkflowInstanceDetail } from '../src/WorkflowInstanceDetail';
import { mockHistory, mockInstance } from '../src/_fixtures';

const mocks = vi.hoisted(() => ({
  getInstance: vi.fn(),
  fetchInstanceHistory: vi.fn(),
  fetchCommands: vi.fn(),
  transition: vi.fn(),
  claimInstance: vi.fn(),
}));

vi.mock('@buildpad/hooks', async () => {
  const request = await import('../../hooks/src/daasRequest');
  return {
    DaaSRequestError: request.DaaSRequestError,
    useWorkflowInstances: () => ({
      getInstance: mocks.getInstance,
      fetchInstanceHistory: mocks.fetchInstanceHistory,
      fetchCommands: mocks.fetchCommands,
      transition: mocks.transition,
      claimInstance: mocks.claimInstance,
      releaseInstance: vi.fn(),
      assignInstance: vi.fn(),
    }),
    usePermissions: () => ({ canPerform: () => true, isAdmin: true, loading: false }),
    useUsers: () => ({ fetchUsers: async () => ({ users: [], total: 0 }), getUser: async () => null }),
    useRoles: () => ({ getRole: async () => null }),
  };
});

const history = [
  ...mockHistory.map((r) => ({ ...r, remark: 'looks good' })),
  { ...mockHistory[0], id: 'h-claim', kind: 'claim', assignee_from: null, assignee_to: 'u1', remark: null },
  { ...mockHistory[0], id: 'h-weird', kind: 'mystery', command: 'odd', assignee_from: 'u1', assignee_to: '' },
] as unknown as WorkflowHistoryRecord[];

function renderDetail() {
  return render(
    <MantineProvider>
      <WorkflowInstanceDetail id={mockInstance.id} onBack={vi.fn()} engineFeatures currentUserId="u1" />
    </MantineProvider>,
  );
}

let show: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  mocks.getInstance.mockReset().mockResolvedValue({ ...mockInstance, owner_role: 'r1', definition_version: 3 });
  mocks.fetchInstanceHistory.mockReset().mockResolvedValue(history);
  mocks.fetchCommands.mockReset().mockResolvedValue([{ name: 'Approve', next_state: 'Done', remark_required: false }]);
  mocks.transition.mockReset().mockResolvedValue({});
  mocks.claimInstance.mockReset().mockResolvedValue({ ...mockInstance, assignee: 'u1' });
  show = vi.spyOn(notifications, 'show').mockImplementation(() => '');
});

afterEach(() => {
  show.mockRestore();
});

describe('WorkflowInstanceDetail with the Engine features', () => {
  it('shows the definition version, the Engine cards and the history remarks', async () => {
    renderDetail();
    expect(await screen.findByTestId('workflow-instance-detail-definition-version')).toHaveTextContent('v3');
    expect(screen.getByTestId('workflow-instance-commands')).toBeInTheDocument();
    expect(screen.getByTestId('workflow-instance-assignee')).toBeInTheDocument();
    expect(screen.getByTestId('workflow-instance-timers')).toBeInTheDocument();

    const rows = await screen.findAllByTestId('workflow-instance-detail-history-row');
    expect(rows).toHaveLength(history.length);
    expect(within(rows[0]).getByTestId('workflow-instance-detail-history-remark')).toHaveTextContent('looks good');
    const claim = rows[history.length - 2];
    expect(claim).toHaveTextContent('Claimed');
    expect(within(claim).getByTestId('workflow-instance-detail-history-assignee')).toHaveTextContent('Nobody → u1');
    expect(within(claim).getByTestId('workflow-instance-detail-history-remark')).toHaveTextContent('—');
    const weird = rows[history.length - 1];
    expect(weird).toHaveTextContent(/odd/i);
    expect(within(weird).getByTestId('workflow-instance-detail-history-assignee')).toHaveTextContent('u1 → Nobody');
  });

  it('names an unversioned instance as live', async () => {
    mocks.getInstance.mockResolvedValue({ ...mockInstance, definition_version: null });
    renderDetail();
    expect(await screen.findByTestId('workflow-instance-detail-definition-version')).toHaveTextContent(
      'Live (unversioned)',
    );
  });

  it('reloads the instance after a command runs', async () => {
    renderDetail();
    fireEvent.click(await screen.findByTestId('workflow-instance-command-btn'));
    fireEvent.click(await screen.findByTestId('workflow-instance-remark-confirm'));
    await waitFor(() => expect(mocks.transition).toHaveBeenCalled());
    await waitFor(() => expect(mocks.getInstance).toHaveBeenCalledTimes(2));
  });

  it('reloads the instance after a claim', async () => {
    renderDetail();
    fireEvent.click(await screen.findByTestId('workflow-instance-claim-btn'));
    await waitFor(() => expect(mocks.claimInstance).toHaveBeenCalled());
    await waitFor(() => expect(mocks.getInstance).toHaveBeenCalledTimes(2));
  });
});
