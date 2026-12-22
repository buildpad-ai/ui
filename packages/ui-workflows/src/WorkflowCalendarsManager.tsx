'use client';

/**
 * Working calendars (Engine only): the tenant's working weeks and holidays,
 * used by workflows whose timers count working days, and the due-date
 * preview ("from X add N days").
 *
 * Calendar CRUD is for administrators of the tenant
 * (`/api/workflow-calendars`); a non-administrator is told so and still gets
 * the preview, which any signed-in user of the tenant may run. The built-in
 * `default` calendar (Monday to Friday, UTC, no holidays) is not stored and
 * is shown as a fixed row.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Checkbox,
  Group,
  Modal,
  NumberInput,
  Paper,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconCalendarEvent, IconEdit, IconPlus, IconTrash } from '@tabler/icons-react';
import { DaaSRequestError, DEFAULT_WORKFLOW_CALENDAR_KEY, useWorkflowCalendars } from '@buildpad/hooks';
import { useBuildpadI18n, useBuildpadTranslations } from '@buildpad/services';
import type {
  WorkflowCalendarHoliday,
  WorkflowCalendarRecord,
  WorkflowDayCounting,
  WorkflowDuePreviewResult,
} from '@buildpad/types';
import { formatLocalDateTime,
  findWorkflowCalendarProblem,
  interpolate,
  ISO_WEEKDAYS,
  sortHolidays,
  type DeepPartial,
  type WorkflowsEngineTranslations,
  type WorkflowsTranslations,
} from '@buildpad/utils';
import { WorkflowListEmptyState } from './WorkflowListEmptyState';

export interface WorkflowCalendarsManagerProps {
  /** Per-instance overrides of the `workflows` dictionary namespace (prop > provider > defaults). */
  translations?: DeepPartial<WorkflowsTranslations>;
}

type ListState =
  | { status: 'loading' }
  | { status: 'loaded'; calendars: WorkflowCalendarRecord[] }
  | { status: 'accessDenied' }
  | { status: 'error'; message: string };

interface CalendarForm {
  key: string;
  name: string;
  timezone: string;
  workingDays: number[];
  holidays: WorkflowCalendarHoliday[];
}

const NEW_FORM: CalendarForm = {
  key: '',
  name: '',
  timezone: 'UTC',
  workingDays: [1, 2, 3, 4, 5],
  holidays: [],
};

