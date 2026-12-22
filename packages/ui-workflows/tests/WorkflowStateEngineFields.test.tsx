/**
 * WorkflowStateEngineFields unit tests: the owning-team fields with and
 * without a role list, the timer fields, reminder parsing, day counting and
 * the calendar picker with and without a calendar list. The component is
 * controlled, so it is rendered inside a small stateful harness.
 */
import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { describe, it, expect, vi } from 'vitest';
import { EMPTY_TIMERS_FORM, type WorkflowOwnerForm, type WorkflowTimersForm } from '@buildpad/utils';
import { workflowsEngineDefaults as t } from '../../utils/src/i18n/namespaces/workflows-engine';
import { WorkflowStateEngineFields, type WorkflowRoleOption } from '../src/WorkflowStateEngineFields';

interface HarnessProps {
  owner?: WorkflowOwnerForm;
  timers?: WorkflowTimersForm;
  roles?: WorkflowRoleOption[] | null;
  calendars?: string[] | null;
  timersError?: string;
  onOwner?: (o: WorkflowOwnerForm) => void;
  onTimers?: (t: WorkflowTimersForm) => void;
  onRemindersInvalid?: (invalid: boolean) => void;
}

function Harness({
  owner: initialOwner = { role: '', scopeField: '' },
  timers: initialTimers = { ...EMPTY_TIMERS_FORM },
  roles = null,
  calendars = null,
  timersError,
  onOwner,
  onTimers,
  onRemindersInvalid,
}: HarnessProps) {
  const [owner, setOwner] = useState(initialOwner);
  const [timers, setTimers] = useState(initialTimers);
  return (
    <WorkflowStateEngineFields
      owner={owner}
      onOwnerChange={(o) => {
        setOwner(o);
        onOwner?.(o);
      }}
      timers={timers}
      onTimersChange={(next) => {
        setTimers(next);
        onTimers?.(next);
      }}
      roles={roles}
      calendars={calendars}
      timersError={timersError}
      onRemindersInvalid={onRemindersInvalid}
      t={t}
    />
  );
}

const ui = (props: HarnessProps = {}) =>
  render(
    <MantineProvider>
      <Harness {...props} />
    </MantineProvider>,
  );

const pick = async (testId: string, name: string | RegExp) => {
  fireEvent.click(screen.getByTestId(testId));
  fireEvent.click(await screen.findByRole('option', { name, hidden: true }));
};

