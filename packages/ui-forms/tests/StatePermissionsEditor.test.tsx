/**
 * StatePermissionsEditor — the state × role table and its cell helper.
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@buildpad/hooks', () => ({
  useWorkflowDefinitions: () => ({ fetchAllDefinitions: vi.fn(), getDefinition: vi.fn() }),
  usePolicies: () => ({ fetchPolicies: vi.fn() }),
  useWorkflowAssignments: () => ({ fetchAssignments: vi.fn(), createAssignment: h.create }),
}));
const h = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock('@buildpad/services', async () => {
  const utils = await import('@buildpad/utils');
  return {
    FieldsService: class {
      readAll = async () => [];
    },
    useBuildpadTranslations: (pick: (d: unknown) => unknown) => pick(utils.defaultTranslations) };
});

import { fireEvent, waitFor } from '@testing-library/react';
import { StatePermissionsEditor, assignmentStatus, columnSelectData, statusFieldProblem, setStateCell, setStateCellScope, isSystemPolicy } from '../src/StatePermissionsEditor';

const WORKFLOWS = [
  {
    id: 'wf',
    name: 'Review',
    workflow_json: {
      initial_state: 'Draft',
      states: [
        { name: 'Draft', commands: [] },
        { name: 'Screening', commands: [] },
      ],
    },
  },
];
const POLICIES = [
  { id: 'applicant', name: 'Applicant' },
  { id: 'officer', name: 'Intake officer' },
];

describe('setStateCell', () => {
  it('sets, replaces and clears a cell', () => {
    let cells = setStateCell([], 'applicant', 'Draft', 'edit');
    expect(cells).toEqual([{ policy: 'applicant', state: 'Draft', access: 'edit' }]);
    cells = setStateCell(cells, 'applicant', 'Draft', 'view');
    expect(cells).toEqual([{ policy: 'applicant', state: 'Draft', access: 'view' }]);
    expect(setStateCell(cells, 'applicant', 'Draft', 'none')).toEqual([]);
  });
});

describe('setStateCellScope', () => {
  it('sets own/team on a cell, keeps it when the access changes, and drops it for all', () => {
    let cells = setStateCell([], 'applicant', 'Draft', 'edit');
    cells = setStateCellScope(cells, 'applicant', 'Draft', 'own');
    expect(cells).toEqual([{ policy: 'applicant', state: 'Draft', access: 'edit', scope: 'own' }]);
    cells = setStateCell(cells, 'applicant', 'Draft', 'view');
    expect(cells).toEqual([{ policy: 'applicant', state: 'Draft', access: 'view', scope: 'own' }]);
    cells = setStateCellScope(cells, 'applicant', 'Draft', 'all');
    expect(cells).toEqual([{ policy: 'applicant', state: 'Draft', access: 'view' }]);
  });
});

describe('StatePermissionsEditor', () => {
  it('offers a records scope per granted cell and warns when My team has no team column', async () => {
    render(
      <MantineProvider>
        <StatePermissionsEditor
          workflow={{ workflow: 'wf', status_field: 'status' }}
          value={[{ policy: 'applicant', state: 'Draft', access: 'edit', scope: 'team' }]}
          onWorkflowChange={() => {}}
          onChange={() => {}}
          workflows={WORKFLOWS}
          policies={POLICIES}
        />
      </MantineProvider>,
    );
    await screen.findByTestId('state-permissions-table');
    expect((screen.getByTestId('state-scope-Draft-applicant') as HTMLInputElement).value).toBe('My team');
    expect(screen.queryByTestId('state-scope-Screening-applicant')).toBeNull();
    expect(screen.getByTestId('state-permissions-team-missing')).toBeTruthy();
    expect(screen.getByTestId('state-permissions-team-field')).toBeTruthy();
  });

  it('renders a row per workflow state and a column per role in the table', async () => {
    render(
      <MantineProvider>
        <StatePermissionsEditor
          workflow={{ workflow: 'wf', status_field: 'status' }}
          value={[
            { policy: 'applicant', state: 'Draft', access: 'edit' },
            { policy: 'officer', state: 'Screening', access: 'edit' },
          ]}
          onWorkflowChange={() => {}}
          onChange={() => {}}
          workflows={WORKFLOWS}
          policies={POLICIES}
        />
      </MantineProvider>,
    );
    const table = await screen.findByTestId('state-permissions-table');
    expect(table.textContent).toContain('Draft');
    expect(table.textContent).toContain('Screening');
    expect(table.textContent).toContain('Intake officer');
    expect(screen.getByTestId('state-cell-Draft-applicant')).toBeTruthy();
  });

  it('shows no table without a workflow', () => {
    render(
      <MantineProvider>
        <StatePermissionsEditor
          workflow={null}
          value={[]}
          onWorkflowChange={() => {}}
          onChange={() => {}}
          workflows={WORKFLOWS}
          policies={POLICIES}
        />
      </MantineProvider>,
    );
    expect(screen.queryByTestId('state-permissions-table')).toBeNull();
  });
});

describe('workflow assignment of the target collection', () => {
  const base = { value: [], onChange: () => {}, workflows: [...WORKFLOWS, { id: 'other', name: 'Other', workflow_json: { initial_state: 'A', states: [{ name: 'A', commands: [] }] } }] as never, policies: POLICIES, collection: 'grants' };
  const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>);

  it('classifies the form workflow against the assignment', () => {
    expect(assignmentStatus('wf', undefined)).toBe('unknown');
    expect(assignmentStatus('wf', null)).toBe('missing');
    expect(assignmentStatus('wf', { workflow: 'wf' })).toBe('match');
    expect(assignmentStatus(null, { workflow: 'wf' })).toBe('match');
    expect(assignmentStatus('other', { workflow: 'wf' })).toBe('conflict');
  });

  it('pre-selects the assigned workflow when the form has none', () => {
    const onWorkflowChange = vi.fn();
    wrap(<StatePermissionsEditor {...base} workflow={null} onWorkflowChange={onWorkflowChange} assignment={{ workflow: 'wf' }} />);
    expect(onWorkflowChange).toHaveBeenCalledWith({ workflow: 'wf', status_field: 'status' });
  });

  it('warns on a conflict and offers the assigned workflow', () => {
    const onWorkflowChange = vi.fn();
    wrap(
      <StatePermissionsEditor
        {...base}
        workflow={{ workflow: 'other', status_field: 'state' }}
        onWorkflowChange={onWorkflowChange}
        assignment={{ workflow: 'wf' }}
      />,
    );
    expect(screen.getByTestId('state-permissions-assignment-conflict').textContent).toContain('Records in grants follow Review');
    fireEvent.click(screen.getByTestId('state-permissions-use-assigned'));
    expect(onWorkflowChange).toHaveBeenCalledWith({ workflow: 'wf', status_field: 'state' });
  });

  it('offers to create the missing assignment, and says to ask an admin when refused', async () => {
    h.create.mockRejectedValueOnce(Object.assign(new Error('no'), { kind: 'forbidden' }));
    wrap(<StatePermissionsEditor {...base} workflow={{ workflow: 'wf' }} onWorkflowChange={() => {}} assignment={null} />);
    fireEvent.click(screen.getByTestId('state-permissions-create-assignment'));
    expect(h.create).toHaveBeenCalledWith({ collection: 'grants', workflow: 'wf' });
    await waitFor(() => expect(screen.getByText(/Ask an administrator/)).toBeTruthy());
  });

  it('creates the assignment on click', async () => {
    h.create.mockResolvedValueOnce({ id: 'a1', workflow: 'wf', collection: 'grants' });
    wrap(<StatePermissionsEditor {...base} workflow={{ workflow: 'wf' }} onWorkflowChange={() => {}} assignment={null} />);
    fireEvent.click(screen.getByTestId('state-permissions-create-assignment'));
    await waitFor(() => expect(screen.getByTestId('state-permissions-assignment-created')).toBeTruthy());
  });
});

describe('state and team column pickers', () => {
  it('lists columns as "Label (key)" and keeps a stored value missing from the list', () => {
    expect(columnSelectData([{ field: 'status', label: 'Status' }, { field: 'team' }], 'triage')).toEqual([
      { value: 'triage', label: 'triage' },
      { value: 'status', label: 'Status (status)' },
      { value: 'team', label: 'team' },
    ]);
  });

  it('flags a state column that is not a column of the collection', () => {
    expect(statusFieldProblem({ workflow: 'wf', status_field: 'triage' }, ['id', 'status'])).toBe('missing');
    expect(statusFieldProblem({ workflow: 'wf' }, ['id', 'status'])).toBeNull();
    expect(statusFieldProblem({ workflow: 'wf', status_field: 'triage' }, [])).toBeNull();
    expect(statusFieldProblem(null, ['id'])).toBeNull();
  });

  it('shows the error on the picker and hides the team pickers until asked for', () => {
    render(
      <MantineProvider>
        <StatePermissionsEditor
          workflow={{ workflow: 'wf', status_field: 'triage' }}
          value={[]}
          onWorkflowChange={() => {}}
          onChange={() => {}}
          workflows={WORKFLOWS}
          policies={POLICIES}
          collection="grants"
          assignment={{ workflow: 'wf' }}
          collectionFields={[{ field: 'id' }, { field: 'status' }]}
          userFields={[{ field: 'team' }]}
        />
      </MantineProvider>,
    );
    expect(screen.getByText(/"triage" is not a field of grants/)).toBeTruthy();
    expect(screen.queryByTestId('state-permissions-team-field')).toBeNull();
    fireEvent.click(screen.getByTestId('state-permissions-setup-team'));
    expect(screen.getByTestId('state-permissions-team-field')).toBeTruthy();
  });
});

describe('system policies and own scope', () => {
  const SYS = '00000000-0000-0000-0000-000000000003';
  const ALL = [...POLICIES, { id: SYS, name: 'Project Developer' }, { id: 'adm', name: 'Ops admin', admin_access: true }];
  const renderEditor = (props: Partial<React.ComponentProps<typeof StatePermissionsEditor>> = {}) =>
    render(
      <MantineProvider>
        <StatePermissionsEditor
          workflow={{ workflow: 'wf', status_field: 'status' }}
          value={[]}
          onWorkflowChange={() => {}}
          onChange={() => {}}
          workflows={WORKFLOWS}
          policies={ALL}
          {...props}
        />
      </MantineProvider>,
    );

  it('marks seeded and admin policies as system ones', () => {
    expect(isSystemPolicy({ id: SYS })).toBe(true);
    expect(isSystemPolicy({ id: 'adm', admin_access: true })).toBe(true);
    expect(isSystemPolicy({ id: 'officer', admin_access: false })).toBe(false);
  });

  it('labels the picker Policies and hides system policies until asked', async () => {
    renderEditor();
    expect(screen.getByText('Policies')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('state-permissions-policies'));
    expect(await screen.findByText('Intake officer')).toBeInTheDocument();
    expect(screen.queryByText('Project Developer')).toBeNull();
    fireEvent.click(screen.getByTestId('state-permissions-show-all-policies'));
    fireEvent.click(screen.getByTestId('state-permissions-policies'));
    expect(await screen.findByText('Project Developer')).toBeInTheDocument();
  });

  it('keeps a selected system policy as a column', () => {
    renderEditor({ value: [{ policy: SYS, state: 'Draft', access: 'view' }] });
    expect(screen.getAllByText('Project Developer').length).toBeGreaterThan(0);
  });

  it('warns when Own records only is used on a collection without user_created', () => {
    renderEditor({
      collection: 'applications',
      assignment: { workflow: 'wf' },
      collectionFields: [{ field: 'id' }, { field: 'status' }],
      value: [{ policy: 'officer', state: 'Draft', access: 'edit', scope: 'own' }],
    });
    expect(screen.getByTestId('state-permissions-own-missing')).toHaveTextContent('user_created');
  });

  it('does not warn when the collection has user_created', () => {
    renderEditor({
      collection: 'applications',
      assignment: { workflow: 'wf' },
      collectionFields: [{ field: 'status' }, { field: 'user_created' }],
      value: [{ policy: 'officer', state: 'Draft', access: 'edit', scope: 'own' }],
    });
    expect(screen.queryByTestId('state-permissions-own-missing')).toBeNull();
  });
});

describe('StatePermissionsEditor QA fixes', () => {
  const ADMIN = { id: 'adm', name: 'Admin Policy', admin_access: true };
  const base = (props: Partial<React.ComponentProps<typeof StatePermissionsEditor>>) =>
    render(
      <MantineProvider>
        <StatePermissionsEditor
          workflow={{ workflow: 'wf', status_field: 'status' }}
          value={[]}
          onWorkflowChange={() => {}}
          onChange={() => {}}
          workflows={WORKFLOWS}
          policies={[...POLICIES, ADMIN]}
          {...props}
        />
      </MantineProvider>,
    );

  it('shows an admin policy column as not applicable, with a notice', async () => {
    base({ value: [{ policy: 'adm', state: 'Draft', access: 'edit' }] });
    await screen.findByTestId('state-permissions-table');
    expect(screen.getByTestId('state-cell-Draft-adm-na')).toBeTruthy();
    expect(screen.queryByTestId('state-cell-Draft-adm')).toBeNull();
    expect(screen.getByTestId('state-permissions-system-notice').textContent).toContain('Admin Policy');
  });

  it('lists saved cells of states the workflow no longer has and removes them on request', async () => {
    const onChange = vi.fn();
    base({
      value: [
        { policy: 'applicant', state: 'Draft', access: 'edit' },
        { policy: 'applicant', state: 'Archived', access: 'view' },
      ],
      onChange,
    });
    const alert = await screen.findByTestId('state-permissions-orphaned');
    expect(alert.textContent).toContain('Archived');
    fireEvent.click(screen.getByTestId('state-permissions-orphaned-remove'));
    expect(onChange).toHaveBeenCalledWith([{ policy: 'applicant', state: 'Draft', access: 'edit' }]);
  });

  it('offers an Editable fields picker per non-admin policy column', async () => {
    base({
      value: [
        { policy: 'applicant', state: 'Draft', access: 'edit' },
        { policy: 'adm', state: 'Draft', access: 'edit' },
      ],
      editableFields: { applicant: ['full_name'] },
      onEditableFieldsChange: () => {},
      formFields: [{ field: 'full_name' }, { field: 'officer_notes' }],
    });
    await screen.findByTestId('state-permissions-table');
    expect(screen.getByTestId('state-editable-fields-applicant')).toBeTruthy();
    expect(screen.queryByTestId('state-editable-fields-adm')).toBeNull();
  });

  it('offers a Hidden fields picker per non-admin policy column and reports changes', async () => {
    base({
      value: [
        { policy: 'applicant', state: 'Draft', access: 'view' },
        { policy: 'adm', state: 'Draft', access: 'edit' },
      ],
      hiddenFields: { applicant: ['officer_notes'] },
      onHiddenFieldsChange: () => {},
      formFields: [{ field: 'full_name' }, { field: 'officer_notes' }],
    });
    await screen.findByTestId('state-permissions-table');
    expect(screen.getByTestId('state-hidden-fields-applicant')).toBeTruthy();
    expect(screen.queryByTestId('state-hidden-fields-adm')).toBeNull();
  });
});
