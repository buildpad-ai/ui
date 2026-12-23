/**
 * StatePermissionsEditor
 *
 * The "permission by workflow state" table of a form: pick the workflow the
 * form follows and the roles (policies) to grant, then set, per state and
 * role, no access / view / edit. The table is saved on the form definition;
 * publishing turns it into permission rules on the target collection filtered
 * on the status column (`planStatePermissions` in `@buildpad/utils`). Editing
 * the table changes nothing until the form is published.
 *
 * @package @buildpad/ui-forms
 */

'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Group,
  MultiSelect,
  SegmentedControl,
  Select,
  Stack,
  Switch,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import { IconAlertCircle, IconInfoCircle } from '@tabler/icons-react';
import { usePolicies, useWorkflowAssignments, useWorkflowDefinitions } from '@buildpad/hooks';
import { FieldsService, useBuildpadTranslations } from '@buildpad/services';
import {
  DEFAULT_FORM_STATUS_FIELD,
  interpolate,
  isSystemPolicy,
  SEEDED_POLICY_IDS,
  type DeepPartial,
  type FormsTranslations,
} from '@buildpad/utils';
import type {
  FormStateAccess,
  FormStatePermission,
  FormStateScope,
  FormWorkflowBinding,
  Policy,
  WorkflowDefinitionRecord,
} from '@buildpad/types';

export interface StatePermissionsEditorProps {
  /** The workflow the form follows (null = none). */
  workflow: FormWorkflowBinding | null;
  /** Table cells. */
  value: FormStatePermission[];
  /** Called when the workflow binding changes. */
  onWorkflowChange: (workflow: FormWorkflowBinding | null) => void;
  /** Called when the table changes. */
  onChange: (value: FormStatePermission[]) => void;
  /** Static data instead of fetching (stories/tests). */
  workflows?: Pick<WorkflowDefinitionRecord, 'id' | 'name' | 'workflow_json'>[];
  /** Static data instead of fetching (stories/tests). */
  policies?: (Pick<Policy, 'id' | 'name'> & Partial<Pick<Policy, 'admin_access'>>)[];
  /** Read-only. */
  disabled?: boolean;
  /**
   * Target collection of the form. When given, the editor reads the
   * collection's workflow assignment (what actually runs the workflow) and
   * pre-selects / checks the form's workflow against it.
   */
  collection?: string;
  /**
   * Static assignment instead of fetching (stories/tests): `null` = the
   * collection has none.
   */
  assignment?: { workflow: string } | null;
  /**
   * Columns of the target collection for the state / team pickers. Default:
   * read with the fields service when `collection` is given.
   */
  collectionFields?: ColumnOption[];
  /** Columns of `daas_users` for the user-team picker. Default: read. */
  userFields?: ColumnOption[];
  /** Hide the "Create workflow assignment" button (the user may not create one). */
  canCreateAssignment?: boolean;
  /**
   * Per-policy editable fields (`state_editable_fields` on the definition):
   * policy id -> field keys. Absent / no entry = every form field.
   */
  editableFields?: Record<string, string[]>;
  /** Called when the editable fields change. Without it the pickers are hidden. */
  onEditableFieldsChange?: (value: Record<string, string[]>) => void;
  /**
   * Per-policy hidden fields (`state_hidden_fields` on the definition):
   * policy id -> field keys removed from its read (and update) rules.
   */
  hiddenFields?: Record<string, string[]>;
  /** Called when the hidden fields change. Without it the pickers are hidden. */
  onHiddenFieldsChange?: (value: Record<string, string[]>) => void;
  /** The form's fields offered by the "Editable fields" picker. */
  formFields?: ColumnOption[];
  translations?: DeepPartial<FormsTranslations>;
}

type CellValue = 'none' | FormStateAccess;

/** A column offered by the pickers: key and optional display label. */
export interface ColumnOption {
  field: string;
  label?: string | null;
}

/** Picker data: "Label (key)" when the column has a label, else the key; a stored value not in the list is kept. */
export function columnSelectData(columns: ColumnOption[], current?: string | null): { value: string; label: string }[] {
  const data = columns
    .filter((c) => !c.field.startsWith('$'))
    .map((c) => ({ value: c.field, label: c.label && c.label !== c.field ? `${c.label} (${c.field})` : c.field }));
  if (current && !data.some((d) => d.value === current)) data.unshift({ value: current, label: current });
  return data;
}

