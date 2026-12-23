'use client';

/**
 * Engine-only cards of the workflow editor:
 *
 * - `WorkflowVersionsCard` — the opt-in Versioned switch, the current
 *   published version, the list of published versions and the Publish
 *   button with its checks dialog (`WorkflowPublishModal`).
 * - `WorkflowTimingCard` — the workflow's day counting (calendar or working
 *   days) and the working calendar its timers use.
 *
 * Versioning is opt-in per definition: an unversioned definition behaves as
 * it always has (edits apply live), and the switch is saved with the rest of
 * the form. Publishing needs the switch to be stored and the draft saved.
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Group,
  List,
  Loader,
  Modal,
  Paper,
  Select,
  Stack,
  Switch,
  Table,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconCircleCheck, IconRocket } from '@tabler/icons-react';
import { useWorkflowDefinitions } from '@buildpad/hooks';
import { useBuildpadI18n } from '@buildpad/services';
import type { WorkflowDayCounting, WorkflowJson, WorkflowVersionRecord } from '@buildpad/types';
import { formatLocalDateTime,
  findWorkflowPublishProblems,
  interpolate,
  type WorkflowPublishProblem,
  type WorkflowsEngineTranslations,
} from '@buildpad/utils';

// ============================================================================
// Publish dialog
// ============================================================================

export interface WorkflowPublishModalProps {
  opened: boolean;
  onClose: () => void;
  definitionId: string;
  /** The number the publish will get */
  nextVersion: number;
  /** The saved draft */
  workflowJson: WorkflowJson;
  onPublished: (version: WorkflowVersionRecord) => void;
  t: WorkflowsEngineTranslations;
  cancelLabel: string;
}

export function describePublishProblem(
  problem: WorkflowPublishProblem,
  t: WorkflowsEngineTranslations,
): string {
  return interpolate(t.publishModal.problems[problem.code], {
    state: problem.state ?? '',
    command: problem.command ?? '',
    target: problem.target ?? '',
  });
}

