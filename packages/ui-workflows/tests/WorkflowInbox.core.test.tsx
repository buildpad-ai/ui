/**
 * WorkflowInbox core behaviour: the two views, each column of a row, claiming
 * an unassigned row, paging, the ways a load can end without rows, the
 * selection checkboxes, the reassign dialog's outcomes and the workflow
 * filter. `@buildpad/hooks` is mocked.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { WorkflowInboxEntry } from '@buildpad/types';
import { DaaSRequestError } from '../../hooks/src/daasRequest';
import { WorkflowInbox } from '../src/WorkflowInbox';

const mocks = vi.hoisted(() => ({
  fetchInbox: vi.fn(),
  claimInstance: vi.fn(),
  assignInstance: vi.fn(),
  reassignInstances: vi.fn(),
  fetchUsers: vi.fn(),
  fetchAllDefinitions: vi.fn(),
  fetchAssignments: vi.fn(),
}));

vi.mock('@buildpad/hooks', async (orig) => ({
  ...(await orig<typeof import('@buildpad/hooks')>()),
  useWorkflowInstances: () => ({
    fetchInbox: mocks.fetchInbox,
    claimInstance: mocks.claimInstance,
    assignInstance: mocks.assignInstance,
    reassignInstances: mocks.reassignInstances,
  }),
  useUsers: () => ({ fetchUsers: mocks.fetchUsers }),
  useWorkflowDefinitions: () => ({ fetchAllDefinitions: mocks.fetchAllDefinitions }),
  useWorkflowAssignments: () => ({ fetchAssignments: mocks.fetchAssignments }),
}));

const DAY = 24 * 60 * 60 * 1000;
const iso = (offset: number) => new Date(Date.now() + offset).toISOString();

const entries = [
  {
    id: 'i-1',
    workflow: { id: 'wf-1', name: 'Article review' },
    current_state: 'Review',
    collection: 'articles',
    item_id: '42',
    assignee: 'user-1',
    owner_role: 'role-1',
    due_at: iso(-DAY),
    date_created: iso(-3 * DAY),
    date_updated: iso(-2 * DAY - 1000),
  },
  {
    id: 'i-2',
    workflow: { id: 'wf-2', name: '' },
    current_state: 'Draft',
    collection: 'posts',
    item_id: '7',
    assignee: null,
    owner_role: 'role-1',
    due_at: iso(5 * DAY),
    next_reminder_at: iso(-DAY),
    date_created: iso(-DAY - 1000),
    date_updated: null,
  },
  {
    id: 'i-3',
    workflow: null,
    current_state: 'Open',
    collection: 'tasks',
    item_id: '9',
    assignee: 'user-2',
    owner_role: null,
    due_at: iso(5 * DAY),
    date_created: null,
    date_updated: null,
  },
  {
    id: 'i-4',
    workflow: { id: 'wf-4', name: 'Quiet' },
    current_state: 'Open',
    collection: 'tasks',
    item_id: '10',
    assignee: null,
    owner_role: null,
    due_at: null,
    date_created: iso(-1000),
    item: { meta: { a: 1 }, none: null, plain: 'x', badDate: '2026-99-99T99:99' },
  },
] as unknown as WorkflowInboxEntry[];

function renderInbox(props: Partial<React.ComponentProps<typeof WorkflowInbox>> = {}) {
  return render(
    <MantineProvider>
      <WorkflowInbox currentUserId="user-1" {...props} />
    </MantineProvider>,
  );
}

let show: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  mocks.fetchInbox.mockReset().mockResolvedValue({ items: entries, total: 4, totalPages: 1 });
  mocks.claimInstance.mockReset().mockResolvedValue(undefined);
  mocks.assignInstance.mockReset().mockResolvedValue({});
  mocks.reassignInstances.mockReset().mockResolvedValue({ reassigned: [], unchanged: [], skipped: [] });
  mocks.fetchUsers.mockReset().mockResolvedValue({ users: [] });
  mocks.fetchAllDefinitions.mockReset().mockResolvedValue([]);
  mocks.fetchAssignments.mockReset().mockResolvedValue({ items: [] });
  show = vi.spyOn(notifications, 'show').mockImplementation(() => '');
});

afterEach(() => {
  show.mockRestore();
});

describe('WorkflowInbox', () => {
  it('draws each column of a row', async () => {
    renderInbox({ fields: ['meta', 'none', 'plain', 'badDate'] });
    const rows = await screen.findAllByTestId('workflow-inbox-row');
    expect(rows).toHaveLength(4);

    expect(rows[0]).toHaveTextContent('Overdue');
    expect(rows[0]).toHaveTextContent('Article review');
    expect(rows[0]).toHaveTextContent('articles · 42');
    expect(rows[0]).toHaveTextContent('You');
    expect(rows[0]).toHaveTextContent('2 d');
    expect(within(rows[0]).queryByTestId('workflow-inbox-claim-btn')).not.toBeInTheDocument();

    expect(rows[1]).toHaveTextContent('Due soon');
    expect(rows[1]).toHaveTextContent('wf-2');
    expect(rows[1]).toHaveTextContent('Unassigned');
    expect(rows[1]).toHaveTextContent('1 d');
    expect(within(rows[1]).getByTestId('workflow-inbox-claim-btn')).toBeInTheDocument();

    expect(rows[2]).not.toHaveTextContent('On track');
    expect(rows[2]).toHaveTextContent('user-2');

    expect(rows[3]).toHaveTextContent('No due date');
    expect(rows[3]).toHaveTextContent('0 d');
    expect(within(rows[3]).getByTestId('workflow-inbox-field-meta')).toHaveTextContent('{"a":1}');
    expect(within(rows[3]).getByTestId('workflow-inbox-field-none').textContent).toBe('');
    expect(within(rows[3]).getByTestId('workflow-inbox-field-plain')).toHaveTextContent('x');
    expect(within(rows[3]).getByTestId('workflow-inbox-field-badDate')).toHaveTextContent('2026-99-99T99:99');
    expect(within(rows[3]).queryByTestId('workflow-inbox-claim-btn')).not.toBeInTheDocument();
  });

  it('opens a row, but not from its Claim cell', async () => {
    const onOpenInstance = vi.fn();
    renderInbox({ onOpenInstance });
    const rows = await screen.findAllByTestId('workflow-inbox-row');
    fireEvent.click(rows[0]);
    expect(onOpenInstance).toHaveBeenCalledWith(entries[0]);
    fireEvent.click(within(rows[1]).getByTestId('workflow-inbox-claim-btn'));
    expect(onOpenInstance).toHaveBeenCalledTimes(1);
  });

  it('claims an unassigned row and reloads', async () => {
    renderInbox();
    const rows = await screen.findAllByTestId('workflow-inbox-row');
    const before = mocks.fetchInbox.mock.calls.length;
    fireEvent.click(within(rows[1]).getByTestId('workflow-inbox-claim-btn'));
    await waitFor(() => expect(mocks.claimInstance).toHaveBeenCalledWith('i-2'));
    expect(show).toHaveBeenCalledWith(expect.objectContaining({ message: 'Claimed', color: 'green' }));
    await waitFor(() => expect(mocks.fetchInbox.mock.calls.length).toBeGreaterThan(before));
  });

  it('reports a failed claim', async () => {
    mocks.claimInstance.mockRejectedValueOnce(new Error('taken')).mockRejectedValueOnce('x');
    renderInbox();
    const rows = await screen.findAllByTestId('workflow-inbox-row');
    fireEvent.click(within(rows[1]).getByTestId('workflow-inbox-claim-btn'));
    await waitFor(() =>
      expect(show).toHaveBeenCalledWith(expect.objectContaining({ title: 'Claim failed', message: 'taken' })),
    );
    fireEvent.click(within(rows[1]).getByTestId('workflow-inbox-claim-btn'));
    await waitFor(() => expect(show).toHaveBeenLastCalledWith(expect.objectContaining({ message: 'Claim failed' })));
  });

  it('switches to my teams and back, with each empty state', async () => {
    renderInbox();
    await screen.findAllByTestId('workflow-inbox-row');
    mocks.fetchInbox.mockResolvedValue({ items: [], total: 0, totalPages: 0 });
    fireEvent.click(screen.getByText('My teams'));
    await waitFor(() => expect(mocks.fetchInbox).toHaveBeenLastCalledWith({ view: 'team', page: 1, limit: 50 }));
    expect(await screen.findByTestId('workflow-inbox-empty')).toHaveTextContent('Your teams have no open work.');
    fireEvent.click(screen.getByText('My work'));
    await waitFor(() => expect(mocks.fetchInbox).toHaveBeenLastCalledWith({ view: 'mine', page: 1, limit: 50 }));
    expect(await screen.findByTestId('workflow-inbox-empty')).toHaveTextContent('Nothing in your inbox.');
  });

  it('pages through a long inbox', async () => {
    mocks.fetchInbox.mockResolvedValue({ items: entries, total: 120, totalPages: 3 });
    renderInbox();
    const pagination = await screen.findByTestId('workflow-inbox-pagination');
    fireEvent.click(within(pagination).getByRole('button', { name: '2' }));
    await waitFor(() => expect(mocks.fetchInbox).toHaveBeenLastCalledWith({ view: 'mine', page: 2, limit: 50 }));
  });

  it('shows loading while a refresh is pending', async () => {
    renderInbox();
    await screen.findAllByTestId('workflow-inbox-row');
    mocks.fetchInbox.mockReturnValue(new Promise(() => {}));
    fireEvent.click(screen.getByTestId('workflow-inbox-refresh'));
    expect(await screen.findByText('Loading...')).toBeInTheDocument();
  });

  it('keeps only the newest answer when loads overlap', async () => {
    let resolveFirst: (v: unknown) => void = () => {};
    let rejectSecond: (e: unknown) => void = () => {};
    mocks.fetchInbox
      .mockReturnValueOnce(new Promise((r) => (resolveFirst = r)))
      .mockReturnValueOnce(new Promise((_, r) => (rejectSecond = r)))
      .mockResolvedValue({ items: [entries[3]], total: 1, totalPages: 1 });
    renderInbox();
    fireEvent.click(screen.getByTestId('workflow-inbox-refresh'));
    fireEvent.click(screen.getByTestId('workflow-inbox-refresh'));
    resolveFirst({ items: entries, total: 4, totalPages: 1 });
    rejectSecond(new Error('stale'));
    expect(await screen.findAllByTestId('workflow-inbox-row')).toHaveLength(1);
    expect(screen.queryByTestId('workflow-inbox-error')).not.toBeInTheDocument();
  });

  it('shows access denied for a refusal or a missing second factor', async () => {
    mocks.fetchInbox.mockRejectedValue(new DaaSRequestError('no', { kind: 'forbidden', status: 403 }));
    const { unmount } = renderInbox();
    expect(await screen.findByTestId('workflow-inbox-access-denied')).toBeInTheDocument();
    unmount();
    mocks.fetchInbox.mockRejectedValue(new DaaSRequestError('mfa', { kind: 'mfaRequired', status: 401 }));
    renderInbox();
    expect(await screen.findByTestId('workflow-inbox-access-denied')).toBeInTheDocument();
  });

  it('shows any other failure', async () => {
    mocks.fetchInbox.mockRejectedValue(new Error('down'));
    const { unmount } = renderInbox();
    expect(await screen.findByTestId('workflow-inbox-error')).toHaveTextContent('Failed to load the inbox — down');
    unmount();
    mocks.fetchInbox.mockRejectedValue('weird');
    renderInbox();
    expect(await screen.findByTestId('workflow-inbox-error')).toHaveTextContent('weird');
  });

  it('keeps the ids when the user names cannot be read', async () => {
    mocks.fetchUsers.mockRejectedValue(new Error('no'));
    renderInbox({ currentUserId: null });
    const rows = await screen.findAllByTestId('workflow-inbox-row');
    await waitFor(() => expect(mocks.fetchUsers).toHaveBeenCalled());
    expect(rows[0]).toHaveTextContent('user-1');
  });

  describe('selection and reassigning', () => {
    it('selects every row and clears the selection', async () => {
      renderInbox({ enableBulkReassign: true });
      await screen.findAllByTestId('workflow-inbox-row');
      const all = screen.getByTestId('workflow-inbox-select-all');
      fireEvent.click(all);
      expect(screen.getByTestId('workflow-inbox-selected-count')).toHaveTextContent('4 selected');
      const boxes = screen.getAllByTestId('workflow-inbox-select-row');
      fireEvent.click(boxes[0]);
      expect(screen.getByTestId('workflow-inbox-selected-count')).toHaveTextContent('3 selected');
      fireEvent.click(all);
      fireEvent.click(all);
      expect(screen.queryByTestId('workflow-inbox-selected-count')).not.toBeInTheDocument();
    });

    it('reports the rows it could not reassign, to a picked user', async () => {
      mocks.fetchUsers.mockResolvedValue({ users: [{ id: 'u-b', first_name: 'Bea', last_name: 'B', email: null }] });
      mocks.assignInstance.mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('not a member')).mockRejectedValueOnce('nope');
      renderInbox({ enableBulkReassign: true });
      await screen.findAllByTestId('workflow-inbox-row');
      const boxes = screen.getAllByTestId('workflow-inbox-select-row');
      fireEvent.click(boxes[0]);
      fireEvent.click(boxes[1]);
      fireEvent.click(boxes[2]);
      fireEvent.click(screen.getByTestId('workflow-inbox-bulk-open'));
      await screen.findByTestId('workflow-inbox-bulk-modal');
      const dialog = (await screen.findByTestId('workflow-inbox-bulk-submit')).closest('[role="dialog"]') as HTMLElement;
      await waitFor(() => expect(mocks.fetchUsers).toHaveBeenCalledWith(expect.objectContaining({ limit: 25 })));
      fireEvent.click(within(dialog).getByTestId('workflow-inbox-bulk-target'));
      fireEvent.click(await screen.findByRole('option', { name: 'Bea B (u-b)', hidden: true }));
      fireEvent.click(within(dialog).getByTestId('workflow-inbox-bulk-submit'));
      await waitFor(() =>
        expect(show).toHaveBeenCalledWith(
          expect.objectContaining({ color: 'yellow', message: '1 reassigned, 0 unchanged, 2 skipped' }),
        ),
      );
      expect(mocks.assignInstance).toHaveBeenCalledWith('i-1', 'u-b');
    });

    it('types user ids when the users cannot be listed, and shows a failed bulk reassign', async () => {
      renderInbox({ enableBulkReassign: true, state: 'Review' });
      await screen.findAllByTestId('workflow-inbox-row');
      mocks.fetchUsers.mockRejectedValue(new Error('no users'));
      mocks.reassignInstances.mockRejectedValueOnce(new Error('engine down')).mockRejectedValueOnce({});
      fireEvent.click(screen.getByTestId('workflow-inbox-bulk-open'));
      await screen.findByTestId('workflow-inbox-bulk-modal');
      const dialog = (await screen.findByTestId('workflow-inbox-bulk-submit')).closest('[role="dialog"]') as HTMLElement;
      await waitFor(() => expect(within(dialog).getByTestId('workflow-inbox-bulk-from').tagName).toBe('INPUT'));
      // Nothing selected: the dialog starts on "All matching"
      expect(within(dialog).getByText(/Every live instance matching/)).toBeInTheDocument();
      fireEvent.change(within(dialog).getByTestId('workflow-inbox-bulk-from'), { target: { value: ' u-a ' } });
      fireEvent.change(within(dialog).getByTestId('workflow-inbox-bulk-target'), { target: { value: 'u-z' } });
      fireEvent.click(within(dialog).getByTestId('workflow-inbox-bulk-submit'));
      await waitFor(() =>
        expect(mocks.reassignInstances).toHaveBeenCalledWith({ state: 'Review', assignee: 'u-a' }, 'u-z'),
      );
      expect(await within(dialog).findByTestId('workflow-inbox-bulk-error')).toHaveTextContent('engine down');
      fireEvent.click(within(dialog).getByTestId('workflow-inbox-bulk-submit'));
      await waitFor(() =>
        expect(within(dialog).getByTestId('workflow-inbox-bulk-error')).toHaveTextContent('Reassign failed'),
      );
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByTestId('workflow-inbox-bulk-error')).not.toBeInTheDocument());
    });

    it('switches between selected rows and all matching, and reassigns every match of a workflow', async () => {
      mocks.reassignInstances.mockResolvedValue({ reassigned: ['i-1'], unchanged: ['i-2'], skipped: [] });
      renderInbox({ enableBulkReassign: true, workflowId: 'wf-1' });
      await screen.findAllByTestId('workflow-inbox-row');
      fireEvent.click(screen.getAllByTestId('workflow-inbox-select-row')[0]);
      fireEvent.click(screen.getByTestId('workflow-inbox-bulk-open'));
      await screen.findByTestId('workflow-inbox-bulk-modal');
      const dialog = (await screen.findByTestId('workflow-inbox-bulk-submit')).closest('[role="dialog"]') as HTMLElement;
      fireEvent.click(within(dialog).getByText('All matching'));
      expect(await within(dialog).findByText(/Every live instance matching/)).toBeInTheDocument();
      fireEvent.click(within(dialog).getByText(/Selected rows/));
      await waitFor(() => expect(within(dialog).queryByText(/Every live instance matching/)).not.toBeInTheDocument());
      fireEvent.click(within(dialog).getByText('All matching'));
      fireEvent.click(within(dialog).getByTestId('workflow-inbox-bulk-submit'));
      await waitFor(() => expect(mocks.reassignInstances).toHaveBeenCalledWith({ workflow: 'wf-1' }, null));
      expect(show).toHaveBeenCalledWith(expect.objectContaining({ color: 'green' }));
    });
  });

  it('filters by workflow', async () => {
    mocks.fetchAllDefinitions.mockRejectedValue(new Error('no'));
    mocks.fetchAssignments.mockRejectedValue(new Error('no'));
    renderInbox({ showFilters: true });
    await screen.findAllByTestId('workflow-inbox-row');
    fireEvent.click(screen.getByTestId('workflow-inbox-filter-workflow'));
    fireEvent.click(await screen.findByRole('option', { name: 'Article review', hidden: true }));
    await waitFor(() =>
      expect(mocks.fetchInbox).toHaveBeenLastCalledWith(expect.objectContaining({ workflow_id: 'wf-1', page: 1 })),
    );
    fireEvent.click(screen.getByTestId('workflow-inbox-filter-state'));
    expect(await screen.findByRole('option', { name: 'Review', hidden: true })).toBeInTheDocument();
  });
});