describe('WorkflowStateEngineFields', () => {
  describe('the owning team', () => {
    it('is a text field when the roles cannot be read, and enables the scope field once set', () => {
      const onOwner = vi.fn();
      ui({ onOwner });
      const scope = screen.getByTestId('workflow-state-owner-scope-field');
      expect(scope).toBeDisabled();
      expect(screen.getByText(t.stateModal.rolesUnavailable)).toBeInTheDocument();
      fireEvent.change(screen.getByTestId('workflow-state-owner-role'), { target: { value: 'role-x' } });
      expect(onOwner).toHaveBeenLastCalledWith({ role: 'role-x', scopeField: '' });
      expect(scope).not.toBeDisabled();
      fireEvent.change(scope, { target: { value: 'org' } });
      expect(onOwner).toHaveBeenLastCalledWith({ role: 'role-x', scopeField: 'org' });
    });

    it('picks a role from the list, naming a nameless one by its id', async () => {
      const onOwner = vi.fn();
      ui({ roles: [{ id: 'r1', name: 'Editors' }, { id: 'r2', name: '' }], onOwner });
      await pick('workflow-state-owner-role', 'Editors');
      expect(onOwner).toHaveBeenLastCalledWith({ role: 'r1', scopeField: '' });
      await pick('workflow-state-owner-role', 'r2');
      expect(onOwner).toHaveBeenLastCalledWith({ role: 'r2', scopeField: '' });
    });

    it('keeps a stored role that the list does not hold', async () => {
      ui({ owner: { role: 'gone', scopeField: '' }, roles: [{ id: 'r1', name: 'Editors' }] });
      expect(screen.getByTestId('workflow-state-owner-role')).toHaveValue('gone');
      fireEvent.click(screen.getByTestId('workflow-state-owner-role'));
      expect(await screen.findByRole('option', { name: 'gone', hidden: true })).toBeInTheDocument();
    });
  });

  describe('the timers', () => {
    it('takes due and inactivity days, and clears a field to empty', () => {
      const onTimers = vi.fn();
      ui({ onTimers });
      const remind = screen.getByTestId('workflow-state-remind-days');
      expect(remind).toBeDisabled();
      fireEvent.change(screen.getByTestId('workflow-state-due-days'), { target: { value: '10' } });
      expect(onTimers).toHaveBeenLastCalledWith(expect.objectContaining({ dueDays: 10 }));
      expect(remind).not.toBeDisabled();
      fireEvent.change(screen.getByTestId('workflow-state-inactive-days'), { target: { value: '4' } });
      expect(onTimers).toHaveBeenLastCalledWith(expect.objectContaining({ inactiveDays: 4 }));
      fireEvent.change(screen.getByTestId('workflow-state-inactive-days'), { target: { value: '' } });
      expect(onTimers).toHaveBeenLastCalledWith(expect.objectContaining({ inactiveDays: '' }));
    });

    it('parses the reminder list and flags text that is not a list of days', () => {
      const onTimers = vi.fn();
      const onRemindersInvalid = vi.fn();
      ui({ timers: { ...EMPTY_TIMERS_FORM, dueDays: 10, remindDaysBefore: [3] }, onTimers, onRemindersInvalid });
      const remind = screen.getByTestId('workflow-state-remind-days');
      expect(remind).toHaveValue('3');
      fireEvent.change(remind, { target: { value: '5, 1' } });
      expect(onRemindersInvalid).toHaveBeenLastCalledWith(false);
      expect(onTimers).toHaveBeenLastCalledWith(expect.objectContaining({ remindDaysBefore: [5, 1] }));

      onTimers.mockClear();
      fireEvent.change(remind, { target: { value: '5, soon' } });
      expect(onRemindersInvalid).toHaveBeenLastCalledWith(true);
      expect(onTimers).not.toHaveBeenCalled();
      expect(screen.getByText(t.stateModal.validation.remindersInvalid)).toBeInTheDocument();
    });

    it('disables reminders while the due period is null', () => {
      ui({ timers: { ...EMPTY_TIMERS_FORM, dueDays: null } });
      expect(screen.getByTestId('workflow-state-remind-days')).toBeDisabled();
    });

    it('shows a refused timer field', () => {
      ui({ timersError: 'Bad timers' });
      expect(screen.getByTestId('workflow-state-timers-error')).toHaveTextContent('Bad timers');
    });
  });

  describe('day counting and the calendar', () => {
    it('offers a calendar only for working days, from the list', async () => {
      const onTimers = vi.fn();
      ui({ calendars: ['sg'], onTimers });
      expect(screen.queryByTestId('workflow-state-calendar')).not.toBeInTheDocument();
      await pick('workflow-state-day-counting', t.timing.workingDays);
      expect(onTimers).toHaveBeenLastCalledWith(expect.objectContaining({ dayCounting: 'working' }));
      await pick('workflow-state-calendar', 'sg');
      expect(onTimers).toHaveBeenLastCalledWith(expect.objectContaining({ calendar: 'sg' }));
      await pick('workflow-state-day-counting', t.timing.inherit);
      expect(onTimers).toHaveBeenLastCalledWith(expect.objectContaining({ dayCounting: '' }));
    });

    it('keeps a stored calendar that the list does not hold', async () => {
      ui({ calendars: ['sg'], timers: { ...EMPTY_TIMERS_FORM, dayCounting: 'working', calendar: 'old' } });
      fireEvent.click(screen.getByTestId('workflow-state-calendar'));
      expect(await screen.findByRole('option', { name: 'old', hidden: true })).toBeInTheDocument();
    });

    it('is a text field when the calendars cannot be read', () => {
      const onTimers = vi.fn();
      ui({ timers: { ...EMPTY_TIMERS_FORM, dayCounting: 'working' }, onTimers });
      expect(screen.getByText(t.timing.calendarsUnavailable)).toBeInTheDocument();
      fireEvent.change(screen.getByTestId('workflow-state-calendar'), { target: { value: 'my-cal' } });
      expect(onTimers).toHaveBeenLastCalledWith(expect.objectContaining({ calendar: 'my-cal' }));
    });
  });
});