export const WorkflowPublishModal: React.FC<WorkflowPublishModalProps> = ({
  opened,
  onClose,
  definitionId,
  nextVersion,
  workflowJson,
  onPublished,
  t,
  cancelLabel,
}) => {
  const { publishDefinition } = useWorkflowDefinitions();
  const [note, setNote] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    if (opened) {
      setNote('');
      setServerError(null);
    }
  }, [opened]);

  const problems = findWorkflowPublishProblems(workflowJson);

  const handlePublish = async () => {
    setPublishing(true);
    setServerError(null);
    try {
      const version = await publishDefinition(definitionId, note);
      notifications.show({
        message: interpolate(t.publishModal.published, { version: version.version }),
        color: 'green',
      });
      onPublished(version);
      onClose();
    } catch (err) {
      // The Engine checks again; its sentence names the state or command
      setServerError(err instanceof Error && err.message ? err.message : t.publishModal.failed);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={interpolate(t.publishModal.title, { version: nextVersion })}
      size="md"
      data-testid="workflow-publish-modal"
    >
      <Stack gap="md">
        <Text size="sm" fw={500}>
          {t.publishModal.checksTitle}
        </Text>
        {problems.length === 0 ? (
          <Alert
            color="green"
            variant="light"
            icon={<IconCircleCheck size={16} />}
            data-testid="workflow-publish-checks-passed"
          >
            {t.publishModal.checksPassed}
          </Alert>
        ) : (
          <Alert color="red" variant="light" data-testid="workflow-publish-problems">
            <List size="sm" spacing={4}>
              {problems.map((problem, index) => (
                <List.Item key={index}>{describePublishProblem(problem, t)}</List.Item>
              ))}
            </List>
          </Alert>
        )}

        <Textarea
          label={t.publishModal.note}
          placeholder={t.publishModal.notePlaceholder}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
          maxLength={2000}
          minRows={2}
          autosize
          data-testid="workflow-publish-note"
        />

        {serverError && (
          <Alert color="red" variant="light" title={t.publishModal.failed} data-testid="workflow-publish-error">
            {serverError}
          </Alert>
        )}

        <Group justify="flex-end">
          <Button variant="light" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            leftSection={<IconRocket size={16} />}
            onClick={() => void handlePublish()}
            loading={publishing}
            disabled={problems.length > 0}
            data-testid="workflow-publish-confirm-btn"
          >
            {t.publishModal.publish}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};

// ============================================================================
// Versions card
// ============================================================================

export interface WorkflowVersionsCardProps {
  /** The stored definition's id; null for a definition not created yet */
  definitionId: string | null;
  /** The switch as edited */
  versioned: boolean;
  /** Whether the stored definition is versioned (publishing needs it) */
  storedVersioned: boolean;
  onVersionedChange: (versioned: boolean) => void;
  currentVersion: number | null;
  /** The draft as saved (what a publish freezes) */
  savedWorkflowJson: WorkflowJson;
  /** Unsaved edits block publishing */
  hasEdits: boolean;
  /** Whether the caller may change the definition */
  canEdit: boolean;
  onPublished: (version: WorkflowVersionRecord) => void;
  t: WorkflowsEngineTranslations;
  cancelLabel: string;
  emptyValue: string;
}

export const WorkflowVersionsCard: React.FC<WorkflowVersionsCardProps> = ({
  definitionId,
  versioned,
  storedVersioned,
  onVersionedChange,
  currentVersion,
  savedWorkflowJson,
  hasEdits,
  canEdit,
  onPublished,
  t,
  cancelLabel,
  emptyValue,
}) => {
  const { fetchVersions } = useWorkflowDefinitions();
  const { locale } = useBuildpadI18n();
  const formatDateTime = (value: string | null | undefined) => formatLocalDateTime(value, locale);
  const [versions, setVersions] = useState<WorkflowVersionRecord[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [publishOpened, setPublishOpened] = useState(false);

  const load = useCallback(async () => {
    if (!definitionId || !storedVersioned) {
      setVersions(null);
      return;
    }
    setLoadError(null);
    try {
      setVersions(await fetchVersions(definitionId));
    } catch (err) {
      setVersions([]);
      setLoadError(err instanceof Error && err.message ? err.message : String(err));
    }
  }, [definitionId, storedVersioned, fetchVersions]);

  useEffect(() => {
    void load();
  }, [load]);

  const nextVersion = (versions?.[0]?.version ?? currentVersion ?? 0) + 1;

  return (
    <Paper shadow="xs" p="md" withBorder data-testid="workflow-versions-card">
      <Stack gap="sm">
        <Group justify="space-between">
          <Title order={4}>{t.versioning.title}</Title>
          {storedVersioned && (
            <Badge variant="light" color={currentVersion ? 'blue' : 'gray'} data-testid="workflow-current-version">
              {currentVersion
                ? interpolate(t.versioning.versionLabel, { version: currentVersion })
                : t.versioning.notPublished}
            </Badge>
          )}
        </Group>

        <Switch
          label={t.versioning.versionedLabel}
          description={t.versioning.versionedDescription}
          checked={versioned}
          onChange={(e) => onVersionedChange(e.currentTarget.checked)}
          disabled={!canEdit}
          data-testid="workflow-versioned-switch"
        />

        {versioned && !currentVersion && (
          <Text size="xs" c="dimmed" data-testid="workflow-first-publish-hint">
            {t.versioning.firstPublishHint}
          </Text>
        )}

        {storedVersioned && definitionId && (
          <>
            <Text size="xs" c="dimmed">
              {t.versioning.draftNote}
            </Text>
            {canEdit && (
              <Group justify="space-between" wrap="nowrap">
                {hasEdits ? (
                  <Text size="xs" c="orange" data-testid="workflow-publish-save-first">
                    {t.versioning.saveFirst}
                  </Text>
                ) : (
                  <span />
                )}
                <Button
                  size="xs"
                  leftSection={<IconRocket size={14} />}
                  onClick={() => setPublishOpened(true)}
                  disabled={hasEdits}
                  data-testid="workflow-publish-btn"
                >
                  {t.versioning.publish}
                </Button>
              </Group>
            )}

            {versions === null ? (
              <Group justify="center" py="sm">
                <Loader size="sm" />
              </Group>
            ) : loadError ? (
              <Text size="sm" c="red" data-testid="workflow-versions-error">
                {interpolate(t.versioning.loadError, { error: loadError })}
              </Text>
            ) : versions.length === 0 ? (
              <Text size="sm" c="dimmed" data-testid="workflow-versions-empty">
                {t.versioning.empty}
              </Text>
            ) : (
              <Table striped data-testid="workflow-versions-table">
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{t.versioning.columns.version}</Table.Th>
                    <Table.Th>{t.versioning.columns.published}</Table.Th>
                    <Table.Th>{t.versioning.columns.running}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {versions.map((version) => (
                    <Table.Tr key={version.id} data-testid="workflow-version-row">
                      <Table.Td>
                        <Group gap={4} wrap="nowrap">
                          <Text size="sm" fw={500}>
                            {interpolate(t.versioning.versionLabel, { version: version.version })}
                          </Text>
                          {version.current && (
                            <Badge size="xs" color="green">
                              {t.versioning.currentBadge}
                            </Badge>
                          )}
                        </Group>
                        {version.note && (
                          <Text size="xs" c="dimmed" lineClamp={2}>
                            {version.note}
                          </Text>
                        )}
                      </Table.Td>
                      <Table.Td>
                        <Text size="xs">{formatDateTime(version.published_at) || emptyValue}</Text>
                      </Table.Td>
                      <Table.Td>
                        <Text size="sm">{version.running_instances}</Text>
                      </Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            )}

            <WorkflowPublishModal
              opened={publishOpened}
              onClose={() => setPublishOpened(false)}
              definitionId={definitionId}
              nextVersion={nextVersion}
              workflowJson={savedWorkflowJson}
              onPublished={(version) => {
                onPublished(version);
                void load();
              }}
              t={t}
              cancelLabel={cancelLabel}
            />
          </>
        )}
      </Stack>
    </Paper>
  );
};

// ============================================================================
// Timing card (day counting + calendar)
// ============================================================================

export interface WorkflowTimingCardProps {
  dayCounting: WorkflowDayCounting;
  calendar: string;
  /** Calendar keys to choose from; null when they cannot be read (a text field is shown) */
  calendars: string[] | null;
  /** Calendar names by key, for the picker labels. */
  calendarNames?: Record<string, string> | null;
  onChange: (next: { dayCounting: WorkflowDayCounting; calendar: string }) => void;
  readOnly: boolean;
  t: WorkflowsEngineTranslations;
}

export const WorkflowTimingCard: React.FC<WorkflowTimingCardProps> = ({
  dayCounting,
  calendar,
  calendars,
  calendarNames,
  onChange,
  readOnly,
  t,
}) => {
  const calendarOptions = [
    { value: '', label: t.timing.defaultCalendar },
    ...(calendars ?? []).map((key) => ({ value: key, label: calendarNames?.[key] ? `${calendarNames[key]} (${key})` : key })),
  ];
  if (calendar && calendars && !calendars.includes(calendar)) {
    calendarOptions.push({ value: calendar, label: calendar });
  }

  return (
    <Paper shadow="xs" p="md" withBorder data-testid="workflow-timing-card">
      <Stack gap="sm">
        <Title order={4}>{t.timing.title}</Title>
        <Select
          label={t.timing.dayCounting}
          description={t.timing.dayCountingDescription}
          data={[
            { value: 'calendar', label: t.timing.calendarDays },
            { value: 'working', label: t.timing.workingDays },
          ]}
          value={dayCounting}
          onChange={(value) =>
            onChange({ dayCounting: value === 'working' ? 'working' : 'calendar', calendar })
          }
          allowDeselect={false}
          readOnly={readOnly}
          data-testid="workflow-day-counting"
        />
        {dayCounting === 'working' &&
          (calendars ? (
            <Select
              label={t.timing.calendar}
              data={calendarOptions}
              value={calendar}
              onChange={(value) => onChange({ dayCounting, calendar: value ?? '' })}
              allowDeselect={false}
              readOnly={readOnly}
              data-testid="workflow-calendar"
            />
          ) : (
            <TextInput
              label={t.timing.calendar}
              description={t.timing.calendarsUnavailable}
              value={calendar}
              onChange={(e) => onChange({ dayCounting, calendar: e.currentTarget.value })}
              readOnly={readOnly}
              data-testid="workflow-calendar"
            />
          ))}
      </Stack>
    </Paper>
  );
};
