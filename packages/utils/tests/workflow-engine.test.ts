/**
 * Logic of the Engine-only workflow surfaces of the Studio
 * (lib/buildpad/workflow-engine.ts): the publish checks, a state's timers and
 * owning team, a command's "remark required", an instance's due status, the
 * working-calendar form, and the system-managed cron job marker. Also checks
 * that the English and Indonesian catalogs of the new strings hold the same
 * keys.
 *
 * The rules mirror the Engine's (buildpad-daas-go ledger 261/262); the Engine
 * checks again, so these only decide what the dialogs refuse before sending.
 */
import { describe, it, expect } from 'vitest';
import type { WorkflowJson, WorkflowJsonCommand, WorkflowJsonState } from '@buildpad/types';
import { isManagedCronJob } from '@buildpad/types';
import {
  applyRemarkRequired,
  applyStateEngineFields,
  buildStateOwner,
  buildStateTimers,
  EMPTY_TIMERS_FORM,
  findStateTimersProblem,
  findWorkflowCalendarProblem,
  findWorkflowPublishProblems,
  ownerFormFromState,
  parseDayList,
  sortHolidays,
  timersFormFromState,
  workflowDueStatus,
  workflowHasTimers,
} from '../src/workflow-engine';
import { workflowsEngineDefaults, workflowsEngineId } from '../src/i18n/namespaces/workflows-engine';
import { cronDefaults, cronId } from '../src/i18n/namespaces/cron';

function command(name: string, next: string, extra: Partial<WorkflowJsonCommand> = {}): WorkflowJsonCommand {
  return { name, next_state: next, actions: [], policies: [], ...extra };
}

function state(name: string, commands: WorkflowJsonCommand[] = [], extra: Partial<WorkflowJsonState> = {}): WorkflowJsonState {
  return { name, commands, isEndState: false, ...extra };
}

describe('findWorkflowPublishProblems', () => {
  it('passes a closed machine', () => {
    const json: WorkflowJson = {
      initial_state: 'Draft',
      states: [state('Draft', [command('Submit', 'Review')]), state('Review', [command('Approve', 'Done')]), state('Done', [], { isEndState: true })],
    };
    expect(findWorkflowPublishProblems(json)).toEqual([]);
  });

  it('refuses a machine without states', () => {
    expect(findWorkflowPublishProblems({ initial_state: '', states: [] })).toEqual([{ code: 'noStates' }]);
  });

  it('names every problem: duplicate state, missing initial, dangling target, duplicate command, bad timers', () => {
    const json: WorkflowJson = {
      initial_state: 'Start',
      states: [
        state('A', [command('Go', 'B'), command('Go', 'Nowhere')]),
        state('A'),
        state('B', [], { timers: { due_days: 2, remind_days_before: [3] } }),
      ],
    };
    const codes = findWorkflowPublishProblems(json).map((p) => p.code);
    expect(codes).toEqual(['duplicateState', 'initialNotState', 'duplicateCommand', 'nextStateMissing', 'invalidTimers']);
    const missing = findWorkflowPublishProblems(json).find((p) => p.code === 'nextStateMissing');
    expect(missing).toEqual({ code: 'nextStateMissing', state: 'A', command: 'Go', target: 'Nowhere' });
  });
});

describe('workflowHasTimers', () => {
  it('is true only when a state carries a period', () => {
    expect(workflowHasTimers({ initial_state: 'A', states: [state('A')] })).toBe(false);
    expect(workflowHasTimers({ initial_state: 'A', states: [state('A', [], { timers: { day_counting: 'working' } })] })).toBe(false);
    expect(workflowHasTimers({ initial_state: 'A', states: [state('A', [], { timers: { inactive_days: 5 } })] })).toBe(true);
  });
});

