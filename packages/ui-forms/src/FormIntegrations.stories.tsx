/**
 * Form integrations (offline, no DaaS): the "Searchable fields" palette
 * group, the designer's Integrations tab (parent link + API integration
 * groups) and the related-forms empty state.
 *
 * @package @buildpad/ui-forms
 */

import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { Paper } from '@mantine/core';
import type { FormApiGroup, FormParentLink, SearchableField } from '@buildpad/types';
import { SearchableFieldsPaletteGroup } from './SearchableFieldsPaletteGroup';
import { FormIntegrationsPanel } from './FormIntegrationsPanel';

const searchable: SearchableField[] = [
  { key: 'applicant_nric', label: 'Applicant NRIC', type: 'string', collection: 'fb_submissions', status: 'active', sort: 1 },
  { key: 'household_income', label: 'Household income', type: 'decimal', collection: 'fb_submissions', status: 'active', sort: 2 },
  { key: 'date_of_birth', label: 'Date of birth', type: 'date', collection: 'fb_submissions', status: 'active', sort: 3 },
  { key: 'legacy_ref', label: 'Legacy reference', type: 'string', collection: 'fb_submissions', status: 'retired' },
];

const meta: Meta = { title: 'Forms/Integrations' };
export default meta;

export const SearchableFieldsPalette: StoryObj = {
  render: function Render() {
    const [placed, setPlaced] = useState<string[]>(['date_of_birth']);
    return (
      <Paper withBorder p="sm" maw={280}>
        <SearchableFieldsPaletteGroup
          fields={searchable}
          placed={placed}
          onAdd={(f) => setPlaced((p) => [...p, f.key])}
        />
      </Paper>
    );
  },
};

export const IntegrationsTab: StoryObj = {
  render: function Render() {
    const [link, setLink] = useState<FormParentLink | null>({
      collection: 'fb_submissions',
      field: 'parent',
      child_collections: ['fb_appeals'],
    });
    const [groups, setGroups] = useState<FormApiGroup[]>([
      {
        id: 'api_1',
        label: 'Company details',
        service: 'uen-lookup',
        fields: ['company_name', 'company_address'],
        button_label: 'Fetch from UEN',
      },
    ]);
    return (
      <FormIntegrationsPanel
        parentLink={link}
        onParentLinkChange={setLink}
        apiGroups={groups}
        onApiGroupsChange={setGroups}
        placedFields={['uen', 'company_name', 'company_address', 'contact_email']}
        collections={['fb_submissions', 'fb_appeals']}
      />
    );
  },
};