function weekdayList(days: number[], t: WorkflowsEngineTranslations): string {
  return [...days]
    .sort((a, b) => a - b)
    .map((d) => t.calendars.weekdays[d as 1 | 2 | 3 | 4 | 5 | 6 | 7] ?? String(d))
    .join(', ');
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

// ============================================================================
// Calendar dialog
// ============================================================================

interface CalendarModalProps {
  opened: boolean;
  onClose: () => void;
  /** The stored calendar to edit, or null to add one */
  calendar: WorkflowCalendarRecord | null;
  onSaved: () => void;
  t: WorkflowsEngineTranslations;
  cancelLabel: string;
  saveLabel: string;
}

const CalendarModal: React.FC<CalendarModalProps> = ({
  opened,
  onClose,
  calendar,
  onSaved,
  t,
  cancelLabel,
  saveLabel,
}) => {
  const { createCalendar, updateCalendar } = useWorkflowCalendars();
  const [form, setForm] = useState<CalendarForm>(NEW_FORM);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!opened) return;
    setProblem(null);
    setForm(
      calendar
        ? {
            key: calendar.key,
            name: calendar.name ?? '',
            timezone: calendar.timezone,
            workingDays: calendar.working_days,
            holidays: calendar.holidays,
          }
        : NEW_FORM,
    );
  }, [opened, calendar]);

  const save = async () => {
    const found = findWorkflowCalendarProblem({
      key: calendar ? undefined : form.key,
      workingDays: form.workingDays,
      holidays: form.holidays,
    });
    if (found) {
      setProblem(t.calendars.validation[found]);
      return;
    }
    setSaving(true);
    try {
      const body = {
        name: form.name.trim() || null,
        timezone: form.timezone.trim() || 'UTC',
        working_days: [...form.workingDays].sort((a, b) => a - b),
        holidays: sortHolidays(form.holidays),
      };
      if (calendar) await updateCalendar(calendar.id, body);
      else await createCalendar({ key: form.key.trim(), ...body });
      notifications.show({
        message: calendar ? t.calendars.notifications.updated : t.calendars.notifications.created,
        color: 'green',
      });
      onSaved();
      onClose();
    } catch (err) {
      setProblem(err instanceof Error && err.message ? err.message : t.calendars.notifications.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  const setHoliday = (index: number, patch: Partial<WorkflowCalendarHoliday>) =>
    setForm((prev) => ({
      ...prev,
      holidays: prev.holidays.map((h, i) => (i === index ? { ...h, ...patch } : h)),
    }));

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={calendar ? interpolate(t.calendars.modal.titleEdit, { key: calendar.key }) : t.calendars.modal.titleAdd}
      size="lg"
      data-testid="workflow-calendar-modal"
    >
      <Stack gap="md">
        <Group grow align="flex-start">
          <TextInput
            label={t.calendars.modal.key}
            description={t.calendars.modal.keyDescription}
            value={form.key}
            onChange={(e) => {
              const key = e.currentTarget.value;
              setForm((prev) => ({ ...prev, key }));
              setProblem(null);
            }}
            disabled={Boolean(calendar)}
            required
            data-testid="workflow-calendar-key"
          />
          <TextInput
            label={t.calendars.modal.name}
            value={form.name}
            onChange={(e) => {
              const name = e.currentTarget.value;
              setForm((prev) => ({ ...prev, name }));
            }}
            data-testid="workflow-calendar-name"
          />
        </Group>
        <TextInput
          label={t.calendars.modal.timezone}
          description={t.calendars.modal.timezoneDescription}
          value={form.timezone}
          onChange={(e) => {
            const timezone = e.currentTarget.value;
            setForm((prev) => ({ ...prev, timezone }));
          }}
          data-testid="workflow-calendar-timezone"
        />
        <Checkbox.Group
          label={t.calendars.modal.workingDays}
          value={form.workingDays.map(String)}
          onChange={(values) => {
            setForm((prev) => ({ ...prev, workingDays: values.map((v) => Number.parseInt(v, 10)) }));
            setProblem(null);
          }}
          data-testid="workflow-calendar-working-days"
        >
          <Group gap="md" mt={6}>
            {ISO_WEEKDAYS.map((day) => (
              <Checkbox key={day} value={String(day)} label={t.calendars.weekdays[day]} />
            ))}
          </Group>
        </Checkbox.Group>

        <Stack gap="xs">
          <Group justify="space-between">
            <Text size="sm" fw={500}>
              {t.calendars.modal.holidays}
            </Text>
            <Button
              size="xs"
              variant="light"
              leftSection={<IconPlus size={14} />}
              onClick={() =>
                setForm((prev) => ({ ...prev, holidays: [...prev.holidays, { date: todayIso(), name: '' }] }))
              }
              data-testid="workflow-calendar-add-holiday"
            >
              {t.calendars.modal.addHoliday}
            </Button>
          </Group>
          {form.holidays.length === 0 ? (
            <Text size="sm" c="dimmed">
              {t.calendars.modal.noHolidays}
            </Text>
          ) : (
            form.holidays.map((holiday, index) => (
              <Group key={index} gap="xs" wrap="nowrap" data-testid="workflow-calendar-holiday-row">
                <TextInput
                  type="date"
                  aria-label={t.calendars.modal.holidayDate}
                  value={holiday.date}
                  onChange={(e) => {
                    setHoliday(index, { date: e.currentTarget.value });
                    setProblem(null);
                  }}
                  w={170}
                  data-testid="workflow-calendar-holiday-date"
                />
                <TextInput
                  aria-label={t.calendars.modal.holidayName}
                  placeholder={t.calendars.modal.holidayName}
                  value={holiday.name}
                  onChange={(e) => {
                    setHoliday(index, { name: e.currentTarget.value });
                    setProblem(null);
                  }}
                  style={{ flex: 1 }}
                  data-testid="workflow-calendar-holiday-name"
                />
                <ActionIcon
                  variant="subtle"
                  color="red"
                  aria-label={t.calendars.modal.removeHoliday}
                  onClick={() =>
                    setForm((prev) => ({ ...prev, holidays: prev.holidays.filter((_, i) => i !== index) }))
                  }
                >
                  <IconTrash size={16} />
                </ActionIcon>
              </Group>
            ))
          )}
        </Stack>

        {problem && (
          <Alert color="red" variant="light" data-testid="workflow-calendar-problem">
            {problem}
          </Alert>
        )}

        <Group justify="flex-end">
          <Button variant="light" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button onClick={() => void save()} loading={saving} data-testid="workflow-calendar-save-btn">
            {saveLabel}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};

// ============================================================================
// Due-date preview
// ============================================================================

const DuePreviewCard: React.FC<{
  calendars: string[];
  t: WorkflowsEngineTranslations;
}> = ({ calendars, t }) => {
  const { previewDueDate } = useWorkflowCalendars();
  const { locale } = useBuildpadI18n();
  const formatDateTime = (value: string | null | undefined) => formatLocalDateTime(value, locale);
  const [from, setFrom] = useState(todayIso());
  const [days, setDays] = useState<number | ''>(5);
  const [counting, setCounting] = useState<WorkflowDayCounting>('working');
  const [calendar, setCalendar] = useState('');
  const [result, setResult] = useState<WorkflowDuePreviewResult | null>(null);
  const [running, setRunning] = useState(false);

  const run = async () => {
    if (days === '' || !from) return;
    setRunning(true);
    try {
      setResult(
        await previewDueDate({ from, days, day_counting: counting, calendar: calendar || undefined }),
      );
    } catch (err) {
      setResult(null);
      notifications.show({
        title: t.calendars.preview.failed,
        message: err instanceof Error && err.message ? err.message : t.calendars.preview.failed,
        color: 'red',
      });
    } finally {
      setRunning(false);
    }
  };

  return (
    <Paper shadow="xs" radius="md" p="xl" withBorder data-testid="workflow-due-preview">
      <Stack gap="sm">
        <Title order={4}>{t.calendars.preview.title}</Title>
        <Text size="sm" c="dimmed">
          {t.calendars.preview.description}
        </Text>
        <Group align="flex-end" gap="sm">
          <TextInput
            type="date"
            label={t.calendars.preview.from}
            value={from}
            onChange={(e) => setFrom(e.currentTarget.value)}
            data-testid="workflow-due-preview-from"
          />
          <NumberInput
            label={t.calendars.preview.days}
            min={0}
            max={3650}
            allowDecimal={false}
            value={days}
            onChange={(value) => setDays(typeof value === 'number' ? value : '')}
            w={100}
            data-testid="workflow-due-preview-days"
          />
          <Select
            label={t.timing.dayCounting}
            data={[
              { value: 'calendar', label: t.timing.calendarDays },
              { value: 'working', label: t.timing.workingDays },
            ]}
            value={counting}
            onChange={(value) => setCounting(value === 'calendar' ? 'calendar' : 'working')}
            allowDeselect={false}
            w={300}
            data-testid="workflow-due-preview-counting"
          />
          {counting === 'working' && (
            <Select
              label={t.timing.calendar}
              data={[
                { value: '', label: t.timing.defaultCalendar },
                ...calendars.map((key) => ({ value: key, label: key })),
              ]}
              value={calendar}
              onChange={(value) => setCalendar(value ?? '')}
              allowDeselect={false}
              w={260}
              data-testid="workflow-due-preview-calendar"
            />
          )}
          <Button onClick={() => void run()} loading={running} data-testid="workflow-due-preview-run">
            {t.calendars.preview.run}
          </Button>
        </Group>
        {result && (
          <Stack gap={4} data-testid="workflow-due-preview-result">
            <Group gap="xs">
              <Text size="sm" fw={500}>
                {t.calendars.preview.dueAt}:
              </Text>
              <Badge size="lg" variant="light" style={{ textTransform: 'none' }} data-testid="workflow-due-preview-due">
                {formatDateTime(result.due_at)}
              </Badge>
            </Group>
            <Text size="sm" fw={500}>
              {t.calendars.preview.skipped}
            </Text>
            {result.skipped_dates.length === 0 ? (
              <Text size="sm" c="dimmed">
                {t.calendars.preview.noneSkipped}
              </Text>
            ) : (
              <Group gap={6}>
                {result.skipped_dates.map((date) => (
                  <Badge key={date} variant="outline" color="gray" style={{ textTransform: 'none' }}>
                    {date}
                  </Badge>
                ))}
              </Group>
            )}
          </Stack>
        )}
      </Stack>
    </Paper>
  );
};

// ============================================================================
// Manager
// ============================================================================

export const WorkflowCalendarsManager: React.FC<WorkflowCalendarsManagerProps> = ({ translations }) => {
  const t = useBuildpadTranslations((d) => d.workflows, translations);
  const common = useBuildpadTranslations((d) => d.common);
  const e = t.engine;
  const { fetchCalendars, deleteCalendar } = useWorkflowCalendars();
  const [list, setList] = useState<ListState>({ status: 'loading' });
  const [modal, setModal] = useState<{ opened: boolean; calendar: WorkflowCalendarRecord | null }>({
    opened: false,
    calendar: null,
  });
  const [deleting, setDeleting] = useState<WorkflowCalendarRecord | null>(null);
  const [deletePending, setDeletePending] = useState(false);

  const load = useCallback(async () => {
    setList({ status: 'loading' });
    try {
      setList({ status: 'loaded', calendars: await fetchCalendars() });
    } catch (err) {
      const kind = err instanceof DaaSRequestError ? err.kind : 'failure';
      if (kind === 'forbidden' || kind === 'mfaRequired') setList({ status: 'accessDenied' });
      else setList({ status: 'error', message: err instanceof Error && err.message ? err.message : String(err) });
    }
  }, [fetchCalendars]);

  useEffect(() => {
    void load();
  }, [load]);

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeletePending(true);
    try {
      await deleteCalendar(deleting.id);
      notifications.show({ message: e.calendars.notifications.deleted, color: 'green' });
      setDeleting(null);
      void load();
    } catch (err) {
      notifications.show({
        title: e.calendars.notifications.deleteFailed,
        message: err instanceof Error && err.message ? err.message : e.calendars.notifications.deleteFailed,
        color: 'red',
      });
    } finally {
      setDeletePending(false);
    }
  };

  const calendars = list.status === 'loaded' ? list.calendars : [];

  return (
    <Stack gap="md" data-testid="workflow-calendars-manager">
      <Group justify="space-between" align="flex-start">
        <Stack gap={2}>
          <Group gap="xs">
            <IconCalendarEvent size={24} />
            <Title order={2}>{e.calendars.title}</Title>
          </Group>
          <Text size="sm" c="dimmed">
            {e.calendars.subtitle}
          </Text>
        </Stack>
        {list.status === 'loaded' && (
          <Button
            leftSection={<IconPlus size={16} />}
            onClick={() => setModal({ opened: true, calendar: null })}
            data-testid="workflow-calendars-add-btn"
          >
            {e.calendars.add}
          </Button>
        )}
      </Group>

      {list.status === 'accessDenied' && (
        <Alert color="gray" variant="light" data-testid="workflow-calendars-access-denied">
          {e.calendars.accessDenied}
        </Alert>
      )}

      {list.status !== 'accessDenied' && (
        <Paper shadow="xs" radius="md" withBorder>
          {list.status === 'error' ? (
            <WorkflowListEmptyState
              error
              title={interpolate(e.calendars.loadError, { error: list.message })}
              data-testid="workflow-calendars-error"
            />
          ) : (
            <Table.ScrollContainer minWidth={700}>
              <Table data-testid="workflow-calendars-table">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{e.calendars.columns.key}</Table.Th>
                    <Table.Th>{e.calendars.columns.name}</Table.Th>
                    <Table.Th>{e.calendars.columns.timezone}</Table.Th>
                    <Table.Th>{e.calendars.columns.workingDays}</Table.Th>
                    <Table.Th>{e.calendars.columns.holidays}</Table.Th>
                    <Table.Th />
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  <Table.Tr data-testid="workflow-calendars-default-row">
                    <Table.Td>
                      <Group gap={6}>
                        <Text size="sm" ff="monospace">
                          {DEFAULT_WORKFLOW_CALENDAR_KEY}
                        </Text>
                        <Badge size="xs" color="gray">
                          {e.calendars.builtIn}
                        </Badge>
                      </Group>
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm">{e.calendars.defaultName}</Text>
                      <Text size="xs" c="dimmed">
                        {e.calendars.defaultDescription}
                      </Text>
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm">UTC</Text>
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm">{weekdayList([1, 2, 3, 4, 5], e)}</Text>
                    </Table.Td>
                    <Table.Td>
                      <Text size="sm">{interpolate(e.calendars.holidayCount, { count: 0 })}</Text>
                    </Table.Td>
                    <Table.Td />
                  </Table.Tr>
                  {calendars.map((calendar) => (
                    <Table.Tr key={calendar.id} data-testid="workflow-calendars-row">
                      <Table.Td>
                        <Text size="sm" ff="monospace">
                          {calendar.key}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{calendar.name || t.emptyValue}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{calendar.timezone}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{weekdayList(calendar.working_days, e)}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">
                          {interpolate(e.calendars.holidayCount, { count: calendar.holidays.length })}
                        </Text>
                      </Table.Td>
                      <Table.Td>
                        <Group gap={4} justify="flex-end" wrap="nowrap">
                          <ActionIcon
                            variant="subtle"
                            aria-label={e.calendars.edit}
                            onClick={() => setModal({ opened: true, calendar })}
                            data-testid="workflow-calendars-edit-btn"
                          >
                            <IconEdit size={16} />
                          </ActionIcon>
                          <ActionIcon
                            variant="subtle"
                            color="red"
                            aria-label={e.calendars.delete}
                            onClick={() => setDeleting(calendar)}
                            data-testid="workflow-calendars-delete-btn"
                          >
                            <IconTrash size={16} />
                          </ActionIcon>
                        </Group>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          )}
          {list.status === 'loaded' && calendars.length === 0 && (
            <Text size="sm" c="dimmed" p="md" data-testid="workflow-calendars-empty">
              {e.calendars.empty}
            </Text>
          )}
        </Paper>
      )}

      <DuePreviewCard calendars={calendars.map((c) => c.key)} t={e} />

      <CalendarModal
        opened={modal.opened}
        onClose={() => setModal({ opened: false, calendar: null })}
        calendar={modal.calendar}
        onSaved={() => void load()}
        t={e}
        cancelLabel={common.cancel}
        saveLabel={t.saveChanges}
      />

      <Modal
        opened={deleting !== null}
        onClose={() => setDeleting(null)}
        title={e.calendars.deleteModal.title}
        data-testid="workflow-calendar-delete-modal"
      >
        <Stack gap="md">
          <Text size="sm">{interpolate(e.calendars.deleteModal.description, { key: deleting?.key ?? '' })}</Text>
          <Group justify="flex-end">
            <Button variant="light" onClick={() => setDeleting(null)}>
              {common.cancel}
            </Button>
            <Button
              color="red"
              onClick={() => void confirmDelete()}
              loading={deletePending}
              data-testid="workflow-calendar-delete-confirm"
            >
              {common.delete}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
};

export default WorkflowCalendarsManager;
