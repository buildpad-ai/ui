/**
 * WorkflowInstanceAssigneeCard: the Assign picker offers members of the
 * instance's owning role only, searched on the server (so a member past any
 * first page can be picked), and the owning role is named by id.
 * `@buildpad/hooks` is mocked.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { WorkflowInstanceRecord } from '@buildpad/types';
import { workflowsEngineDefaults } from '../../utils/src/i18n/namespaces/workflows-engine';
import { WorkflowInstanceAssigneeCard } from '../src/WorkflowInstanceEnginePanels';

const mocks = vi.hoisted(() => ({
  fetchUsers: vi.fn(),
  getUser: vi.fn(),
  getRole: vi.fn(),
  fetchRoles: vi.fn(),
}));

vi.mock('@buildpad/hooks', () => ({
  useUsers: () => ({ fetchUsers: mocks.fetchUsers, getUser: mocks.getUser }),
  useRoles: () => ({ getRole: mocks.getRole, fetchRoles: mocks.fetchRoles }),
  useWorkflowInstances: () => ({
    claimInstance: vi.fn(),
    releaseInstance: vi.fn(),
    assignInstance: vi.fn(),
  }),
}));

const INSTANCE = {
  id: 'i1',
  workflow: 'wf',
  collection: 'cases',
  item: '1',
  current_state: 'Review',
  terminated: false,
  owner_role: 'role-officer',
  owner_scope: 'north',
  assignee: 'u-far',
} as unknown as WorkflowInstanceRecord;

function renderCard() {
  return render(
    <MantineProvider>
      <WorkflowInstanceAssigneeCard
        instance={INSTANCE}
        currentUserId="me"
        onChanged={vi.fn()}
        t={workflowsEngineDefaults}
        cancelLabel="Cancel"
        emptyValue="-"
      />
    </MantineProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getRole.mockResolvedValue({ id: 'role-officer', name: 'Case officer' });
  mocks.getUser.mockResolvedValue({ id: 'u-far', first_name: 'Far', last_name: 'Member', email: 'far@x.test' });
  mocks.fetchUsers.mockResolvedValue({
    users: [{ id: 'u1', first_name: 'Ann', last_name: 'Lee', email: 'ann@x.test' }],
    total: 1,
    totalPages: 1,
  });
});

describe('WorkflowInstanceAssigneeCard', () => {
  it('names the owning role by id, never from a page of every role', async () => {
    renderCard();
    expect(await screen.findByText('Case officer')).toBeInTheDocument();
    expect(mocks.getRole).toHaveBeenCalledWith('role-officer');
    expect(mocks.fetchRoles).not.toHaveBeenCalled();
  });

  it('names an assignee who is not on any listed page', async () => {
    renderCard();
    expect(await screen.findByText('Far Member (far@x.test)')).toBeInTheDocument();
    expect(mocks.getUser).toHaveBeenCalledWith('u-far', expect.anything());
  });

  it('lists members of the owning role only, and searches on the server', async () => {
    renderCard();
    expect(mocks.fetchUsers).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByTestId('workflow-instance-assign-btn'));
    await waitFor(() =>
      expect(mocks.fetchUsers).toHaveBeenCalledWith(expect.objectContaining({ role: 'role-officer', search: undefined })),
    );
    const input = await screen.findByTestId('workflow-instance-assign-target');
    fireEvent.change(input, { target: { value: 'zed' } });
    await waitFor(
      () =>
        expect(mocks.fetchUsers).toHaveBeenLastCalledWith(
          expect.objectContaining({ role: 'role-officer', search: 'zed' }),
        ),
      { timeout: 2000 },
    );
  });
});
