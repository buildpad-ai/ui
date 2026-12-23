'use client';

/**
 * The Engine-only fields of the Add/Edit State dialog: the state's owning
 * team (a role held at the record's scope node) and its timers (due period,
 * reminder points, optional inactivity period, day-counting override).
 *
 * Controlled: the dialog owns the values and builds the stored `owner` and
 * `timers` with `buildStateOwner` / `buildStateTimers` on save.
 */

import React, { useState } from 'react';
import { Divider, Group, NumberInput, Select, Stack, Text, TextInput } from '@mantine/core';
import type { WorkflowDayCounting } from '@buildpad/types';
import {
  parseDayList,
  WORKFLOW_TIMER_MAX_DAYS,
  type WorkflowOwnerForm,
  type WorkflowTimersForm,
  type WorkflowsEngineTranslations,
} from '@buildpad/utils';

/** A role the Owning role picker offers. */
export interface WorkflowRoleOption {
  id: string;
  name: string;
}

export interface WorkflowStateEngineFieldsProps {
  owner: WorkflowOwnerForm;
  onOwnerChange: (owner: WorkflowOwnerForm) => void;
  timers: WorkflowTimersForm;
  onTimersChange: (timers: WorkflowTimersForm) => void;
  /** The roles to choose from; null while unknown or when they cannot be read (a text field is shown). */
  roles: WorkflowRoleOption[] | null;
  /** Calendar keys to choose from (besides the built-in default); null when they cannot be read. */
  calendars: string[] | null;
  /** Calendar names by key, for the picker labels. */
  calendarNames?: Record<string, string> | null;
  /** The message of a refused timer field, if any */
  timersError?: string;
  /** Called when the reminder text does not parse (true) or parses again (false) */
  onRemindersInvalid?: (invalid: boolean) => void;
  t: WorkflowsEngineTranslations;
}

function toNumberOrEmpty(value: string | number): number | '' {
  return typeof value === 'number' && Number.isFinite(value) ? value : '';
}