describe('state timers', () => {
  it('reads a stored state into the form, and an absent one as empty', () => {
    expect(timersFormFromState(null)).toEqual(EMPTY_TIMERS_FORM);
    expect(
      timersFormFromState(state('A', [], { timers: { due_days: 10, remind_days_before: [3, 1], day_counting: 'working', calendar: 'sg' } })),
    ).toEqual({ dueDays: 10, remindDaysBefore: [3, 1], inactiveDays: '', dayCounting: 'working', calendar: 'sg' });
  });

  it('refuses periods out of range and reminders that do not precede the due date', () => {
    expect(findStateTimersProblem({ ...EMPTY_TIMERS_FORM, dueDays: 3651 })).toBe('periodOutOfRange');
    expect(findStateTimersProblem({ ...EMPTY_TIMERS_FORM, dueDays: -1 })).toBe('periodOutOfRange');
    expect(findStateTimersProblem({ ...EMPTY_TIMERS_FORM, remindDaysBefore: [1] })).toBeNull();
    expect(findStateTimersProblem({ ...EMPTY_TIMERS_FORM, dueDays: 3, remindDaysBefore: [3] })).toBe('reminderNotBeforeDue');
    expect(findStateTimersProblem({ ...EMPTY_TIMERS_FORM, dueDays: 3, remindDaysBefore: [2, 1] })).toBeNull();
    expect(findStateTimersProblem(EMPTY_TIMERS_FORM)).toBeNull();
  });

  it('builds the stored object on the original, dropping what is not set', () => {
    expect(buildStateTimers(null, EMPTY_TIMERS_FORM)).toBeNull();
    // Leftover reminders without a due period are dropped: a state may have no SLA
    expect(buildStateTimers({ due_days: 4, remind_days_before: [1] }, { ...EMPTY_TIMERS_FORM, remindDaysBefore: [1] })).toBeNull();
    expect(
      buildStateTimers({ due_days: 4, custom: 'kept' }, { ...EMPTY_TIMERS_FORM, dueDays: 5, remindDaysBefore: [1, 2, 2] }),
    ).toEqual({ custom: 'kept', due_days: 5, remind_days_before: [2, 1] });
    // An override without a period has nothing to count
    expect(buildStateTimers(null, { ...EMPTY_TIMERS_FORM, dayCounting: 'working', calendar: 'sg' })).toBeNull();
    // The calendar goes only with working days
    expect(buildStateTimers(null, { ...EMPTY_TIMERS_FORM, dueDays: 2, dayCounting: 'calendar', calendar: 'sg' })).toEqual({
      due_days: 2,
      day_counting: 'calendar',
    });
    expect(buildStateTimers(null, { ...EMPTY_TIMERS_FORM, dueDays: 2, dayCounting: 'working', calendar: ' sg ' })).toEqual({
      due_days: 2,
      day_counting: 'working',
      calendar: 'sg',
    });
  });

  it('parses a typed reminder list', () => {
    expect(parseDayList('3, 1 ;7')).toEqual({ days: [3, 1, 7], invalid: [] });
    expect(parseDayList('2, x, 1.5')).toEqual({ days: [2], invalid: ['x', '1.5'] });
    expect(parseDayList('  ')).toEqual({ days: [], invalid: [] });
  });
});

describe('state owner', () => {
  it('reads, builds and clears the owning team', () => {
    expect(ownerFormFromState(state('A'))).toEqual({ role: '', scopeField: '' });
    expect(buildStateOwner(null, { role: '', scopeField: 'org' })).toBeNull();
    expect(buildStateOwner(null, { role: 'r1', scopeField: ' org_unit ' })).toEqual({ role: 'r1', scope_field: 'org_unit' });
    expect(buildStateOwner({ role: 'r0', scope_field: 'x', note: 1 }, { role: 'r1', scopeField: '' })).toEqual({ role: 'r1', note: 1 });
  });

  it('stores a state without owner or timers exactly as before', () => {
    const plain = state('A', [], { position: { x: 1, y: 2 } });
    expect(applyStateEngineFields(plain, { timers: null, owner: null })).toEqual(plain);
    const withBoth = applyStateEngineFields(plain, { timers: { due_days: 1 }, owner: { role: 'r' } });
    expect(withBoth).toEqual({ ...plain, timers: { due_days: 1 }, owner: { role: 'r' } });
    expect(applyStateEngineFields(withBoth, { timers: null, owner: null })).toEqual(plain);
  });
});

describe('applyRemarkRequired', () => {
  const base = command('Approve', 'Done');

  it('sets the key when on, and leaves a command that never had it untouched when off', () => {
    expect(applyRemarkRequired(null, base, true)).toEqual({ ...base, remark_required: true });
    expect(applyRemarkRequired(null, base, false)).toEqual(base);
    expect('remark_required' in applyRemarkRequired(base, base, false)).toBe(false);
  });

  it('keeps an explicit false of the stored command', () => {
    const stored = { ...base, remark_required: true };
    expect(applyRemarkRequired(stored, stored, false)).toEqual({ ...base, remark_required: false });
  });
});

