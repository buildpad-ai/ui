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
}));
vi.mock('@buildpad/services', async () => {
  const utils = await import('@buildpad/utils');
  return { useBuildpadTranslations: (pick: (d: unknown) => unknown) => pick(utils.defaultTranslations) };
});

import { StatePermissionsEditor, setStateCell, setStateCellScope } from '../src/StatePermissionsEditor';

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
