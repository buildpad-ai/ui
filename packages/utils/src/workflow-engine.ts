/**
 * Pure helpers for the Engine-only workflow surfaces of the Studio (SG Enable
 * Community Living System requests): published versions, per-state timers
 * and owning team, a command's "remark required", instance due status, and
 * the working-calendar form.
 *
 * Nothing here touches the DOM, React or the network, so every rule the
 * dialogs apply is unit-tested on its own (tests/vitest/workflow-engine.test.ts).
 *
 * The rules mirror the Engine's (buildpad-daas-go, ledger 261/262):
 *
 * - publish: at least one state, unique state names, an initial state that is
 *   a state, every `next_state` a state, no command name twice in a state,
 *   readable timers;
 * - timers: each period 0..3650 whole days, every reminder below `due_days`,
 *   reminders only with `due_days`.
 *
 * The client check is a convenience: the Engine checks again and its answer
 * is the one shown when they disagree.
 */
import type {
  WorkflowCalendarHoliday,
  WorkflowDayCounting,
  WorkflowJson,
  WorkflowJsonCommand,
  WorkflowJsonState,
  WorkflowStateOwner,
  WorkflowStateTimers,
} from '@buildpad/types';

/** Largest timer period the Engine accepts, in days. */
export const WORKFLOW_TIMER_MAX_DAYS = 3650;

// ============================================================================
// Publish checks
// ============================================================================

export type WorkflowPublishProblemCode =
  | 'noStates'
  | 'duplicateState'
  | 'initialNotState'
  | 'nextStateMissing'
  | 'duplicateCommand'
  | 'invalidTimers';

export interface WorkflowPublishProblem {
  code: WorkflowPublishProblemCode;
  /** The state the problem is in, when there is one */
  state?: string;
  /** The command the problem is in, when there is one */
  command?: string;
  /** The missing target, for `nextStateMissing` */
  target?: string;
}

/**
 * Every reason the Engine would refuse to publish this draft, in document
 * order. An empty list means the draft is a closed machine.
 */
export function findWorkflowPublishProblems(json: WorkflowJson): WorkflowPublishProblem[] {
  const problems: WorkflowPublishProblem[] = [];
  const states = Array.isArray(json.states) ? json.states : [];

  if (states.length === 0) {
    problems.push({ code: 'noStates' });
    return problems;
  }

  const names = new Set<string>();
  states.forEach((state) => {
    if (names.has(state.name)) problems.push({ code: 'duplicateState', state: state.name });
    names.add(state.name);
  });

  if (!names.has(json.initial_state)) {
    problems.push({ code: 'initialNotState', state: json.initial_state });
  }

  states.forEach((state) => {
    const commandNames = new Set<string>();
    (state.commands ?? []).forEach((command) => {
      if (commandNames.has(command.name)) {
        problems.push({ code: 'duplicateCommand', state: state.name, command: command.name });
      }
      commandNames.add(command.name);
      if (!names.has(command.next_state)) {
        problems.push({
          code: 'nextStateMissing',
          state: state.name,
          command: command.name,
          target: command.next_state,
        });
      }
    });
    if (state.timers && findStateTimersProblem(timersFormFromState(state)) !== null) {
      problems.push({ code: 'invalidTimers', state: state.name });
    }
  });

  return problems;
}

/** Whether any state of the document carries a timer period. */
export function workflowHasTimers(json: WorkflowJson): boolean {
  return (json.states ?? []).some((state) => {
    const t = state.timers;
    return Boolean(
      t &&
        (typeof t.due_days === 'number' ||
          typeof t.inactive_days === 'number' ||
          (Array.isArray(t.remind_days_before) && t.remind_days_before.length > 0)),
    );
  });
}

// ============================================================================
// State timers and owning team
// ============================================================================

/**
 * The timer fields of the State dialog. Periods are whole days; `''` (or
 * null) is "not set". `dayCounting` / `calendar` empty inherit the document's.
 */
export interface WorkflowTimersForm {
  dueDays: number | '' | null;
  /** Reminder points, days before the due date */
  remindDaysBefore: number[];
  inactiveDays: number | '' | null;
  dayCounting: WorkflowDayCounting | '';
  calendar: string;
}

export const EMPTY_TIMERS_FORM: WorkflowTimersForm = {
  dueDays: '',
  remindDaysBefore: [],
  inactiveDays: '',
  dayCounting: '',
  calendar: '',
};