describe('workflowDueStatus', () => {
  const now = new Date('2026-12-15T12:00:00Z');

  it('reads none, on track, due soon and overdue', () => {
    expect(workflowDueStatus({}, now)).toBe('none');
    expect(workflowDueStatus({ due_at: '2026-12-14T00:00:00Z', terminated: true }, now)).toBe('none');
    expect(workflowDueStatus({ due_at: '2026-12-14T00:00:00Z' }, now)).toBe('overdue');
    expect(workflowDueStatus({ due_at: '2026-12-20T00:00:00Z', next_reminder_at: '2026-12-18T00:00:00Z' }, now)).toBe('onTrack');
    expect(workflowDueStatus({ due_at: '2026-12-20T00:00:00Z', next_reminder_at: '2026-12-15T00:00:00Z' }, now)).toBe('dueSoon');
    expect(workflowDueStatus({ due_at: '2026-12-20T00:00:00Z', next_reminder_at: null }, now)).toBe('onTrack');
    expect(workflowDueStatus({ due_at: 'not a date' }, now)).toBe('none');
  });
});

describe('working calendar form', () => {
  it('checks the key on create only', () => {
    const ok = { workingDays: [1, 2, 3, 4, 5], holidays: [] };
    expect(findWorkflowCalendarProblem({ ...ok, key: '' })).toBe('keyRequired');
    expect(findWorkflowCalendarProblem({ ...ok, key: 'SG' })).toBe('keyInvalid');
    expect(findWorkflowCalendarProblem({ ...ok, key: '-sg' })).toBe('keyInvalid');
    expect(findWorkflowCalendarProblem({ ...ok, key: 'default' })).toBe('keyReserved');
    expect(findWorkflowCalendarProblem({ ...ok, key: 'sg-2027' })).toBeNull();
    expect(findWorkflowCalendarProblem(ok)).toBeNull();
  });

  it('needs a working day and well-formed, unique, named holidays', () => {
    expect(findWorkflowCalendarProblem({ workingDays: [], holidays: [] })).toBe('noWorkingDay');
    expect(findWorkflowCalendarProblem({ workingDays: [1], holidays: [{ date: '2027-13-40', name: 'x' }] })).toBe('holidayDateInvalid');
    expect(findWorkflowCalendarProblem({ workingDays: [1], holidays: [{ date: '', name: 'x' }] })).toBe('holidayDateInvalid');
    expect(findWorkflowCalendarProblem({ workingDays: [1], holidays: [{ date: '2027-01-01', name: ' ' }] })).toBe('holidayNameRequired');
    expect(
      findWorkflowCalendarProblem({
        workingDays: [1],
        holidays: [
          { date: '2027-01-01', name: 'New Year' },
          { date: '2027-01-01', name: 'Again' },
        ],
      }),
    ).toBe('holidayDuplicate');
  });

  it('sorts holidays by date and trims names', () => {
    expect(
      sortHolidays([
        { date: '2027-08-09', name: ' National Day ' },
        { date: '2027-01-01', name: 'New Year' },
      ]),
    ).toEqual([
      { date: '2027-01-01', name: 'New Year' },
      { date: '2027-08-09', name: 'National Day' },
    ]);
  });
});

describe('isManagedCronJob', () => {
  it('is true only for a job with managed_by', () => {
    expect(isManagedCronJob({ managed_by: 'workflow-timers' })).toBe(true);
    expect(isManagedCronJob({ managed_by: null })).toBe(false);
    expect(isManagedCronJob({ managed_by: '' })).toBe(false);
    expect(isManagedCronJob({})).toBe(false);
    expect(isManagedCronJob(null)).toBe(false);
  });
});

function keyPaths(value: unknown, prefix = ''): string[] {
  if (!value || typeof value !== 'object') return [prefix];
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    keyPaths(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe('catalog parity', () => {
  it('the Indonesian workflows.engine catalog has exactly the English keys', () => {
    expect(keyPaths(workflowsEngineId).sort()).toEqual(keyPaths(workflowsEngineDefaults).sort());
  });

  it('the Indonesian cron.managed strings have exactly the English keys', () => {
    expect(keyPaths(cronId.managed).sort()).toEqual(keyPaths(cronDefaults.managed).sort());
  });
});