/**
 * The state column problem of a binding: `missing` when the columns are
 * known and the state column is not one of them (e.g. a state name typed in).
 */
export function statusFieldProblem(
  workflow: FormWorkflowBinding | null | undefined,
  columns: Iterable<string> | null | undefined,
): 'missing' | null {
  if (!workflow || !columns) return null;
  const names = new Set(columns);
  if (names.size === 0) return null;
  return names.has(workflow.status_field || DEFAULT_FORM_STATUS_FIELD) ? null : 'missing';
}

const toOptions = (fields: { field: string; meta?: { name?: string | null; note?: string | null } | null }[]): ColumnOption[] =>
  fields.map((f) => ({ field: f.field, label: f.meta?.name ?? null }));

/**
 * How the form's workflow relates to the collection's workflow assignment:
 * `unknown` while not loaded, `missing` when the collection has none,
 * `conflict` when the form names another workflow, else `match`.
 */
export function assignmentStatus(
  formWorkflow: string | null | undefined,
  assignment: { workflow: string } | null | undefined,
): 'unknown' | 'missing' | 'match' | 'conflict' {
  if (assignment === undefined) return 'unknown';
  if (assignment === null) return 'missing';
  if (formWorkflow && formWorkflow !== assignment.workflow) return 'conflict';
  return 'match';
}

// Re-exported for compatibility: the planner in utils uses the same rule.
export { SEEDED_POLICY_IDS, isSystemPolicy };

/** Set one cell of the table (`none` removes it). */
export function setStateCell(
  cells: FormStatePermission[],
  policy: string,
  state: string,
  access: CellValue,
): FormStatePermission[] {
  const prev = cells.find((c) => c.policy === policy && c.state === state);
  const rest = cells.filter((c) => !(c.policy === policy && c.state === state));
  if (access === 'none') return rest;
  return [...rest, { policy, state, access, ...(prev?.scope && prev.scope !== 'all' ? { scope: prev.scope } : {}) }];
}

/** Set which records one (existing) cell covers; `all` drops the key. */
export function setStateCellScope(
  cells: FormStatePermission[],
  policy: string,
  state: string,
  scope: FormStateScope,
): FormStatePermission[] {
  return cells.map((c) => {
    if (c.policy !== policy || c.state !== state) return c;
    const { scope: _old, ...rest } = c;
    return scope === 'all' ? rest : { ...rest, scope };
  });
}

