/**
 * FormElementSettings
 *
 * Settings of a selected form element (a field config with a `kind`):
 *   - instruction text / divider: the text or title (kept in `note`) and
 *     whether it is hidden;
 *   - decimal, phone, repeating group: the key in the extras JSON, the label,
 *     width and the required / read-only / hidden overrides;
 *   - repeating group: its row fields (key, label, type, required).
 *
 * Edits are emitted as a partial `FormFieldConfig` patch, like
 * `FieldSettingsPanel`; a key change goes through `onRename` so the builder
 * can keep keys unique.
 *
 * @package @buildpad/ui-forms
 */

'use client';

import {
  ActionIcon,
  Badge,
  Button,
  Divider,
  Group,
  SegmentedControl,
  Select,
  Stack,
  Switch,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { useBuildpadTranslations } from '@buildpad/services';
import {
  isDisplayElement,
  phoneValidationRule,
  type DeepPartial,
  type FormsTranslations,
} from '@buildpad/utils';
import type { FormFieldConfig, RepeaterChildField, RepeaterChildType } from '@buildpad/types';
import { toFieldKey } from './field-name';

const CHILD_TYPES: RepeaterChildType[] = ['string', 'text', 'integer', 'decimal', 'boolean', 'date'];

export interface FormElementSettingsProps {
  /** The selected element's config (has a `kind`). */
  config: FormFieldConfig;
  /** Emit a partial config patch. */
  onChange: (patch: Partial<FormFieldConfig>) => void;
  /** Change the element's key; return an error message to refuse it. */
  onRename?: (nextKey: string) => string | null;
  translations?: DeepPartial<FormsTranslations>;
}

export function FormElementSettings({ config, onChange, onRename, translations }: FormElementSettingsProps) {
  const t = useBuildpadTranslations((d) => d.forms, translations);
  const e = t.formElements;
  const s = t.fieldSettingsPanel;
  const kind = config.kind!;
  const display = isDisplayElement(config);

  if (display) {
    return (
      <Stack gap="sm" data-testid="form-element-settings">
        <Group gap="xs">
          <Text size="sm" fw={600}>
            {e.kinds[kind]}
          </Text>
        </Group>
        {kind === 'instruction' ? (
          <Textarea
            label={e.settings.instructionText}
            autosize
            minRows={3}
            value={config.note ?? ''}
            onChange={(ev) => onChange({ note: ev.currentTarget.value })}
            data-testid="form-element-text"
          />
        ) : (
          <TextInput
            label={e.settings.dividerTitle}
            value={config.note ?? ''}
            onChange={(ev) => onChange({ note: ev.currentTarget.value })}
            data-testid="form-element-text"
          />
        )}
        <Switch
          label={s.overrides.hidden}
          checked={config.hidden ?? false}
          onChange={(ev) => onChange({ hidden: ev.currentTarget.checked })}
        />
      </Stack>
    );
  }

  const label = config.note ?? config.extra?.label ?? '';
  const children: RepeaterChildField[] =
    ((config.extra?.options as { fields?: RepeaterChildField[] } | undefined)?.fields) ?? [];
  const setChildren = (next: RepeaterChildField[]) =>
    onChange({
      extra: {
        ...(config.extra ?? { type: 'json' }),
        options: { ...(config.extra?.options ?? {}), fields: next },
      },
    });
  const childKeys = new Set(children.map((c) => c.field));

  return (
    <Stack gap="sm" data-testid="form-element-settings">
      <Group gap="xs">
        <Text size="sm" fw={600}>
          {e.kinds[kind]}
        </Text>
        <Badge size="xs" color="grape" variant="light">
          {t.builderFieldRow.badge.extra}
        </Badge>
      </Group>
      <TextInput
        label={t.addFieldModal.label.label}
        value={label}
        onChange={(ev) =>
          onChange({
            note: ev.currentTarget.value || undefined,
            extra: { ...(config.extra ?? { type: 'string' }), label: ev.currentTarget.value || undefined },
          })
        }
        data-testid="form-element-label"
      />
      {onRename && (
        <KeyInput
          value={config.field}
          onCommit={(next) => {
            const err = onRename(next);
            if (!err && kind === 'phone') onChange({ validation: phoneValidationRule(next) });
            return err;
          }}
          label={e.settings.children.key}
        />
      )}
      <Divider />
      <Text size="xs" fw={500} c="dimmed">
        {s.width.title}
      </Text>
      <SegmentedControl
        size="xs"
        value={config.width ?? 'full'}
        onChange={(v) => onChange({ width: v as 'half' | 'full' })}
        data={[
          { label: s.width.half, value: 'half' },
          { label: s.width.full, value: 'full' },
        ]}
      />
      <Switch
        label={s.overrides.required}
        checked={config.required ?? false}
        onChange={(ev) => onChange({ required: ev.currentTarget.checked })}
      />
      <Switch
        label={s.overrides.readonly}
        checked={config.readonly ?? false}
        onChange={(ev) => onChange({ readonly: ev.currentTarget.checked })}
      />
      <Switch
        label={s.overrides.hidden}
        checked={config.hidden ?? false}
        onChange={(ev) => onChange({ hidden: ev.currentTarget.checked })}
      />

      {kind === 'repeater' && (
        <Stack gap="xs" data-testid="form-element-children">
          <Divider />
          <Text size="sm" fw={500}>
            {e.settings.children.title}
          </Text>
          {children.map((c, i) => (
            <Group key={i} gap={4} wrap="nowrap" align="flex-end">
              <TextInput
                size="xs"
                label={i === 0 ? e.settings.children.name : undefined}
                aria-label={e.settings.children.name}
                value={c.name ?? ''}
                onChange={(ev) => {
                  const name = ev.currentTarget.value;
                  setChildren(children.map((x, j) => (j === i ? { ...x, name } : x)));
                }}
                style={{ flex: 2 }}
              />
              <TextInput
                size="xs"
                label={i === 0 ? e.settings.children.key : undefined}
                aria-label={e.settings.children.key}
                value={c.field}
                onChange={(ev) => {
                  const field = toFieldKey(ev.currentTarget.value) || c.field;
                  setChildren(children.map((x, j) => (j === i ? { ...x, field } : x)));
                }}
                style={{ flex: 2 }}
              />
              <Select
                size="xs"
                label={i === 0 ? e.settings.children.type : undefined}
                aria-label={e.settings.children.type}
                value={c.type ?? 'string'}
                data={CHILD_TYPES.map((ty) => ({ value: ty, label: e.settings.children.types[ty] }))}
                onChange={(v) =>
                  setChildren(children.map((x, j) => (j === i ? { ...x, type: (v ?? 'string') as RepeaterChildType } : x)))
                }
                allowDeselect={false}
                style={{ flex: 2 }}
              />
              <Switch
                size="xs"
                aria-label={e.settings.children.required}
                checked={c.required ?? false}
                onChange={(ev) => {
                  const required = ev.currentTarget.checked;
                  setChildren(children.map((x, j) => (j === i ? { ...x, required } : x)));
                }}
                mb={6}
              />
              <ActionIcon
                size="sm"
                variant="subtle"
                color="red"
                aria-label={e.settings.children.remove}
                onClick={() => setChildren(children.filter((_, j) => j !== i))}
                mb={4}
              >
                <IconTrash size={14} />
              </ActionIcon>
            </Group>
          ))}
          <Button
            size="xs"
            variant="light"
            leftSection={<IconPlus size={14} />}
            onClick={() => {
              let n = children.length + 1;
              while (childKeys.has(`field_${n}`)) n++;
              setChildren([...children, { field: `field_${n}`, name: '', type: 'string' }]);
            }}
            data-testid="form-element-add-child"
          >
            {e.settings.children.add}
          </Button>
        </Stack>
      )}
    </Stack>
  );
}

/** A key input that commits on blur and shows the refusal message. */
function KeyInput({
  value,
  onCommit,
  label,
}: {
  value: string;
  onCommit: (next: string) => string | null;
  label: string;
}) {
  return (
    <TextInput
      key={value}
      label={label}
      defaultValue={value}
      onBlur={(ev) => {
        const next = ev.currentTarget.value.trim();
        if (next === value) return;
        const err = onCommit(next);
        if (err) ev.currentTarget.setCustomValidity(err);
        else ev.currentTarget.setCustomValidity('');
        if (err) ev.currentTarget.reportValidity();
      }}
      data-testid="form-element-key"
    />
  );
}

export default FormElementSettings;
