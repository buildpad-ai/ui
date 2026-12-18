/**
 * ApiGroupsEditor
 *
 * Designer settings of a form's API integration groups (SG Enable FB-03):
 * each group names a server-side form action (a custom service with meta
 * `form_action: true`), the placed fields it may fill and its button text.
 *
 * @package @buildpad/ui-forms
 */

'use client';

import { Alert, Button, Card, MultiSelect, Select, Stack, Text, TextInput, Title } from '@mantine/core';
import { useFormActionServices, type FormActionServiceOption } from '@buildpad/hooks';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { useBuildpadTranslations } from '@buildpad/services';
import { checkApiGroup, type DeepPartial, type FormsTranslations } from '@buildpad/utils';
import type { FormApiGroup } from '@buildpad/types';

export interface ApiGroupsEditorProps {
  value: FormApiGroup[];
  onChange: (next: FormApiGroup[]) => void;
  /** Keys of the data fields placed in the form. */
  placedFields: string[];
  /**
   * Names of the services a group may call. Default: read from the DaaS
   * (active services marked `form_action`); when that list cannot be read
   * the service name is typed.
   */
  services?: string[];
  translations?: DeepPartial<FormsTranslations>;
}

export function ApiGroupsEditor({ value, onChange, placedFields, services, translations }: ApiGroupsEditorProps) {
  const t = useBuildpadTranslations((d) => d.forms, translations).integrations.apiGroups;
  const loaded = useFormActionServices(services == null);
  // Picker options: the readable name as the label, the key (the saved value) below it.
  const options: FormActionServiceOption[] | null = services
    ? services.map((name) => ({ name, label: name, description: null }))
    : (loaded.options ?? (loaded.services ? loaded.services.map((name) => ({ name, label: name, description: null })) : null));
  const byName = new Map((options ?? []).map((o) => [o.name, o]));
  const patch = (i: number, p: Partial<FormApiGroup>) =>
    onChange(value.map((g, j) => (j === i ? { ...g, ...p } : g)));

  const add = () => {
    const ids = new Set(value.map((g) => g.id));
    let n = value.length + 1;
    while (ids.has(`api_${n}`)) n++;
    onChange([...value, { id: `api_${n}`, service: '', fields: [] }]);
  };

  return (
    <Stack gap="xs" data-testid="api-groups-editor">
      <Title order={5}>{t.title}</Title>
      <Text size="xs" c="dimmed">
        {t.help}
      </Text>
      {value.map((g, i) => {
        const problem = checkApiGroup(g, placedFields);
        return (
          <Card key={g.id} withBorder padding="sm" data-testid={`api-group-${g.id}`}>
            <Stack gap={6}>
              <TextInput label={t.label} value={g.label ?? ''} onChange={(e) => patch(i, { label: e.currentTarget.value })} />
              {options ? (
                <Select
                  label={t.service}
                  description={t.serviceHelp}
                  data={[
                    ...(g.service && !byName.has(g.service) ? [{ value: g.service, label: g.service }] : []),
                    ...options.map((o) => ({ value: o.name, label: o.label })),
                  ]}
                  renderOption={({ option }) => {
                    const o = byName.get(option.value);
                    return (
                      <div>
                        <Text size="sm">{option.label}</Text>
                        {o?.description && (
                          <Text size="xs" c="dimmed">
                            {o.description}
                          </Text>
                        )}
                        {option.label !== option.value && (
                          <Text size="xs" c="dimmed" ff="monospace">
                            {option.value}
                          </Text>
                        )}
                      </div>
                    );
                  }}
                  value={g.service || null}
                  onChange={(v) => patch(i, { service: v ?? '' })}
                  searchable
                  nothingFoundMessage={t.noServices}
                  placeholder={options.length === 0 ? t.noServices : undefined}
                  data-testid={`api-group-service-${g.id}`}
                />
              ) : (
                <TextInput
                  label={t.service}
                  description={t.serviceHelp}
                  value={g.service}
                  onChange={(e) => patch(i, { service: e.currentTarget.value.trim() })}
                  data-testid={`api-group-service-${g.id}`}
                />
              )}
              <MultiSelect
                label={t.fields}
                data={placedFields}
                value={g.fields}
                onChange={(v) => patch(i, { fields: v })}
                searchable
              />
              <TextInput
                label={t.buttonLabel}
                placeholder={t.defaultButton}
                value={g.button_label ?? ''}
                onChange={(e) => patch(i, { button_label: e.currentTarget.value })}
              />
              {problem && (
                <Alert color="yellow" variant="light" p="xs">
                  {t.problems[problem]}
                </Alert>
              )}
              <Button
                size="xs"
                variant="subtle"
                color="red"
                leftSection={<IconTrash size={12} />}
                onClick={() => onChange(value.filter((_, j) => j !== i))}
              >
                {t.remove}
              </Button>
            </Stack>
          </Card>
        );
      })}
      <Button size="xs" variant="light" leftSection={<IconPlus size={14} />} onClick={add} data-testid="api-group-add">
        {t.add}
      </Button>
    </Stack>
  );
}

export default ApiGroupsEditor;
