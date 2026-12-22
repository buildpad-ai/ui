/**
 * WorkflowDetail with `engineFeatures`: the Versions and Timing cards, the
 * Versioned switch and day counting saved with the form, a publish updating
 * the current version, and the owning-role / calendar pickers falling back to
 * text fields when their lists cannot be read. `@buildpad/hooks` is mocked.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WorkflowDetail } from '../src/WorkflowDetail';
import { mockPolicyOptions, mockWorkflow } from '../src/_fixtures';

const mocks = vi.hoisted(() => ({
  getDefinition: vi.fn(),
  createDefinition: vi.fn(),
  updateDefinition: vi.fn(),
  fetchVersions: vi.fn(),
  publishDefinition: vi.fn(),
  fetchPolicies: vi.fn(),
  fetchRoles: vi.fn(),
  fetchCalendars: vi.fn(),
}));

vi.mock('@buildpad/hooks', async () => {
  const request = await import('../../hooks/src/daasRequest');
  return {
    DaaSRequestError: request.DaaSRequestError,
    useWorkflowDefinitions: () => ({
      getDefinition: mocks.getDefinition,
      createDefinition: mocks.createDefinition,
      updateDefinition: mocks.updateDefinition,
      fetchVersions: mocks.fetchVersions,
      publishDefinition: mocks.publishDefinition,
    }),
    usePolicies: () => ({ fetchPolicies: mocks.fetchPolicies }),
    usePermissions: () => ({ canPerform: () => true, isAdmin: true, loading: false }),
    useRoles: () => ({ fetchRoles: mocks.fetchRoles }),
    useWorkflowCalendars: () => ({ fetchCalendars: mocks.fetchCalendars }),
  };
});

const versionedWorkflow = { ...mockWorkflow, versioned: true, current_version: 1 };

function renderDetail(props: Partial<React.ComponentProps<typeof WorkflowDetail>> = {}) {
  return render(
    <MantineProvider>
      <WorkflowDetail id={mockWorkflow.id} onBack={vi.fn()} engineFeatures {...props} />
    </MantineProvider>,
  );
}

const loaded = () =>
  waitFor(() => expect((screen.getByTestId('workflow-detail-name') as HTMLInputElement).value).toBe('Article review'));

const pick = async (testId: string, name: string | RegExp) => {
  fireEvent.click(screen.getByTestId(testId));
  fireEvent.click(await screen.findByRole('option', { name, hidden: true }));
};

let show: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  mocks.getDefinition.mockReset().mockResolvedValue(versionedWorkflow);
  mocks.createDefinition.mockReset().mockResolvedValue('new-id');
  mocks.updateDefinition.mockReset().mockResolvedValue(undefined);
  mocks.fetchVersions.mockReset().mockResolvedValue([
    { id: 'v1', version: 1, current: true, note: null, published_at: null, running_instances: 0 },
  ]);
  mocks.publishDefinition.mockReset().mockResolvedValue({ id: 'v2', version: 2 });
  mocks.fetchPolicies.mockReset().mockResolvedValue({ policies: mockPolicyOptions, total: 3, totalPages: 1 });
  mocks.fetchRoles.mockReset().mockResolvedValue({ roles: [{ id: 'r1', name: 'Editors' }], total: 1 });
  mocks.fetchCalendars.mockReset().mockResolvedValue([{ id: 'c1', key: 'sg' }]);
  show = vi.spyOn(notifications, 'show').mockImplementation(() => '');
});

afterEach(() => {
  show.mockRestore();
});

describe('WorkflowDetail with the Engine features', () => {
  it('shows the Versions card and saves the Versioned switch', async () => {
    renderDetail();
    await loaded();
    expect(await screen.findByTestId('workflow-versions-card')).toBeInTheDocument();
    expect(screen.getByTestId('workflow-current-version')).toHaveTextContent('v1');
    await screen.findAllByTestId('workflow-version-row');

    fireEvent.click(screen.getByTestId('workflow-versioned-switch'));
    fireEvent.click(screen.getByTestId('workflow-detail-save-btn'));
    await waitFor(() => expect(mocks.updateDefinition).toHaveBeenCalledWith(mockWorkflow.id, { versioned: false }));
  });

  it('updates the current version after a publish', async () => {
    renderDetail();
    await loaded();
    await screen.findAllByTestId('workflow-version-row');
    fireEvent.click(screen.getByTestId('workflow-publish-btn'));
    fireEvent.click(await screen.findByTestId('workflow-publish-confirm-btn'));
    await waitFor(() => expect(screen.getByTestId('workflow-current-version')).toHaveTextContent('v2'));
  });

  it('saves working-day counting with a calendar, and drops both on going back to calendar days', async () => {
    renderDetail();
    await loaded();
    await pick('workflow-day-counting', /^Working days/);
    await pick('workflow-calendar', 'sg');
    fireEvent.click(screen.getByTestId('workflow-detail-save-btn'));
    await waitFor(() => expect(mocks.updateDefinition).toHaveBeenCalledTimes(1));
    expect(mocks.updateDefinition.mock.calls[0][1].workflow_json).toMatchObject({
      day_counting: 'working',
      calendar: 'sg',
    });

    await pick('workflow-day-counting', /^Calendar days/);
    await waitFor(() => expect(screen.queryByTestId('workflow-calendar')).not.toBeInTheDocument());
    fireEvent.click(screen.getByTestId('workflow-detail-save-btn'));
    await waitFor(() => expect(mocks.updateDefinition).toHaveBeenCalledTimes(2));
    const json = mocks.updateDefinition.mock.calls[1][1].workflow_json;
    expect(json).not.toHaveProperty('day_counting');
    expect(json).not.toHaveProperty('calendar');
  });

  it('keeps an explicit calendar-day setting when it was stored', async () => {
    mocks.getDefinition.mockResolvedValue({
      ...versionedWorkflow,
      workflow_json: { ...mockWorkflow.workflow_json, day_counting: 'calendar' },
    });
    renderDetail();
    await loaded();
    await pick('workflow-day-counting', /^Working days/);
    await pick('workflow-day-counting', /^Calendar days/);
    await pick('workflow-day-counting', /^Working days/);
    await pick('workflow-day-counting', /^Calendar days/);
    fireEvent.click(screen.getByTestId('workflow-detail-save-btn'));
    await waitFor(() => expect(mocks.updateDefinition).toHaveBeenCalled());
    const json = mocks.updateDefinition.mock.calls[0][1].workflow_json ?? {};
    expect(json.calendar).toBeUndefined();
    if ('day_counting' in json) expect(json.day_counting).toBe('calendar');
  });

  it('offers the roles and calendars it could read in the State dialog', async () => {
    renderDetail();
    await loaded();
    await waitFor(() => expect(mocks.fetchCalendars).toHaveBeenCalled());
    fireEvent.click(await screen.findByTestId('workflow-diagram-add-state'));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByTestId('workflow-state-owner-role'));
    expect(await screen.findByRole('option', { name: 'Editors', hidden: true })).toBeInTheDocument();
  });

  it('falls back to text fields when the roles and calendars cannot be read', async () => {
    mocks.fetchRoles.mockRejectedValue(new Error('no roles'));
    mocks.fetchCalendars.mockRejectedValue(new Error('no calendars'));
    renderDetail();
    await loaded();
    await waitFor(() => expect(mocks.fetchCalendars).toHaveBeenCalled());
    await pick('workflow-day-counting', /^Working days/);
    expect(await screen.findByText('The calendar list could not be read. Type a calendar key.')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('workflow-diagram-add-state'));
    expect(await screen.findByText('The role list could not be read. Paste a role id.')).toBeInTheDocument();
  });

  it('shows no Versions card for a definition not created yet', async () => {
    renderDetail({ id: '+' });
    await waitFor(() => expect(screen.getByTestId('workflow-detail-name')).toBeInTheDocument());
    expect(screen.queryByTestId('workflow-versions-card')).not.toBeInTheDocument();
    expect(mocks.getDefinition).not.toHaveBeenCalled();
  });
});
