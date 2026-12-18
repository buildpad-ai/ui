'use client';

/**
 * Hook for the Engine's per-tenant working calendars
 * (`/api/workflow-calendars`) and its due-date preview.
 *
 * Engine only (DAAS_BACKEND=go): the Supabase backend serves none of these
 * routes. Calendar CRUD is for administrators of the tenant; the preview is
 * open to any signed-in user of the tenant because it answers only dates.
 *
 * Follows the conventions of the other workflow hooks: `'use client'`,
 * `loading` / `error` state through `useDaaSRequest`, `useCallback` methods,
 * `apiRequest` transport, and a `DaaSRequestError` on every failure.
 */

import { useCallback } from 'react';
import { apiRequest } from '@buildpad/services';
import type {
  WorkflowCalendarInput,
  WorkflowCalendarRecord,
  WorkflowDuePreviewRequest,
  WorkflowDuePreviewResult,
} from '@buildpad/types';
import { readDaaSRecord, useDaaSRequest } from './daasRequest';

const BASE_PATH = '/api/workflow-calendars';

const NOT_FOUND = 'Working calendar not found';

/** The key of the built-in calendar (Monday to Friday, UTC, no holidays). */
export const DEFAULT_WORKFLOW_CALENDAR_KEY = 'default';

/** A calendar as stored, with its holidays in date order. */
function readCalendar(row: WorkflowCalendarRecord): WorkflowCalendarRecord {
  return {
    ...row,
    working_days: Array.isArray(row.working_days) ? row.working_days : [],
    holidays: Array.isArray(row.holidays)
      ? [...row.holidays].sort((a, b) => a.date.localeCompare(b.date))
      : [],
  };
}

export function useWorkflowCalendars() {
  const { loading, error, errorInfo, run } = useDaaSRequest();

  /** Every stored calendar (the built-in `default` is not listed). */
  const fetchCalendars = useCallback(
    (): Promise<WorkflowCalendarRecord[]> =>
      run(async () => {
        const result = await apiRequest<{ data?: unknown }>(BASE_PATH);
        const rows = Array.isArray(result?.data) ? (result.data as WorkflowCalendarRecord[]) : [];
        return rows.map(readCalendar).sort((a, b) => a.key.localeCompare(b.key));
      }),
    [run],
  );

  /** Create a calendar; `key` is required and unique (`default` is reserved). */
  const createCalendar = useCallback(
    (input: WorkflowCalendarInput): Promise<WorkflowCalendarRecord> =>
      run(async () => {
        const result = await apiRequest(BASE_PATH, { method: 'POST', body: JSON.stringify(input) });
        return readCalendar(readDaaSRecord<WorkflowCalendarRecord>(result, NOT_FOUND));
      }),
    [run],
  );

  /** Update a calendar: the members given replace the stored ones (`holidays` the whole list). */
  const updateCalendar = useCallback(
    (id: string, input: WorkflowCalendarInput): Promise<WorkflowCalendarRecord> =>
      run(async () => {
        // The key cannot change after create
        const { key: _key, ...rest } = input;
        void _key;
        const result = await apiRequest(`${BASE_PATH}/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(rest),
        });
        return readCalendar(readDaaSRecord<WorkflowCalendarRecord>(result, NOT_FOUND));
      }),
    [run],
  );

  /** Delete a calendar; refused (`kind: 'invalid'`) while a workflow names it. */
  const deleteCalendar = useCallback(
    (id: string): Promise<void> =>
      run(async () => {
        await apiRequest(`${BASE_PATH}/${encodeURIComponent(id)}`, { method: 'DELETE' });
      }),
    [run],
  );

  /** From `from` add `days`, counted exactly as a state's timers are. */
  const previewDueDate = useCallback(
    (request: WorkflowDuePreviewRequest): Promise<WorkflowDuePreviewResult> =>
      run(async () => {
        const body: WorkflowDuePreviewRequest = { from: request.from, days: request.days };
        if (request.day_counting) body.day_counting = request.day_counting;
        if (request.day_counting === 'working' && request.calendar) body.calendar = request.calendar;
        const result = await apiRequest(`${BASE_PATH}/preview`, { method: 'POST', body: JSON.stringify(body) });
        const data = readDaaSRecord<WorkflowDuePreviewResult>(result, NOT_FOUND);
        return { ...data, skipped_dates: Array.isArray(data.skipped_dates) ? data.skipped_dates : [] };
      }),
    [run],
  );

  return {
    loading,
    error,
    errorInfo,
    fetchCalendars,
    createCalendar,
    updateCalendar,
    deleteCalendar,
    previewDueDate,
  };
}

export default useWorkflowCalendars;
