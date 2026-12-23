/**
 * Engine cards of the workflow editor: the Versions card (switch, current
 * version, version list, publish button and its checks dialog) and the
 * Timing card (day counting and calendar). `@buildpad/hooks` is mocked.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { WorkflowJson, WorkflowVersionRecord } from '@buildpad/types';
import { workflowsEngineDefaults as t } from '../../utils/src/i18n/namespaces/workflows-engine';
import {
  describePublishProblem,
  WorkflowTimingCard,
  WorkflowVersionsCard,
} from '../src/WorkflowVersionsCard';

const mocks = vi.hoisted(() => ({
  fetchVersions: vi.fn(),
  publishDefinition: vi.fn(),
}));

vi.mock('@buildpad/hooks', () => ({
  useWorkflowDefinitions: () => mocks,
}));

const goodJson = {
  initial_state: 'Draft',
  states: [
    { name: 'Draft', commands: [{ name: 'Submit', next_state: 'Done' }] },
    { name: 'Done', commands: [] },
  ],
} as unknown as WorkflowJson;

const badJson = {
  initial_state: 'Nowhere',
  states: [{ name: 'Draft', commands: [{ name: 'Go', next_state: 'Gone' }] }],
} as unknown as WorkflowJson;

const versions = [
  { id: 'v2', version: 2, current: true, note: 'Second', published_at: '2026-12-01T00:00:00Z', running_instances: 3 },
  { id: 'v1', version: 1, current: false, note: null, published_at: null, running_instances: 0 },
] as unknown as WorkflowVersionRecord[];

type CardProps = React.ComponentProps<typeof WorkflowVersionsCard>;

function renderCard(props: Partial<CardProps> = {}) {
  const handlers = { onVersionedChange: vi.fn(), onPublished: vi.fn() };
  const utils = render(
    <MantineProvider>
      <WorkflowVersionsCard
        definitionId="wf-1"
        versioned
        storedVersioned
        currentVersion={2}
        savedWorkflowJson={goodJson}
        hasEdits={false}
        canEdit
        t={t}
        cancelLabel="Cancel"
        emptyValue="—"
        {...handlers}
        {...props}
      />
    </MantineProvider>,
  );
  return { ...utils, ...handlers };
}

let show: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  mocks.fetchVersions.mockReset().mockResolvedValue(versions);
  mocks.publishDefinition.mockReset().mockResolvedValue({ id: 'v3', version: 3 });
  show = vi.spyOn(notifications, 'show').mockImplementation(() => '');
});

afterEach(() => {
  show.mockRestore();
});

describe('WorkflowVersionsCard', () => {
  it('lists the published versions with the current one marked', async () => {
    renderCard();
    const rows = await screen.findAllByTestId('workflow-version-row');
    expect(mocks.fetchVersions).toHaveBeenCalledWith('wf-1');
    expect(screen.getByTestId('workflow-current-version')).toHaveTextContent('v2');
    expect(rows[0]).toHaveTextContent('v2');
    expect(rows[0]).toHaveTextContent('Current');
    expect(rows[0]).toHaveTextContent('Second');
    expect(rows[0]).toHaveTextContent('3');
    expect(rows[1]).toHaveTextContent('—');
    expect(rows[1]).not.toHaveTextContent('Current');
    expect(screen.queryByTestId('workflow-first-publish-hint')).not.toBeInTheDocument();
  });

  it('says so when nothing is published yet', async () => {
    mocks.fetchVersions.mockResolvedValue([]);
    renderCard({ currentVersion: null });
    expect(await screen.findByTestId('workflow-versions-empty')).toBeInTheDocument();
    expect(screen.getByTestId('workflow-current-version')).toHaveTextContent('Not published yet');
    expect(screen.getByTestId('workflow-first-publish-hint')).toBeInTheDocument();
  });

  it('shows a failed load', async () => {
    mocks.fetchVersions.mockRejectedValue(new Error('nope'));
    const { unmount } = renderCard();
    expect(await screen.findByTestId('workflow-versions-error')).toHaveTextContent('Failed to load versions — nope');
    unmount();
    mocks.fetchVersions.mockRejectedValue('raw');
    renderCard();
    expect(await screen.findByTestId('workflow-versions-error')).toHaveTextContent('raw');
  });

  it('loads nothing for an unversioned or unsaved definition', () => {
    const { unmount } = renderCard({ storedVersioned: false, versioned: false });
    expect(mocks.fetchVersions).not.toHaveBeenCalled();
    expect(screen.queryByTestId('workflow-current-version')).not.toBeInTheDocument();
    expect(screen.queryByTestId('workflow-publish-btn')).not.toBeInTheDocument();
    unmount();
    renderCard({ definitionId: null });
    expect(mocks.fetchVersions).not.toHaveBeenCalled();
  });

  it('reports the switch, and locks it for a reader', () => {
    const { onVersionedChange, unmount } = renderCard({ versioned: false, storedVersioned: false });
    fireEvent.click(screen.getByTestId('workflow-versioned-switch'));
    expect(onVersionedChange).toHaveBeenCalledWith(true);
    unmount();
    renderCard({ canEdit: false });
    expect(screen.getByTestId('workflow-versioned-switch')).toBeDisabled();
    expect(screen.queryByTestId('workflow-publish-btn')).not.toBeInTheDocument();
  });

  it('asks to save before publishing', async () => {
    renderCard({ hasEdits: true });
    await screen.findAllByTestId('workflow-version-row');
    expect(screen.getByTestId('workflow-publish-save-first')).toBeInTheDocument();
    expect(screen.getByTestId('workflow-publish-btn')).toBeDisabled();
  });

  describe('publishing', () => {
    async function openPublish(props: Partial<CardProps> = {}) {
      const result = renderCard(props);
      await screen.findAllByTestId('workflow-version-row');
      fireEvent.click(screen.getByTestId('workflow-publish-btn'));
      return { ...result, dialog: await screen.findByRole('dialog') };
    }

    it('passes the checks, publishes with the note and reloads', async () => {
      const { dialog, onPublished } = await openPublish();
      expect(within(dialog).getByText('Publish version 3')).toBeInTheDocument();
      expect(within(dialog).getByTestId('workflow-publish-checks-passed')).toBeInTheDocument();
      fireEvent.change(within(dialog).getByTestId('workflow-publish-note'), { target: { value: 'Third' } });
      fireEvent.click(within(dialog).getByTestId('workflow-publish-confirm-btn'));
      await waitFor(() => expect(mocks.publishDefinition).toHaveBeenCalledWith('wf-1', 'Third'));
      expect(show).toHaveBeenCalledWith(expect.objectContaining({ message: 'Version 3 published' }));
      expect(onPublished).toHaveBeenCalledWith({ id: 'v3', version: 3 });
      await waitFor(() => expect(mocks.fetchVersions).toHaveBeenCalledTimes(2));
    });

    it('numbers the first version from the current one when the list is empty', async () => {
      mocks.fetchVersions.mockResolvedValue([]);
      renderCard({ currentVersion: null });
      await screen.findByTestId('workflow-versions-empty');
      fireEvent.click(screen.getByTestId('workflow-publish-btn'));
      expect(await screen.findByText('Publish version 1')).toBeInTheDocument();
    });

    it('lists the problems of a draft that cannot be published', async () => {
      const { dialog } = await openPublish({ savedWorkflowJson: badJson });
      const problems = within(dialog).getByTestId('workflow-publish-problems');
      expect(problems).toHaveTextContent('The initial state "Nowhere" is not a state.');
      expect(problems).toHaveTextContent('Command "Go" of "Draft" leads to "Gone", which is not a state.');
      expect(within(dialog).getByTestId('workflow-publish-confirm-btn')).toBeDisabled();
    });

    it('shows the server refusal, or a fallback', async () => {
      mocks.publishDefinition.mockRejectedValueOnce(new Error('Engine says no')).mockRejectedValueOnce(5);
      const { dialog } = await openPublish();
      fireEvent.click(within(dialog).getByTestId('workflow-publish-confirm-btn'));
      expect(await within(dialog).findByTestId('workflow-publish-error')).toHaveTextContent('Engine says no');
      fireEvent.click(within(dialog).getByTestId('workflow-publish-confirm-btn'));
      await waitFor(() =>
        expect(within(dialog).getByTestId('workflow-publish-error')).toHaveTextContent('Publish failed'),
      );
    });

    it('closes on cancel', async () => {
      const { dialog } = await openPublish();
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });
  });

  it('describes a problem without a state, command or target', () => {
    expect(describePublishProblem({ code: 'noStates' }, t)).toBe('The workflow has no states.');
    expect(describePublishProblem({ code: 'duplicateState' } as never, t)).toBe('State "" is listed twice.');
  });
});

describe('WorkflowTimingCard', () => {
  function renderTiming(props: Partial<React.ComponentProps<typeof WorkflowTimingCard>> = {}) {
    const onChange = vi.fn();
    render(
      <MantineProvider>
        <WorkflowTimingCard
          dayCounting="calendar"
          calendar=""
          calendars={['sg']}
          onChange={onChange}
          readOnly={false}
          t={t}
          {...props}
        />
      </MantineProvider>,
    );
    return onChange;
  }

  it('switches to working days', async () => {
    const onChange = renderTiming();
    expect(screen.queryByTestId('workflow-calendar')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('workflow-day-counting'));
    fireEvent.click(await screen.findByRole('option', { name: t.timing.workingDays, hidden: true }));
    expect(onChange).toHaveBeenCalledWith({ dayCounting: 'working', calendar: '' });
  });

  it('switches back to calendar days', async () => {
    const onChange = renderTiming({ dayCounting: 'working', calendar: 'sg' });
    fireEvent.click(screen.getByTestId('workflow-day-counting'));
    fireEvent.click(await screen.findByRole('option', { name: t.timing.calendarDays, hidden: true }));
    expect(onChange).toHaveBeenCalledWith({ dayCounting: 'calendar', calendar: 'sg' });
  });

  it('picks a calendar, keeping a stored one the list does not hold', async () => {
    const onChange = renderTiming({ dayCounting: 'working', calendar: 'old' });
    fireEvent.click(screen.getByTestId('workflow-calendar'));
    expect(await screen.findByRole('option', { name: 'old', hidden: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: 'sg', hidden: true }));
    expect(onChange).toHaveBeenCalledWith({ dayCounting: 'working', calendar: 'sg' });
  });

  it('is a text field when the calendars cannot be read', () => {
    const onChange = renderTiming({ dayCounting: 'working', calendars: null });
    expect(screen.getByText(t.timing.calendarsUnavailable)).toBeInTheDocument();
    fireEvent.change(screen.getByTestId('workflow-calendar'), { target: { value: 'k' } });
    expect(onChange).toHaveBeenCalledWith({ dayCounting: 'working', calendar: 'k' });
  });
});
