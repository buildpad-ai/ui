/**
 * WorkflowInbox unit tests: the two views, each column of a row, claiming an
 * unassigned row, paging, and the ways a load can end without rows.
 * `@buildpad/hooks` is mocked.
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
}));

vi.mock('@buildpad/hooks', async () => {
  const request = await import('../../hooks/src/daasRequest');
  return {
    DaaSRequestError: request.DaaSRequestError,
    useWorkflowInstances: () => mocks,
  };
});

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
  show = vi.spyOn(notifications, 'show').mockImplementation(() => '');
});

afterEach(() => {
  show.mockRestore();
});

describe('WorkflowInbox', () => {
  it('loads my work and draws each column', async () => {
    renderInbox();
    const rows = await screen.findAllByTestId('workflow-inbox-row');
    expect(mocks.fetchInbox).toHaveBeenCalledWith({ view: 'mine', page: 1, limit: 50 });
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

    // On track: no badge; no workflow; someone else; no dates
    expect(rows[2]).not.toHaveTextContent('On track');
    expect(rows[2]).toHaveTextContent('user-2');
    expect(within(rows[2]).queryByTestId('workflow-inbox-claim-btn')).not.toBeInTheDocument();

    expect(rows[3]).toHaveTextContent('No due date');
    expect(rows[3]).toHaveTextContent('0 d');
    // Unassigned but without an owning team: nothing to claim
    expect(within(rows[3]).queryByTestId('workflow-inbox-claim-btn')).not.toBeInTheDocument();
    expect(screen.queryByTestId('workflow-inbox-pagination')).not.toBeInTheDocument();
  });

  it('does not mark anyone as you without a current user', async () => {
    renderInbox({ currentUserId: null });
    const rows = await screen.findAllByTestId('workflow-inbox-row');
    expect(rows[0]).toHaveTextContent('user-1');
    expect(rows[0]).not.toHaveTextContent('You');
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

  it('ignores a click on a row without onOpenInstance', async () => {
    renderInbox();
    const rows = await screen.findAllByTestId('workflow-inbox-row');
    expect(() => fireEvent.click(rows[0])).not.toThrow();
  });

  it('claims an unassigned row and reloads', async () => {
    renderInbox();
    const rows = await screen.findAllByTestId('workflow-inbox-row');
    fireEvent.click(within(rows[1]).getByTestId('workflow-inbox-claim-btn'));
    await waitFor(() => expect(mocks.claimInstance).toHaveBeenCalledWith('i-2'));
    expect(show).toHaveBeenCalledWith(expect.objectContaining({ message: 'Claimed', color: 'green' }));
    await waitFor(() => expect(mocks.fetchInbox).toHaveBeenCalledTimes(2));
  });

  it('reports a failed claim', async () => {
    mocks.claimInstance.mockRejectedValueOnce(new Error('taken')).mockRejectedValueOnce('x');
    renderInbox();
    const rows = await screen.findAllByTestId('workflow-inbox-row');
    fireEvent.click(within(rows[1]).getByTestId('workflow-inbox-claim-btn'));
    await waitFor(() =>
      expect(show).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Claim failed', message: 'taken', color: 'red' }),
      ),
    );
    fireEvent.click(within(rows[1]).getByTestId('workflow-inbox-claim-btn'));
    await waitFor(() => expect(show).toHaveBeenLastCalledWith(expect.objectContaining({ message: 'Claim failed' })));
  });

  it('switches to my teams and shows their empty state', async () => {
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

  it('reloads on refresh and shows loading meanwhile', async () => {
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
    const rows = await screen.findAllByTestId('workflow-inbox-row');
    expect(rows).toHaveLength(1);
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
});