export function StatePermissionsEditor({
  workflow,
  value,
  onWorkflowChange,
  onChange,
  workflows: staticWorkflows,
  policies: staticPolicies,
  disabled,
  collection,
  assignment: staticAssignment,
  canCreateAssignment = true,
  collectionFields: staticCollectionFields,
  userFields: staticUserFields,
  editableFields,
  onEditableFieldsChange,
  hiddenFields,
  onHiddenFieldsChange,
  formFields,
  translations,
}: StatePermissionsEditorProps) {
  const t = useBuildpadTranslations((d) => d.forms, translations).formVersions.permissionsEditor;
  const { fetchAllDefinitions, getDefinition } = useWorkflowDefinitions();
  const { fetchPolicies } = usePolicies();
  const [workflows, setWorkflows] = useState(staticWorkflows ?? []);
  const [policies, setPolicies] = useState(staticPolicies ?? []);
  const [states, setStates] = useState<string[]>([]);
  const [loadError, setLoadError] = useState(false);
  const { fetchAssignments, createAssignment } = useWorkflowAssignments();
  // undefined = not known (no collection, not loaded, or unreadable)
  const [assignment, setAssignment] = useState<{ workflow: string } | null | undefined>(staticAssignment);
  const [creating, setCreating] = useState(false);
  const [targetColumns, setTargetColumns] = useState<ColumnOption[] | null>(staticCollectionFields ?? null);
  const [userColumns, setUserColumns] = useState<ColumnOption[] | null>(staticUserFields ?? null);
  const [teamOpen, setTeamOpen] = useState(false);
  const [showAllPolicies, setShowAllPolicies] = useState(false);

  useEffect(() => {
    if (staticCollectionFields) {
      setTargetColumns(staticCollectionFields);
      return;
    }
    if (!collection) return;
    let cancelled = false;
    new FieldsService()
      .readAll(collection)
      .then((f) => !cancelled && setTargetColumns(toOptions(f)))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [collection, staticCollectionFields]);

  useEffect(() => {
    if (staticUserFields) {
      setUserColumns(staticUserFields);
      return;
    }
    let cancelled = false;
    new FieldsService()
      .readAll('daas_users')
      .then((f) => !cancelled && setUserColumns(toOptions(f)))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [staticUserFields]);
  const [createResult, setCreateResult] = useState<'created' | 'forbidden' | 'failed' | null>(null);

  useEffect(() => {
    if (staticAssignment !== undefined) {
      setAssignment(staticAssignment);
      return;
    }
    if (!collection) return;
    let cancelled = false;
    fetchAssignments({ search: collection, limit: 100 })
      .then((r) => {
        if (cancelled) return;
        const found = r.items.find((a) => a.collection === collection);
        setAssignment(found ? { workflow: found.workflow } : null);
      })
      .catch(() => {
        // Unreadable: say nothing rather than guess.
        if (!cancelled) setAssignment(undefined);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection, staticAssignment]);

  // Pre-select the assigned workflow when the form has none.
  useEffect(() => {
    if (assignment && !workflow && !disabled) {
      onWorkflowChange({ workflow: assignment.workflow, status_field: DEFAULT_FORM_STATUS_FIELD });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assignment]);

  // Policies picked as columns: those already in the table, plus any added.
  const [columns, setColumns] = useState<string[]>(() => [
    ...new Set(value.map((c) => c.policy)),
  ]);

  useEffect(() => {
    if (staticWorkflows && staticPolicies) return;
    let cancelled = false;
    Promise.all([
      staticWorkflows ? Promise.resolve(staticWorkflows) : fetchAllDefinitions(),
      staticPolicies
        ? Promise.resolve(staticPolicies)
        : fetchPolicies({ limit: 1000, sort: 'name' }).then((r) => r.policies),
    ])
      .then(([w, p]) => {
        if (cancelled) return;
        setWorkflows(w);
        setPolicies(p);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // States of the chosen workflow (lists omit `workflow_json`, so read one).
  useEffect(() => {
    const id = workflow?.workflow;
    if (!id) {
      setStates([]);
      return;
    }
    const known = workflows.find((w) => w.id === id)?.workflow_json;
    if (known) {
      setStates(known.states.map((s) => s.name));
      return;
    }
    let cancelled = false;
    getDefinition(id)
      .then((def) => {
        if (!cancelled) setStates(def.workflow_json?.states.map((s) => s.name) ?? []);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workflow?.workflow, workflows]);

  const policyName = useMemo(
    () => new Map(policies.map((p) => [p.id, p.name])),
    [policies],
  );

  const hiddenPolicyCount = policies.filter((p) => isSystemPolicy(p) && !columns.includes(p.id)).length;
  // Selected policies stay listed even when they are system ones
  const policyOptions = policies
    .filter((p) => showAllPolicies || !isSystemPolicy(p) || columns.includes(p.id))
    .map((p) => ({ value: p.id, label: p.name }));
  const isSystemId = (id: string) => {
    const p = policies.find((x) => x.id === id);
    return p ? isSystemPolicy(p) : SEEDED_POLICY_IDS.has(id);
  };
  const savedSystemPolicies = [...new Set(value.map((c) => c.policy))].filter(isSystemId);
  // Saved cells whose state the workflow no longer has (kept until removed).
  const orphanStates =
    states.length > 0 ? [...new Set(value.map((c) => c.state))].filter((s) => !states.includes(s)).sort() : [];
  const setEditable = (policy: string, fields: string[]) => {
    if (!onEditableFieldsChange) return;
    const { [policy]: _old, ...rest } = editableFields ?? {};
    onEditableFieldsChange(fields.length > 0 ? { ...rest, [policy]: fields } : rest);
  };
  const setHidden = (policy: string, fields: string[]) => {
    if (!onHiddenFieldsChange) return;
    const { [policy]: _old, ...rest } = hiddenFields ?? {};
    onHiddenFieldsChange(fields.length > 0 ? { ...rest, [policy]: fields } : rest);
  };
  const targetHasUserCreated = targetColumns ? targetColumns.some((c) => c.field === 'user_created') : true;
  const usesOwn = value.some((c) => c.scope === 'own');

  const cellOf = (policy: string, state: string): CellValue =>
    value.find((c) => c.policy === policy && c.state === state)?.access ?? 'none';
  const scopeOf = (policy: string, state: string): FormStateScope =>
    value.find((c) => c.policy === policy && c.state === state)?.scope ?? 'all';
  const usesTeam = value.some((c) => c.scope === 'team');
  const showTeam = usesTeam || teamOpen || !!workflow?.team_field || !!workflow?.user_team_field;
  const coll = collection || '—';
  const statusProblem = statusFieldProblem(workflow, targetColumns?.map((c) => c.field));
  const status = assignmentStatus(workflow?.workflow, assignment);
  const nameOf = (id: string) => workflows.find((w) => w.id === id)?.name ?? id;
  const a = t.assignment;

  const create = async () => {
    if (!collection || !workflow?.workflow) return;
    setCreating(true);
    setCreateResult(null);
    try {
      await createAssignment({ collection, workflow: workflow.workflow });
      setAssignment({ workflow: workflow.workflow });
      setCreateResult('created');
    } catch (err) {
      const kind = (err as { kind?: string } | null)?.kind;
      setCreateResult(kind === 'forbidden' ? 'forbidden' : 'failed');
    } finally {
      setCreating(false);
    }
  };

  return (
    <Stack gap="md" data-testid="state-permissions-editor">
      <Alert icon={<IconInfoCircle size={16} />} variant="light" color="blue">
        {t.intro}
      </Alert>
      {loadError && (
        <Alert icon={<IconAlertCircle size={16} />} color="red">
          {t.loadFailed}
        </Alert>
      )}
      {collection && status === 'conflict' && assignment && (
        <Alert icon={<IconAlertCircle size={16} />} color="yellow" data-testid="state-permissions-assignment-conflict">
          <Stack gap={6} align="flex-start">
            <Text size="sm">
              {interpolate(a.conflict, { collection, workflow: nameOf(assignment.workflow) })}
            </Text>
            {!disabled && (
              <Button
                size="xs"
                variant="light"
                onClick={() =>
                  onWorkflowChange({
                    ...(workflow ?? {}),
                    workflow: assignment.workflow,
                    status_field: workflow?.status_field ?? DEFAULT_FORM_STATUS_FIELD,
                  })
                }
                data-testid="state-permissions-use-assigned"
              >
                {interpolate(a.useAssigned, { workflow: nameOf(assignment.workflow) })}
              </Button>
            )}
          </Stack>
        </Alert>
      )}
      {collection && status === 'missing' && (
        <Alert icon={<IconInfoCircle size={16} />} color="gray" variant="light" data-testid="state-permissions-assignment-missing">
          <Stack gap={6} align="flex-start">
            <Text size="sm">{interpolate(a.missing, { collection })}</Text>
            {canCreateAssignment && !disabled && workflow?.workflow && createResult !== 'forbidden' && (
              <Button
                size="xs"
                variant="light"
                loading={creating}
                onClick={create}
                data-testid="state-permissions-create-assignment"
              >
                {a.create}
              </Button>
            )}
            {(!canCreateAssignment || createResult === 'forbidden') && (
              <Text size="xs" c="dimmed">
                {interpolate(a.adminOnly, { collection })}
              </Text>
            )}
            {createResult === 'failed' && (
              <Text size="xs" c="red">
                {a.createFailed}
              </Text>
            )}
          </Stack>
        </Alert>
      )}
      {collection && createResult === 'created' && workflow?.workflow && (
        <Alert color="green" variant="light" data-testid="state-permissions-assignment-created">
          {interpolate(a.created, { collection, workflow: nameOf(workflow.workflow) })}
        </Alert>
      )}
      <Group align="flex-end" gap="sm" wrap="wrap">
        <Select
          label={t.workflow.label}
          placeholder={t.workflow.placeholder}
          data={workflows.map((w) => ({ value: w.id, label: w.name }))}
          value={workflow?.workflow ?? null}
          onChange={(id) =>
            onWorkflowChange(
              id
                ? { workflow: id, status_field: workflow?.status_field ?? DEFAULT_FORM_STATUS_FIELD }
                : null,
            )
          }
          clearable
          searchable
          disabled={disabled}
          style={{ minWidth: 240 }}
          data-testid="state-permissions-workflow"
        />
        {targetColumns ? (
          <Select
            label={t.statusField.label}
            description={interpolate(t.statusField.description, { collection: coll })}
            data={columnSelectData(targetColumns, workflow?.status_field ?? DEFAULT_FORM_STATUS_FIELD)}
            value={workflow?.status_field ?? DEFAULT_FORM_STATUS_FIELD}
            onChange={(v) => workflow && onWorkflowChange({ ...workflow, status_field: v || DEFAULT_FORM_STATUS_FIELD })}
            error={
              statusProblem
                ? interpolate(t.statusFieldMissing, { field: workflow?.status_field ?? '', collection: coll })
                : undefined
            }
            searchable
            allowDeselect={false}
            disabled={disabled || !workflow}
            style={{ width: 260 }}
            data-testid="state-permissions-status-field"
          />
        ) : (
          <TextInput
            label={t.statusField.label}
            description={interpolate(t.statusField.description, { collection: coll })}
            value={workflow?.status_field ?? DEFAULT_FORM_STATUS_FIELD}
            onChange={(e) =>
              workflow &&
              onWorkflowChange({ ...workflow, status_field: e.currentTarget.value })
            }
            disabled={disabled || !workflow}
            style={{ width: 260 }}
            data-testid="state-permissions-status-field"
          />
        )}
        <MultiSelect
          label={t.policies.label}
          description={t.policies.description}
          placeholder={t.policies.placeholder}
          data={policyOptions}
          value={columns}
          onChange={(next) => {
            setColumns(next);
            // Dropping a column drops its cells.
            onChange(value.filter((c) => next.includes(c.policy)));
          }}
          searchable
          disabled={disabled || !workflow}
          style={{ flex: 1, minWidth: 240 }}
          data-testid="state-permissions-policies"
        />
      </Group>
      {workflow && (hiddenPolicyCount > 0 || showAllPolicies) && (
        <Switch
          size="xs"
          label={t.policies.showAll}
          checked={showAllPolicies}
          onChange={(e) => setShowAllPolicies(e.currentTarget.checked)}
          disabled={disabled}
          data-testid="state-permissions-show-all-policies"
        />
      )}
      {workflow && !showTeam && !disabled && (
        <Button
          size="xs"
          variant="subtle"
          style={{ alignSelf: 'flex-start' }}
          onClick={() => setTeamOpen(true)}
          data-testid="state-permissions-setup-team"
        >
          {t.setUpTeam}
        </Button>
      )}
      {workflow && showTeam && (
        <Group align="flex-end" gap="sm" wrap="wrap">
          <Select
            label={t.teamField.label}
            description={interpolate(t.teamField.description, { collection: coll })}
            data={columnSelectData(targetColumns ?? [], workflow.team_field)}
            value={workflow.team_field ?? null}
            onChange={(v) => {
              const { team_field: _t, ...rest } = workflow;
              onWorkflowChange(v ? { ...rest, team_field: v } : rest);
            }}
            searchable
            clearable
            disabled={disabled}
            style={{ width: 280 }}
            data-testid="state-permissions-team-field"
          />
          <Select
            label={t.userTeamField.label}
            description={t.userTeamField.description}
            data={columnSelectData(userColumns ?? [], workflow.user_team_field)}
            value={workflow.user_team_field ?? null}
            placeholder={workflow.team_field ?? ''}
            onChange={(v) => {
              const { user_team_field: _u, ...rest } = workflow;
              onWorkflowChange(v ? { ...rest, user_team_field: v } : rest);
            }}
            searchable
            clearable
            disabled={disabled}
            style={{ width: 280 }}
            data-testid="state-permissions-user-team-field"
          />
        </Group>
      )}
      {usesTeam && !workflow?.team_field?.trim() && (
        <Alert icon={<IconAlertCircle size={16} />} color="yellow" data-testid="state-permissions-team-missing">
          {t.teamFieldMissing}
        </Alert>
      )}

      {usesOwn && !targetHasUserCreated && (
        <Alert icon={<IconAlertCircle size={16} />} color="yellow" data-testid="state-permissions-own-missing">
          {interpolate(t.ownFieldMissing, { collection: coll })}
        </Alert>
      )}

      {savedSystemPolicies.length > 0 && (
        <Alert icon={<IconInfoCircle size={16} />} color="gray" variant="light" data-testid="state-permissions-system-notice">
          {interpolate(t.systemPolicy.notice, {
            policies: savedSystemPolicies.map((p) => policyName.get(p) ?? p).join(', '),
          })}
        </Alert>
      )}

      {orphanStates.length > 0 && (
        <Alert icon={<IconAlertCircle size={16} />} color="yellow" data-testid="state-permissions-orphaned">
          <Group gap="sm" justify="space-between" wrap="nowrap">
            <Text size="sm">{interpolate(t.orphaned.notice, { states: orphanStates.join(', ') })}</Text>
            {!disabled && (
              <Button
                size="xs"
                variant="light"
                color="yellow"
                onClick={() => onChange(value.filter((c) => !orphanStates.includes(c.state)))}
                data-testid="state-permissions-orphaned-remove"
              >
                {t.orphaned.remove}
              </Button>
            )}
          </Group>
        </Alert>
      )}

      {workflow && states.length === 0 && !loadError && (
        <Text size="sm" c="dimmed">
          {t.noStates}
        </Text>
      )}

      {workflow && states.length > 0 && columns.length > 0 && (
        <Table withTableBorder withColumnBorders data-testid="state-permissions-table">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t.stateColumn}</Table.Th>
              {columns.map((p) => (
                <Table.Th key={p}>
                  <Stack gap={4}>
                    <Text size="sm" fw={600}>
                      {policyName.get(p) ?? p}
                    </Text>
                    {onEditableFieldsChange && formFields && !isSystemId(p) && (
                      <MultiSelect
                        size="xs"
                        aria-label={t.editableFields.label}
                        title={t.editableFields.help}
                        placeholder={editableFields?.[p]?.length ? undefined : t.editableFields.placeholder}
                        data={columnSelectData(formFields)}
                        value={editableFields?.[p] ?? []}
                        onChange={(next) => setEditable(p, next)}
                        searchable
                        clearable
                        disabled={disabled}
                        data-testid={`state-editable-fields-${p}`}
                      />
                    )}
                    {onHiddenFieldsChange && formFields && !isSystemId(p) && (
                      <MultiSelect
                        size="xs"
                        aria-label={t.hiddenFields.label}
                        title={t.hiddenFields.help}
                        placeholder={hiddenFields?.[p]?.length ? undefined : t.hiddenFields.placeholder}
                        data={columnSelectData(formFields)}
                        value={hiddenFields?.[p] ?? []}
                        onChange={(next) => setHidden(p, next)}
                        searchable
                        clearable
                        disabled={disabled}
                        data-testid={`state-hidden-fields-${p}`}
                      />
                    )}
                  </Stack>
                </Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {states.map((state) => (
              <Table.Tr key={state}>
                <Table.Td>
                  <Text size="sm" fw={500}>
                    {state}
                  </Text>
                </Table.Td>
                {columns.map((policy) => isSystemId(policy) ? (
                  <Table.Td key={policy}>
                    <Text size="xs" c="dimmed" data-testid={`state-cell-${state}-${policy}-na`}>
                      {t.systemPolicy.cell}
                    </Text>
                  </Table.Td>
                ) : (
                  <Table.Td key={policy}>
                    <Stack gap={4}>
                    <SegmentedControl
                      size="xs"
                      disabled={disabled}
                      value={cellOf(policy, state)}
                      onChange={(v) =>
                        onChange(setStateCell(value, policy, state, v as CellValue))
                      }
                      data={[
                        { value: 'none', label: t.none },
                        { value: 'view', label: t.view },
                        { value: 'edit', label: t.edit },
                      ]}
                      data-testid={`state-cell-${state}-${policy}`}
                    />
                    {cellOf(policy, state) !== 'none' && (
                      <Select
                        size="xs"
                        aria-label={t.scope.label}
                        title={t.scope.help}
                        disabled={disabled}
                        allowDeselect={false}
                        value={scopeOf(policy, state)}
                        onChange={(v) =>
                          v && onChange(setStateCellScope(value, policy, state, v as FormStateScope))
                        }
                        data={[
                          { value: 'all', label: t.scope.all },
                          { value: 'own', label: t.scope.own },
                          { value: 'team', label: t.scope.team },
                        ]}
                        data-testid={`state-scope-${state}-${policy}`}
                      />
                    )}
                    </Stack>
                  </Table.Td>
                ))}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
      {workflow && states.length > 0 && columns.length > 0 && (
        <Text size="xs" c="dimmed" data-testid="state-permissions-scope-help">
          {t.scopeHelp}
        </Text>
      )}
    </Stack>
  );
}

export default StatePermissionsEditor;