function isSet(value: number | '' | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** The State dialog's timer fields for a stored state. */
export function timersFormFromState(state: WorkflowJsonState | null | undefined): WorkflowTimersForm {
  const t = state?.timers;
  if (!t || typeof t !== 'object') return { ...EMPTY_TIMERS_FORM };
  return {
    dueDays: isSet(t.due_days) ? t.due_days : '',
    remindDaysBefore: Array.isArray(t.remind_days_before)
      ? t.remind_days_before.filter((n): n is number => typeof n === 'number')
      : [],
    inactiveDays: isSet(t.inactive_days) ? t.inactive_days : '',
    dayCounting: t.day_counting === 'working' || t.day_counting === 'calendar' ? t.day_counting : '',
    calendar: typeof t.calendar === 'string' ? t.calendar : '',
  };
}

export type WorkflowTimersProblemCode =
  | 'periodOutOfRange'
  | 'reminderNeedsDue'
  | 'reminderNotBeforeDue';

/** Why the timer fields cannot be saved, or null. */
export function findStateTimersProblem(form: WorkflowTimersForm): WorkflowTimersProblemCode | null {
  // Reminders count only against a due period; leftovers without one are dropped on save
  const reminders = isSet(form.dueDays) ? form.remindDaysBefore : [];
  const periods = [form.dueDays, form.inactiveDays, ...reminders].filter(isSet);
  if (periods.some((n) => !Number.isInteger(n) || n < 0 || n > WORKFLOW_TIMER_MAX_DAYS)) {
    return 'periodOutOfRange';
  }
  if (isSet(form.dueDays) && form.remindDaysBefore.some((n) => n >= (form.dueDays as number))) {
    return 'reminderNotBeforeDue';
  }
  return null;
}

/**
 * The `timers` object to store, built on the stored one so members the
 * dialog has no field for survive; null when nothing is set.
 */
export function buildStateTimers(
  original: WorkflowStateTimers | null | undefined,
  form: WorkflowTimersForm,
): WorkflowStateTimers | null {
  const next: WorkflowStateTimers = { ...(original ?? {}) };
  delete next.due_days;
  delete next.remind_days_before;
  delete next.inactive_days;
  delete next.day_counting;
  delete next.calendar;

  if (isSet(form.dueDays)) next.due_days = form.dueDays;
  const reminders = isSet(form.dueDays)
    ? [...new Set(form.remindDaysBefore.filter(isSet))].sort((a, b) => b - a)
    : [];
  if (reminders.length > 0) next.remind_days_before = reminders;
  if (isSet(form.inactiveDays)) next.inactive_days = form.inactiveDays;
  if (form.dayCounting) next.day_counting = form.dayCounting;
  if (form.dayCounting === 'working' && form.calendar.trim()) next.calendar = form.calendar.trim();

  const periodSet = isSet(next.due_days) || isSet(next.inactive_days);
  return periodSet || Object.keys(next).some((k) => !['day_counting', 'calendar'].includes(k))
    ? next
    : null;
}

/** The owning-team fields of the State dialog. */
export interface WorkflowOwnerForm {
  role: string;
  scopeField: string;
}

export function ownerFormFromState(state: WorkflowJsonState | null | undefined): WorkflowOwnerForm {
  const o = state?.owner;
  return {
    role: o && typeof o.role === 'string' ? o.role : '',
    scopeField: o && typeof o.scope_field === 'string' ? o.scope_field : '',
  };
}

/** The `owner` object to store, or null when no role is chosen. */
export function buildStateOwner(
  original: WorkflowStateOwner | null | undefined,
  form: WorkflowOwnerForm,
): WorkflowStateOwner | null {
  if (!form.role.trim()) return null;
  const next: WorkflowStateOwner = { ...(original ?? {}), role: form.role.trim() };
  if (form.scopeField.trim()) next.scope_field = form.scopeField.trim();
  else delete next.scope_field;
  return next;
}

/**
 * The state with its Engine fields set: a key whose value is null is removed,
 * so a state saved without timers or owner is stored exactly as before.
 */
export function applyStateEngineFields(
  state: WorkflowJsonState,
  fields: { timers: WorkflowStateTimers | null; owner: WorkflowStateOwner | null },
): WorkflowJsonState {
  const next: WorkflowJsonState = { ...state };
  if (fields.timers) next.timers = fields.timers;
  else delete next.timers;
  if (fields.owner) next.owner = fields.owner;
  else delete next.owner;
  return next;
}

/**
 * Parse a list of whole days typed as text ("7, 3 1") into numbers. Anything
 * that is not a whole number is returned in `invalid`.
 */
export function parseDayList(text: string): { days: number[]; invalid: string[] } {
  const days: number[] = [];
  const invalid: string[] = [];
  text
    .split(/[\s,;]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .forEach((part) => {
      if (/^\d+$/.test(part)) days.push(Number.parseInt(part, 10));
      else invalid.push(part);
    });
  return { days, invalid };
}

// ============================================================================
// Command: remark required
// ============================================================================

/**
 * The command with `remark_required` as the dialog's switch says. Off removes
 * the key unless the stored command carried it, so a command saved unchanged
 * is not an edit and a command that never had the key is stored as before.
 */
export function applyRemarkRequired(
  original: WorkflowJsonCommand | null,
  command: WorkflowJsonCommand,
  required: boolean,
): WorkflowJsonCommand {
  const next: WorkflowJsonCommand = { ...command };
  if (required) next.remark_required = true;
  else if (original && Object.prototype.hasOwnProperty.call(original, 'remark_required')) {
    next.remark_required = false;
  } else delete next.remark_required;
  return next;
}

// ============================================================================
// Instance due status
// ============================================================================

export type WorkflowDueStatus = 'none' | 'onTrack' | 'dueSoon' | 'overdue';

/**
 * Where an instance stands against its due date at `now`: overdue once
 * `due_at` has passed; due soon once its first reminder point has passed (or
 * when the reminder points are spent, `next_reminder_at` is null, and a due
 * date remains). A terminated instance, or one without a due date, has none.
 */
export function workflowDueStatus(
  instance: { due_at?: string | null; next_reminder_at?: string | null; terminated?: boolean },
  now: Date = new Date(),
): WorkflowDueStatus {
  if (instance.terminated || !instance.due_at) return 'none';
  const due = Date.parse(instance.due_at);
  if (Number.isNaN(due)) return 'none';
  if (due <= now.getTime()) return 'overdue';
  if (instance.next_reminder_at) {
    const reminder = Date.parse(instance.next_reminder_at);
    return !Number.isNaN(reminder) && reminder <= now.getTime() ? 'dueSoon' : 'onTrack';
  }
  return 'onTrack';
}

// ============================================================================
// Working calendar form
// ============================================================================

/** ISO weekday numbers, Monday first. */
export const ISO_WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

/** Calendar keys the Engine accepts. */
export const WORKFLOW_CALENDAR_KEY_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;

export type WorkflowCalendarProblemCode =
  | 'keyRequired'
  | 'keyInvalid'
  | 'keyReserved'
  | 'noWorkingDay'
  | 'holidayDateInvalid'
  | 'holidayNameRequired'
  | 'holidayDuplicate';

/** Why a calendar cannot be saved, or null. `key` is checked only on create. */
export function findWorkflowCalendarProblem(form: {
  key?: string;
  workingDays: number[];
  holidays: WorkflowCalendarHoliday[];
}): WorkflowCalendarProblemCode | null {
  if (form.key !== undefined) {
    const key = form.key.trim();
    if (!key) return 'keyRequired';
    if (key.length > 64 || !WORKFLOW_CALENDAR_KEY_PATTERN.test(key)) return 'keyInvalid';
    if (key === 'default') return 'keyReserved';
  }
  if (form.workingDays.length === 0) return 'noWorkingDay';
  const seen = new Set<string>();
  for (const holiday of form.holidays) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(holiday.date) || Number.isNaN(Date.parse(holiday.date))) {
      return 'holidayDateInvalid';
    }
    if (!holiday.name.trim()) return 'holidayNameRequired';
    if (seen.has(holiday.date)) return 'holidayDuplicate';
    seen.add(holiday.date);
  }
  return null;
}

/** Holidays in date order, names trimmed. */
export function sortHolidays(holidays: WorkflowCalendarHoliday[]): WorkflowCalendarHoliday[] {
  return holidays
    .map((h) => ({ date: h.date, name: h.name.trim() }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