export const WorkflowStateEngineFields: React.FC<WorkflowStateEngineFieldsProps> = ({
  owner,
  onOwnerChange,
  timers,
  onTimersChange,
  roles,
  calendars,
  calendarNames,
  timersError,
  onRemindersInvalid,
  t,
}) => {
  const [reminderText, setReminderText] = useState(() => timers.remindDaysBefore.join(', '));
  const [reminderInvalid, setReminderInvalid] = useState(false);

  const roleOptions = (roles ?? []).map((role) => ({ value: role.id, label: role.name || role.id }));
  // A stored role the list does not hold stays choosable, shown by its id
  if (owner.role && roles && !roles.some((r) => r.id === owner.role)) {
    roleOptions.unshift({ value: owner.role, label: owner.role });
  }

  const countingOptions = [
    { value: '', label: t.timing.inherit },
    { value: 'calendar', label: t.timing.calendarDays },
    { value: 'working', label: t.timing.workingDays },
  ];
  const calendarOptions = [
    { value: '', label: t.timing.defaultCalendar },
    ...(calendars ?? []).map((key) => ({ value: key, label: calendarNames?.[key] ? `${calendarNames[key]} (${key})` : key })),
  ];
  if (timers.calendar && calendars && !calendars.includes(timers.calendar)) {
    calendarOptions.push({ value: timers.calendar, label: timers.calendar });
  }

  return (
    <Stack gap="sm" data-testid="workflow-state-engine-fields">
      <Divider label={t.stateModal.ownerSection} labelPosition="left" />
      {roles ? (
        <Select
          label={t.stateModal.ownerRole}
          description={t.stateModal.ownerRoleDescription}
          placeholder={t.stateModal.ownerRolePlaceholder}
          data={roleOptions}
          value={owner.role || null}
          onChange={(value) => onOwnerChange({ ...owner, role: value ?? '' })}
          clearable
          searchable
          data-testid="workflow-state-owner-role"
        />
      ) : (
        <TextInput
          label={t.stateModal.ownerRole}
          description={t.stateModal.rolesUnavailable}
          placeholder={t.stateModal.ownerRolePlaceholder}
          value={owner.role}
          onChange={(e) => onOwnerChange({ ...owner, role: e.currentTarget.value })}
          data-testid="workflow-state-owner-role"
        />
      )}
      <TextInput
        label={t.stateModal.scopeField}
        description={t.stateModal.scopeFieldDescription}
        value={owner.scopeField}
        onChange={(e) => onOwnerChange({ ...owner, scopeField: e.currentTarget.value })}
        disabled={!owner.role}
        data-testid="workflow-state-owner-scope-field"
      />

      <Divider label={t.stateModal.timersSection} labelPosition="left" />
      <Group grow align="flex-start">
        <NumberInput
          label={t.stateModal.dueDays}
          description={t.stateModal.dueDaysDescription}
          min={0}
          max={WORKFLOW_TIMER_MAX_DAYS}
          allowDecimal={false}
          value={timers.dueDays ?? ''}
          onChange={(value) => {
            const dueDays = toNumberOrEmpty(value);
            if (dueDays === '') {
              // No due period means no reminders: a state may have no SLA at all
              setReminderText('');
              setReminderInvalid(false);
              onRemindersInvalid?.(false);
              onTimersChange({ ...timers, dueDays, remindDaysBefore: [] });
              return;
            }
            onTimersChange({ ...timers, dueDays });
          }}
          data-testid="workflow-state-due-days"
        />
        <NumberInput
          label={t.stateModal.inactiveDays}
          description={t.stateModal.inactiveDaysDescription}
          min={0}
          max={WORKFLOW_TIMER_MAX_DAYS}
          allowDecimal={false}
          value={timers.inactiveDays ?? ''}
          onChange={(value) => onTimersChange({ ...timers, inactiveDays: toNumberOrEmpty(value) })}
          data-testid="workflow-state-inactive-days"
        />
      </Group>
      <TextInput
        label={t.stateModal.remindDays}
        description={t.stateModal.remindDaysDescription}
        placeholder={t.stateModal.remindDaysPlaceholder}
        value={reminderText}
        onChange={(e) => {
          const text = e.currentTarget.value;
          setReminderText(text);
          const parsed = parseDayList(text);
          const invalid = parsed.invalid.length > 0;
          setReminderInvalid(invalid);
          onRemindersInvalid?.(invalid);
          if (!invalid) onTimersChange({ ...timers, remindDaysBefore: parsed.days });
        }}
        error={reminderInvalid ? t.stateModal.validation.remindersInvalid : undefined}
        disabled={timers.dueDays === '' || timers.dueDays === null}
        data-testid="workflow-state-remind-days"
      />
      <Group grow align="flex-start">
        <Select
          label={t.stateModal.dayCounting}
          data={countingOptions}
          value={timers.dayCounting}
          onChange={(value) =>
            onTimersChange({ ...timers, dayCounting: (value ?? '') as WorkflowDayCounting | '' })
          }
          allowDeselect={false}
          data-testid="workflow-state-day-counting"
        />
        {timers.dayCounting === 'working' &&
          (calendars ? (
            <Select
              label={t.stateModal.calendar}
              data={calendarOptions}
              value={timers.calendar}
              onChange={(value) => onTimersChange({ ...timers, calendar: value ?? '' })}
              allowDeselect={false}
              data-testid="workflow-state-calendar"
            />
          ) : (
            <TextInput
              label={t.stateModal.calendar}
              description={t.timing.calendarsUnavailable}
              value={timers.calendar}
              onChange={(e) => onTimersChange({ ...timers, calendar: e.currentTarget.value })}
              data-testid="workflow-state-calendar"
            />
          ))}
      </Group>
      {timersError && (
        <Text size="sm" c="red" role="alert" data-testid="workflow-state-timers-error">
          {timersError}
        </Text>
      )}
    </Stack>
  );
};

export default WorkflowStateEngineFields;
