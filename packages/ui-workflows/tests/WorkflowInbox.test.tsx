/**
 * WorkflowInbox opt-in extras: record columns and filters (WF-08), bulk
 * reassign of selected rows or of every match through the Engine's bulk
 * endpoint (WF-07). Without the props it asks and shows what it did before.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkflowInbox } from '../src/WorkflowInbox';

const m = vi.hoisted(() => ({
  fetchInbox: vi.fn(),
  assignInstance: vi.fn(),
  reassignInstances: vi.fn(),
  fetchUsers: vi.fn(),
  fetchAllDefinitions: vi.fn(),
}));

vi.mock('@buildpad/hooks', async (orig) => ({
  ...(await orig<typeof import('@buildpad/hooks')>()),
  useWorkflowInstances: () => ({
    fetchInbox: m.fetchInbox,
    claimInstance: vi.fn(),
    assignInstance: m.assignInstance,
    reassignInstances: m.reassignInstances,
  }),
  useUsers: () => ({ fetchUsers: m.fetchUsers }),
  useWorkflowDefinitions: () => ({ fetchAllDefinitions: m.fetchAllDefinitions }),
}));

const row = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  workflow: { id: 'wf1', name: 'Licence' },
  collection: 'cases',
  item_id: id,
  current_state: 'review',
  assignee: 'u-a',
  owner_role: 'r1',
  date_created: '2026-12-01T00:00:00Z',
  item: { title: `Case ${id}`, priority: 'high' },
  ...extra,
});

const renderInbox = (props: React.ComponentProps<typeof WorkflowInbox> = {}) =>
  render(
    <MantineProvider>
      <WorkflowInbox {...props} />
    </MantineProvider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  m.fetchInbox.mockResolvedValue({ items: [row('1'), row('2')], total: 2, totalPages: 1 });
  m.fetchUsers.mockResolvedValue({ users: [{ id: 'u-b', email: 'b@x.test' }] });
  m.fetchAllDefinitions.mockResolvedValue([{ id: 'wf1', name: 'Licence' }]);
});

describe('WorkflowInbox', () => {
  it('asks as before without the new props', async () => {
    renderInbox();
    await screen.findAllByTestId('workflow-inbox-row');
    expect(m.fetchInbox).toHaveBeenCalledWith({ view: 'mine', page: 1, limit: 50 });
    expect(screen.queryByTestId('workflow-inbox-filters')).toBeNull();
    expect(screen.queryByTestId('workflow-inbox-bulk-open')).toBeNull();
  });

  it('shows record columns and passes fixed filters (WF-08)', async () => {
    renderInbox({ fields: ['title', 'priority'], fieldLabels: { title: 'Title' }, state: 'review', collection: 'cases' });
    const rows = await screen.findAllByTestId('workflow-inbox-row');
    expect(m.fetchInbox).toHaveBeenLastCalledWith(
      expect.objectContaining({ fields: ['title', 'priority'], state: 'review', collection: 'cases' }),
    );
    expect(screen.getByText('Title')).toBeTruthy();
    expect(within(rows[0]).getByTestId('workflow-inbox-field-title').textContent).toBe('Case 1');
  });

  it('refetches when a filter changes (WF-08)', async () => {
    renderInbox({ showFilters: true });
    await screen.findAllByTestId('workflow-inbox-row');
    fireEvent.change(screen.getByTestId('workflow-inbox-filter-state'), { target: { value: 'triage' } });
    await waitFor(() => expect(m.fetchInbox).toHaveBeenLastCalledWith(expect.objectContaining({ state: 'triage', page: 1 })));
  });

  it('reassigns the selected rows one by one (WF-07)', async () => {
    m.assignInstance.mockResolvedValue({});
    renderInbox({ enableBulkReassign: true });
    const boxes = await screen.findAllByTestId('workflow-inbox-select-row');
    fireEvent.click(boxes[1]);
    expect(screen.getByTestId('workflow-inbox-selected-count').textContent).toContain('1');
    fireEvent.click(screen.getByTestId('workflow-inbox-bulk-open'));
    await screen.findByTestId('workflow-inbox-bulk-modal');
    fireEvent.click(await screen.findByTestId('workflow-inbox-bulk-submit'));
    await waitFor(() => expect(m.assignInstance).toHaveBeenCalledWith('2', null));
    expect(m.reassignInstances).not.toHaveBeenCalled();
  });

  it('reassigns every match through the bulk endpoint (WF-07)', async () => {
    m.reassignInstances.mockResolvedValue({ reassigned: ['1'], unchanged: [], skipped: [] });
    renderInbox({ enableBulkReassign: true, state: 'review' });
    await screen.findAllByTestId('workflow-inbox-row');
    fireEvent.click(screen.getByTestId('workflow-inbox-bulk-open'));
    await screen.findByTestId('workflow-inbox-bulk-modal');
    fireEvent.change(await screen.findByTestId('workflow-inbox-bulk-from'), { target: { value: 'u-a' } });
    fireEvent.click(await screen.findByTestId('workflow-inbox-bulk-submit'));
    await waitFor(() =>
      expect(m.reassignInstances).toHaveBeenCalledWith({ state: 'review', assignee: 'u-a' }, null),
    );
  });

  it('blocks "all matching" while a collection filter is set (WF-07)', async () => {
    renderInbox({ enableBulkReassign: true, state: 'review', collection: 'cases' });
    await screen.findAllByTestId('workflow-inbox-row');
    fireEvent.click(screen.getByTestId('workflow-inbox-bulk-open'));
    await screen.findByTestId('workflow-inbox-bulk-modal');
    expect(await screen.findByTestId('workflow-inbox-bulk-collection-warning')).toBeTruthy();
    const submit = screen.getByTestId('workflow-inbox-bulk-submit') as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    fireEvent.click(submit);
    expect(m.reassignInstances).not.toHaveBeenCalled();
  });
});
