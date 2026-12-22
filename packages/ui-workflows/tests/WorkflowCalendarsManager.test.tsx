/**
 * WorkflowCalendarsManager unit tests: the calendar list with its built-in
 * row, the ways a load can fail, the add/edit dialog with its validation,
 * deleting a calendar and the due-date preview. `@buildpad/hooks` is mocked.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { WorkflowCalendarRecord } from '@buildpad/types';
import { DaaSRequestError } from '../../hooks/src/daasRequest';
import { WorkflowCalendarsManager } from '../src/WorkflowCalendarsManager';

const mocks = vi.hoisted(() => ({
  fetchCalendars: vi.fn(),
  createCalendar: vi.fn(),
  updateCalendar: vi.fn(),
  deleteCalendar: vi.fn(),
  previewDueDate: vi.fn(),
}));

vi.mock('@buildpad/hooks', async () => {
  const request = await import('../../hooks/src/daasRequest');
  return {
    DaaSRequestError: request.DaaSRequestError,
    DEFAULT_WORKFLOW_CALENDAR_KEY: 'default',
    useWorkflowCalendars: () => mocks,
  };
});

const sg: WorkflowCalendarRecord = {
  id: 'cal-1',
  key: 'sg',
  name: 'Singapore',
  timezone: 'Asia/Singapore',
  working_days: [5, 1, 2, 3, 4],
  holidays: [{ date: '2026-08-09', name: 'National Day' }],
} as WorkflowCalendarRecord;

const unnamed: WorkflowCalendarRecord = {
  id: 'cal-2',
  key: 'ops',
  name: null,
  timezone: 'UTC',
  working_days: [1, 2, 3, 4, 5, 6],
  holidays: [],
} as unknown as WorkflowCalendarRecord;

function renderManager() {
  return render(
    <MantineProvider>
      <WorkflowCalendarsManager />
    </MantineProvider>,
  );
}

let show: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  mocks.fetchCalendars.mockReset().mockResolvedValue([sg, unnamed]);
  mocks.createCalendar.mockReset().mockResolvedValue({});
  mocks.updateCalendar.mockReset().mockResolvedValue({});
  mocks.deleteCalendar.mockReset().mockResolvedValue(undefined);
  mocks.previewDueDate.mockReset().mockResolvedValue({ due_at: '2026-08-14T00:00:00Z', skipped_dates: [] });
  show = vi.spyOn(notifications, 'show').mockImplementation(() => '');
});

afterEach(() => {
  show.mockRestore();
});

const modal = () => screen.findByRole('dialog');

describe('WorkflowCalendarsManager', () => {
  describe('the list', () => {
    it('shows the built-in default and each stored calendar', async () => {
      renderManager();
      const rows = await screen.findAllByTestId('workflow-calendars-row');
      expect(rows).toHaveLength(2);
      const fixed = screen.getByTestId('workflow-calendars-default-row');
      expect(fixed).toHaveTextContent('default');
      expect(fixed).toHaveTextContent('Built-in');
      expect(fixed).toHaveTextContent('Mon, Tue, Wed, Thu, Fri');
      expect(rows[0]).toHaveTextContent('Singapore');
      expect(rows[0]).toHaveTextContent('Asia/Singapore');
      expect(rows[0]).toHaveTextContent('Mon, Tue, Wed, Thu, Fri');
      expect(rows[0]).toHaveTextContent('1 holidays');
      expect(rows[1]).toHaveTextContent('Sat');
      expect(rows[1]).toHaveTextContent('0 holidays');
      expect(screen.queryByTestId('workflow-calendars-empty')).not.toBeInTheDocument();
    });

    it('says so when no calendar is stored', async () => {
      mocks.fetchCalendars.mockResolvedValue([]);
      renderManager();
      expect(await screen.findByTestId('workflow-calendars-empty')).toBeInTheDocument();
    });

    it('tells a non-administrator that calendars are for administrators', async () => {
      mocks.fetchCalendars.mockRejectedValue(new DaaSRequestError('nope', { kind: 'forbidden', status: 403 }));
      renderManager();
      expect(await screen.findByTestId('workflow-calendars-access-denied')).toBeInTheDocument();
      expect(screen.queryByTestId('workflow-calendars-add-btn')).not.toBeInTheDocument();
      // The preview is still offered
      expect(screen.getByTestId('workflow-due-preview')).toBeInTheDocument();
    });

    it('treats a missing second factor like a refusal', async () => {
      mocks.fetchCalendars.mockRejectedValue(new DaaSRequestError('mfa', { kind: 'mfaRequired', status: 401 }));
      renderManager();
      expect(await screen.findByTestId('workflow-calendars-access-denied')).toBeInTheDocument();
    });

    it('shows the failure of any other load', async () => {
      mocks.fetchCalendars.mockRejectedValue(new Error('boom'));
      renderManager();
      expect(await screen.findByTestId('workflow-calendars-error')).toHaveTextContent('Failed to load calendars — boom');
    });

    it('shows a thrown value that is not an Error', async () => {
      mocks.fetchCalendars.mockRejectedValue('plain');
      renderManager();
      expect(await screen.findByTestId('workflow-calendars-error')).toHaveTextContent('plain');
    });
  });

  describe('adding a calendar', () => {
    async function openAdd() {
      renderManager();
      fireEvent.click(await screen.findByTestId('workflow-calendars-add-btn'));
      return await modal();
    }

    it('refuses a missing key, then creates the calendar with sorted days and holidays', async () => {
      const dialog = await openAdd();
      expect(within(dialog).getByText('No holidays.')).toBeInTheDocument();
      fireEvent.click(within(dialog).getByTestId('workflow-calendar-save-btn'));
      expect(await within(dialog).findByTestId('workflow-calendar-problem')).toHaveTextContent('Key is required.');

      fireEvent.change(within(dialog).getByTestId('workflow-calendar-key'), { target: { value: ' my-cal ' } });
      expect(within(dialog).queryByTestId('workflow-calendar-problem')).not.toBeInTheDocument();
      fireEvent.change(within(dialog).getByTestId('workflow-calendar-name'), { target: { value: '  ' } });
      fireEvent.change(within(dialog).getByTestId('workflow-calendar-timezone'), { target: { value: ' ' } });
      fireEvent.click(within(dialog).getByLabelText('Sat'));

      fireEvent.click(within(dialog).getByTestId('workflow-calendar-add-holiday'));
      fireEvent.click(within(dialog).getByTestId('workflow-calendar-add-holiday'));
      const dates = within(dialog).getAllByTestId('workflow-calendar-holiday-date');
      const names = within(dialog).getAllByTestId('workflow-calendar-holiday-name');
      fireEvent.change(dates[0], { target: { value: '2026-12-25' } });
      fireEvent.change(names[0], { target: { value: ' Christmas ' } });
      fireEvent.change(dates[1], { target: { value: '2026-01-01' } });

      // The second holiday has no name yet
      fireEvent.click(within(dialog).getByTestId('workflow-calendar-save-btn'));
      expect(await within(dialog).findByTestId('workflow-calendar-problem')).toHaveTextContent(
        'Every holiday needs a name.',
      );
      fireEvent.change(names[1], { target: { value: 'New Year' } });

      fireEvent.click(within(dialog).getByTestId('workflow-calendar-save-btn'));
      await waitFor(() => expect(mocks.createCalendar).toHaveBeenCalled());
      expect(mocks.createCalendar).toHaveBeenCalledWith({
        key: 'my-cal',
        name: null,
        timezone: 'UTC',
        working_days: [1, 2, 3, 4, 5, 6],
        holidays: [
          { date: '2026-01-01', name: 'New Year' },
          { date: '2026-12-25', name: 'Christmas' },
        ],
      });
      expect(show).toHaveBeenCalledWith(expect.objectContaining({ message: 'Calendar created', color: 'green' }));
      // Reloaded after saving
      await waitFor(() => expect(mocks.fetchCalendars).toHaveBeenCalledTimes(2));
    });

    it('removes a holiday row', async () => {
      const dialog = await openAdd();
      fireEvent.click(within(dialog).getByTestId('workflow-calendar-add-holiday'));
      expect(within(dialog).getAllByTestId('workflow-calendar-holiday-row')).toHaveLength(1);
      fireEvent.click(within(dialog).getByLabelText('Remove holiday'));
      expect(within(dialog).queryByTestId('workflow-calendar-holiday-row')).not.toBeInTheDocument();
    });

    it('refuses a calendar without a working day', async () => {
      const dialog = await openAdd();
      fireEvent.change(within(dialog).getByTestId('workflow-calendar-key'), { target: { value: 'k' } });
      for (const day of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']) fireEvent.click(within(dialog).getByLabelText(day));
      fireEvent.click(within(dialog).getByTestId('workflow-calendar-save-btn'));
      expect(await within(dialog).findByTestId('workflow-calendar-problem')).toHaveTextContent(
        'Choose at least one working day.',
      );
      expect(mocks.createCalendar).not.toHaveBeenCalled();
    });

    it('shows the server error when saving fails, or a fallback without one', async () => {
      const dialog = await openAdd();
      fireEvent.change(within(dialog).getByTestId('workflow-calendar-key'), { target: { value: 'k' } });
      mocks.createCalendar.mockRejectedValueOnce(new Error('duplicate key'));
      fireEvent.click(within(dialog).getByTestId('workflow-calendar-save-btn'));
      expect(await within(dialog).findByTestId('workflow-calendar-problem')).toHaveTextContent('duplicate key');

      mocks.createCalendar.mockRejectedValueOnce(new Error(''));
      fireEvent.click(within(dialog).getByTestId('workflow-calendar-save-btn'));
      await waitFor(() =>
        expect(within(dialog).getByTestId('workflow-calendar-problem')).toHaveTextContent(
          'Failed to save the calendar',
        ),
      );
    });

    it('closes on cancel', async () => {
      const dialog = await openAdd();
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });
  });

  describe('editing a calendar', () => {
    it('fills the dialog, keeps the key fixed and updates the calendar', async () => {
      renderManager();
      const rows = await screen.findAllByTestId('workflow-calendars-row');
      fireEvent.click(within(rows[0]).getByTestId('workflow-calendars-edit-btn'));
      const dialog = await modal();
      expect(within(dialog).getByText('Edit Calendar sg')).toBeInTheDocument();
      expect(within(dialog).getByTestId('workflow-calendar-key')).toBeDisabled();
      expect(within(dialog).getByTestId('workflow-calendar-name')).toHaveValue('Singapore');
      fireEvent.change(within(dialog).getByTestId('workflow-calendar-name'), { target: { value: 'SG' } });
      fireEvent.click(within(dialog).getByTestId('workflow-calendar-save-btn'));
      await waitFor(() =>
        expect(mocks.updateCalendar).toHaveBeenCalledWith('cal-1', {
          name: 'SG',
          timezone: 'Asia/Singapore',
          working_days: [1, 2, 3, 4, 5],
          holidays: [{ date: '2026-08-09', name: 'National Day' }],
        }),
      );
      expect(show).toHaveBeenCalledWith(expect.objectContaining({ message: 'Calendar updated' }));
    });

    it('opens an unnamed calendar with an empty name', async () => {
      renderManager();
      const rows = await screen.findAllByTestId('workflow-calendars-row');
      fireEvent.click(within(rows[1]).getByTestId('workflow-calendars-edit-btn'));
      expect(within(await modal()).getByTestId('workflow-calendar-name')).toHaveValue('');
    });
  });

  describe('deleting a calendar', () => {
    it('asks first, then deletes and reloads', async () => {
      renderManager();
      const rows = await screen.findAllByTestId('workflow-calendars-row');
      fireEvent.click(within(rows[0]).getByTestId('workflow-calendars-delete-btn'));
      expect(await modal()).toHaveTextContent('Delete calendar "sg"?');
      fireEvent.click(await screen.findByTestId('workflow-calendar-delete-confirm'));
      await waitFor(() => expect(mocks.deleteCalendar).toHaveBeenCalledWith('cal-1'));
      expect(show).toHaveBeenCalledWith(expect.objectContaining({ message: 'Calendar deleted' }));
      await waitFor(() => expect(mocks.fetchCalendars).toHaveBeenCalledTimes(2));
    });

    it('reports a failed delete and keeps the dialog', async () => {
      mocks.deleteCalendar.mockRejectedValueOnce(new Error('still used')).mockRejectedValueOnce('x');
      renderManager();
      const rows = await screen.findAllByTestId('workflow-calendars-row');
      fireEvent.click(within(rows[0]).getByTestId('workflow-calendars-delete-btn'));
      fireEvent.click(await screen.findByTestId('workflow-calendar-delete-confirm'));
      await waitFor(() =>
        expect(show).toHaveBeenCalledWith(
          expect.objectContaining({ title: 'Failed to delete the calendar', message: 'still used', color: 'red' }),
        ),
      );
      fireEvent.click(await screen.findByTestId('workflow-calendar-delete-confirm'));
      await waitFor(() =>
        expect(show).toHaveBeenLastCalledWith(expect.objectContaining({ message: 'Failed to delete the calendar' })),
      );
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });

    it('closes on cancel', async () => {
      renderManager();
      const rows = await screen.findAllByTestId('workflow-calendars-row');
      fireEvent.click(within(rows[0]).getByTestId('workflow-calendars-delete-btn'));
      fireEvent.click(within(await modal()).getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(mocks.deleteCalendar).not.toHaveBeenCalled();
    });
  });

  describe('the due-date preview', () => {
    it('runs with the working-day defaults and shows the due date', async () => {
      renderManager();
      await screen.findAllByTestId('workflow-calendars-row');
      fireEvent.change(screen.getByTestId('workflow-due-preview-from'), { target: { value: '2026-08-07' } });
      fireEvent.click(screen.getByTestId('workflow-due-preview-run'));
      await screen.findByTestId('workflow-due-preview-result');
      expect(mocks.previewDueDate).toHaveBeenCalledWith({
        from: '2026-08-07',
        days: 5,
        day_counting: 'working',
        calendar: undefined,
      });
      expect(screen.getByText('No dates skipped.')).toBeInTheDocument();
    });

    it('lists the skipped dates and uses a chosen calendar', async () => {
      mocks.previewDueDate.mockResolvedValue({
        due_at: '2026-08-14T00:00:00Z',
        skipped_dates: ['2026-08-08', '2026-08-09'],
      });
      renderManager();
      await screen.findAllByTestId('workflow-calendars-row');
      fireEvent.click(screen.getByTestId('workflow-due-preview-calendar'));
      fireEvent.click(await screen.findByRole('option', { name: 'sg', hidden: true }));
      fireEvent.click(screen.getByTestId('workflow-due-preview-run'));
      const result = await screen.findByTestId('workflow-due-preview-result');
      expect(result).toHaveTextContent('2026-08-08');
      expect(result).toHaveTextContent('2026-08-09');
      expect(mocks.previewDueDate).toHaveBeenCalledWith(expect.objectContaining({ calendar: 'sg' }));
    });

    it('counts calendar days without a calendar choice', async () => {
      renderManager();
      await screen.findAllByTestId('workflow-calendars-row');
      fireEvent.click(screen.getByTestId('workflow-due-preview-counting'));
      fireEvent.click(await screen.findByRole('option', { name: /calendar days/i, hidden: true }));
      await waitFor(() => expect(screen.queryByTestId('workflow-due-preview-calendar')).not.toBeInTheDocument());
      fireEvent.click(screen.getByTestId('workflow-due-preview-run'));
      await waitFor(() =>
        expect(mocks.previewDueDate).toHaveBeenCalledWith(expect.objectContaining({ day_counting: 'calendar' })),
      );
    });

    it('does nothing without a number of days', async () => {
      renderManager();
      await screen.findAllByTestId('workflow-calendars-row');
      fireEvent.change(screen.getByTestId('workflow-due-preview-days'), { target: { value: '' } });
      fireEvent.click(screen.getByTestId('workflow-due-preview-run'));
      expect(mocks.previewDueDate).not.toHaveBeenCalled();
    });

    it('reports a failed preview', async () => {
      mocks.previewDueDate.mockRejectedValueOnce(new Error('bad calendar')).mockRejectedValueOnce({});
      renderManager();
      await screen.findAllByTestId('workflow-calendars-row');
      fireEvent.click(screen.getByTestId('workflow-due-preview-run'));
      await waitFor(() =>
        expect(show).toHaveBeenCalledWith(
          expect.objectContaining({ title: 'Preview failed', message: 'bad calendar', color: 'red' }),
        ),
      );
      fireEvent.click(screen.getByTestId('workflow-due-preview-run'));
      await waitFor(() =>
        expect(show).toHaveBeenLastCalledWith(expect.objectContaining({ message: 'Preview failed' })),
      );
      expect(screen.queryByTestId('workflow-due-preview-result')).not.toBeInTheDocument();
    });
  });
});
