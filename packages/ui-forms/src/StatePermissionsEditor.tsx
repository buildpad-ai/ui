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
  Group,
  MultiSelect,
  SegmentedControl,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import { IconAlertCircle, IconInfoCircle } from '@tabler/icons-react';
import { usePolicies, useWorkflowDefinitions } from '@buildpad/hooks';
import { useBuildpadTranslations } from '@buildpad/services';
import {
  DEFAULT_FORM_STATUS_FIELD,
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
  policies?: Pick<Policy, 'id' | 'name'>[];
  /** Read-only. */
  disabled?: boolean;
  translations?: DeepPartial<FormsTranslations>;
}

type CellValue = 'none' | FormStateAccess;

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
  translations,
}: StatePermissionsEditorProps) {
  const t = useBuildpadTranslations((d) => d.forms, translations).formVersions.permissionsEditor;
  const { fetchAllDefinitions, getDefinition } = useWorkflowDefinitions();
  const { fetchPolicies } = usePolicies();
  const [workflows, setWorkflows] = useState(staticWorkflows ?? []);
  const [policies, setPolicies] = useState(staticPolicies ?? []);
  const [states, setStates] = useState<string[]>([]);
  const [loadError, setLoadError] = useState(false);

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

  const cellOf = (policy: string, state: string): CellValue =>
    value.find((c) => c.policy === policy && c.state === state)?.access ?? 'none';
  const scopeOf = (policy: string, state: string): FormStateScope =>
    value.find((c) => c.policy === policy && c.state === state)?.scope ?? 'all';
  const usesTeam = value.some((c) => c.scope === 'team');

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
        <TextInput
          label={t.statusField.label}
          description={t.statusField.description}
          value={workflow?.status_field ?? DEFAULT_FORM_STATUS_FIELD}
          onChange={(e) =>
            workflow &&
            onWorkflowChange({ ...workflow, status_field: e.currentTarget.value })
          }
          disabled={disabled || !workflow}
          style={{ width: 200 }}
        />
        <MultiSelect
          label={t.policies.label}
          placeholder={t.policies.placeholder}
          data={policies.map((p) => ({ value: p.id, label: p.name }))}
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
      {workflow && (
        <Group align="flex-end" gap="sm" wrap="wrap">
          <TextInput
            label={t.teamField.label}
            description={t.teamField.description}
            value={workflow.team_field ?? ''}
            onChange={(e) => {
              const v = e.currentTarget.value;
              const { team_field: _t, ...rest } = workflow;
              onWorkflowChange(v ? { ...rest, team_field: v } : rest);
            }}
            disabled={disabled}
            style={{ width: 240 }}
            data-testid="state-permissions-team-field"
          />
          <TextInput
            label={t.userTeamField.label}
            description={t.userTeamField.description}
            value={workflow.user_team_field ?? ''}
            placeholder={workflow.team_field ?? ''}
            onChange={(e) => {
              const v = e.currentTarget.value;
              const { user_team_field: _u, ...rest } = workflow;
              onWorkflowChange(v ? { ...rest, user_team_field: v } : rest);
            }}
            disabled={disabled}
            style={{ width: 240 }}
            data-testid="state-permissions-user-team-field"
          />
        </Group>
      )}
      {usesTeam && !workflow?.team_field?.trim() && (
        <Alert icon={<IconAlertCircle size={16} />} color="yellow" data-testid="state-permissions-team-missing">
          {t.teamFieldMissing}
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
                <Table.Th key={p}>{policyName.get(p) ?? p}</Table.Th>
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
                {columns.map((policy) => (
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
    </Stack>
  );
}

export default StatePermissionsEditor;
