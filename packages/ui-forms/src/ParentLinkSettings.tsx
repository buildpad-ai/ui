/**
 * ParentLinkSettings
 *
 * Designer option "Parent link" (SG Enable FB-10): the collection a form's
 * submissions point at, the many-to-one field holding the link (default
 * `parent`, immutable once set: field meta `immutable: true` on the Engine)
 * and the child collections listed under "Related forms".
 *
 * @package @buildpad/ui-forms
 */

'use client';

import { Button, Stack, Switch, TagsInput, Text, TextInput, Title } from '@mantine/core';
import { useBuildpadTranslations } from '@buildpad/services';
import {
  DEFAULT_PARENT_FIELD,
  type DeepPartial,
  type FormsTranslations,
} from '@buildpad/utils';
import type { FormParentLink } from '@buildpad/types';

export interface ParentLinkSettingsProps {
  value: FormParentLink | null | undefined;
  onChange: (next: FormParentLink | null) => void;
  /** Collections offered as suggestions. */
  collections?: string[];
  translations?: DeepPartial<FormsTranslations>;
}

export function ParentLinkSettings({ value, onChange, collections = [], translations }: ParentLinkSettingsProps) {
  const t = useBuildpadTranslations((d) => d.forms, translations).integrations.parentLink;
  const enabled = value != null;

  return (
    <Stack gap="xs" data-testid="parent-link-settings">
      <Title order={5}>{t.title}</Title>
      <Text size="xs" c="dimmed">
        {t.help}
      </Text>
      <Switch
        label={t.title}
        checked={enabled}
        onChange={(e) => onChange(e.currentTarget.checked ? { collection: '', field: DEFAULT_PARENT_FIELD } : null)}
        data-testid="parent-link-toggle"
      />
      {enabled && (
        <>
          <TextInput
            label={t.collection}
            value={value.collection}
            list="bp-parent-link-collections"
            onChange={(e) => onChange({ ...value, collection: e.currentTarget.value.trim() })}
            data-testid="parent-link-collection"
          />
          <datalist id="bp-parent-link-collections">
            {collections.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <TextInput
            label={t.field}
            value={value.field ?? DEFAULT_PARENT_FIELD}
            onChange={(e) => onChange({ ...value, field: e.currentTarget.value.trim() || DEFAULT_PARENT_FIELD })}
            data-testid="parent-link-field"
          />
          <TagsInput
            label={t.childCollections}
            description={t.childCollectionsHelp}
            data={collections}
            value={value.child_collections ?? []}
            onChange={(v) => onChange({ ...value, child_collections: v })}
          />
          <Button variant="subtle" color="red" size="xs" onClick={() => onChange(null)}>
            {t.remove}
          </Button>
        </>
      )}
    </Stack>
  );
}

export default ParentLinkSettings;
