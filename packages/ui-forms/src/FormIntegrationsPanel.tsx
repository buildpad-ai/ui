/**
 * FormIntegrationsPanel
 *
 * The designer's "Integrations" tab: the form's parent link (FB-10) and its
 * API integration groups (FB-03). Both are carried on the draft and frozen
 * into published versions like the rest of the definition.
 *
 * @package @buildpad/ui-forms
 */

'use client';

import { Divider, Stack } from '@mantine/core';
import type { DeepPartial, FormsTranslations } from '@buildpad/utils';
import type { FormApiGroup, FormParentLink } from '@buildpad/types';
import { ParentLinkSettings } from './ParentLinkSettings';
import { ApiGroupsEditor } from './ApiGroupsEditor';

export interface FormIntegrationsPanelProps {
  parentLink: FormParentLink | null;
  onParentLinkChange: (next: FormParentLink | null) => void;
  apiGroups: FormApiGroup[];
  onApiGroupsChange: (next: FormApiGroup[]) => void;
  /** Data fields placed in the form. */
  placedFields: string[];
  /** Collections offered as suggestions for the parent link. */
  collections?: string[];
  translations?: DeepPartial<FormsTranslations>;
}

export function FormIntegrationsPanel({
  parentLink,
  onParentLinkChange,
  apiGroups,
  onApiGroupsChange,
  placedFields,
  collections,
  translations,
}: FormIntegrationsPanelProps) {
  return (
    <Stack gap="md" maw={640} data-testid="form-integrations-panel">
      <ParentLinkSettings
        value={parentLink}
        onChange={onParentLinkChange}
        collections={collections}
        translations={translations}
      />
      <Divider />
      <ApiGroupsEditor
        value={apiGroups}
        onChange={onApiGroupsChange}
        placedFields={placedFields}
        translations={translations}
      />
    </Stack>
  );
}

export default FormIntegrationsPanel;
