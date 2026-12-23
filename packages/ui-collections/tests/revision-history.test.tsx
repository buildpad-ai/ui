/**
 * RevisionHistory: reads the item's revisions with their activity (FB-08).
 */
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { apiRequestMock } = vi.hoisted(() => ({ apiRequestMock: vi.fn() }));
vi.mock('@buildpad/services', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@buildpad/services')>()),
  apiRequest: apiRequestMock,
}));

import { RevisionHistory, revisionsPath } from '../src/RevisionHistory';

const renderIt = () =>
  render(
    <MantineProvider>
      <RevisionHistory collection="fb_submissions" itemId={7} />
    </MantineProvider>,
  );

beforeEach(() => apiRequestMock.mockReset());

describe('RevisionHistory', () => {
  it('asks for this item only, newest first, with who and when', () => {
    const path = decodeURIComponent(revisionsPath('fb_submissions', 7));
    expect(path).toContain('filter[collection][_eq]=fb_submissions');
    expect(path).toContain('filter[item][_eq]=7');
    expect(path).toContain('fields=id,delta,action,timestamp,user_id');
    expect(path).not.toContain('activity.');
    expect(path).toContain('sort=-id');
  });

  it('lists each change with its user, action and changed fields', async () => {
    apiRequestMock.mockResolvedValue({
      data: [
        { id: 2, delta: { priority: 'urgent' }, activity: { action: 'update', timestamp: '2026-12-16T10:00:00Z', user: { first_name: 'Officer', last_name: 'A' } } },
        { id: 1, delta: { title: 'x', priority: 'low' }, activity: { action: 'create', timestamp: '2026-12-16T09:00:00Z', user: { email: 'b@x.test' } } },
      ],
    });
    renderIt();
    const rows = await screen.findAllByTestId('revision-history-row');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('Officer A');
    expect(rows[0].textContent).toContain('Updated');
    expect(rows[0].textContent).toContain('priority');
    expect(rows[1].textContent).toContain('b@x.test');
    expect(rows[1].textContent).toContain('title, priority');
  });

  it('reads the Engine flat shape and resolves user names', async () => {
    apiRequestMock.mockImplementation(async (url: string) => {
      if (String(url).startsWith('/api/users')) return { data: [{ id: 'u1', first_name: 'Officer', last_name: 'B' }] };
      return {
        data: [
          { id: 3, delta: { status: 'x' }, action: 'update', timestamp: '2026-12-16T10:00:00Z', user_id: 'u1' },
          { id: 2, delta: {}, action: 'create', timestamp: '2026-12-16T09:00:00Z', user_id: 'u-unknown' },
        ],
      };
    });
    renderIt();
    await waitFor(() => expect(screen.getAllByTestId('revision-history-row')[0].textContent).toContain('Officer B'));
    const rows = screen.getAllByTestId('revision-history-row');
    expect(rows[0].textContent).toContain('Updated');
    expect(rows[1].textContent).toContain('u-unknown');
  });

  it('shows a load error with a retry', async () => {
    apiRequestMock.mockRejectedValueOnce(new Error('API error: 403 - Forbidden'));
    apiRequestMock.mockResolvedValueOnce({ data: [] });
    renderIt();
    expect((await screen.findByTestId('revision-history-error')).textContent).toContain('403');
    fireEvent.click(screen.getByText('Retry'));
    await waitFor(() => expect(screen.getByTestId('revision-history-empty')).toBeTruthy());
  });
});
