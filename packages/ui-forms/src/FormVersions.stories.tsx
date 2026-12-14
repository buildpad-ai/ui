/**
 * Published versions + permission by workflow state (offline, no DaaS).
 *
 * @package @buildpad/ui-forms
 */

import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { Stack } from '@mantine/core';
import type { FormStatePermission, FormVersion, FormWorkflowBinding } from '@buildpad/types';
import { FormVersionsPanel } from './FormVersionsPanel';
import { StatePermissionsEditor } from './StatePermissionsEditor';

const versions: FormVersion[] = [
  {
    id: 'v2',
    form: 'form-1',
    form_key: 'intake',
    version: 2,
    effective_date: '2026-12-01T00:00:00Z',
    definition: { name: 'Intake', target_collection: 'cases', sections: [] },
    note: 'Added caregiver section',
  },
  {
    id: 'v1',
    form: 'form-1',
    form_key: 'intake',
    version: 1,
    effective_date: '2026-11-01T00:00:00Z',
    definition: { name: 'Intake', target_collection: 'cases', sections: [] },
  },
];

const workflows = [
  {
    id: 'wf-1',
    name: 'Case review',
    workflow_json: {
      states: [{ name: 'draft' }, { name: 'submitted' }, { name: 'approved' }],
    },
  },
] as never;

const policies = [
  { id: 'p-officer', name: 'Case officer' },
  { id: 'p-supervisor', name: 'Supervisor' },
];

const meta: Meta = { title: 'Forms/Versions & State Permissions' };
export default meta;

export const VersionsPanel: StoryObj = {
  render: () => <FormVersionsPanel formId="form-1" versions={versions} />,
};

export const PermissionByState: StoryObj = {
  render: function Render() {
    const [wf, setWf] = useState<FormWorkflowBinding | null>({ workflow: 'wf-1', status_field: 'status' });
    const [cells, setCells] = useState<FormStatePermission[]>([
      { policy: 'p-officer', state: 'draft', access: 'edit' },
      { policy: 'p-supervisor', state: 'submitted', access: 'view' },
    ]);
    return (
      <Stack>
        <StatePermissionsEditor
          workflow={wf}
          value={cells}
          onWorkflowChange={setWf}
          onChange={setCells}
          workflows={workflows}
          policies={policies}
        />
      </Stack>
    );
  },
};
