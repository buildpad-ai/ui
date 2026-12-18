/**
 * FieldSettingsPanel
 *
 * Settings for the currently selected field in the `FormBuilder`: width
 * (half/full), the `required` / `readonly` / `hidden` overrides, a label/help
 * note override, and the embedded `ConditionsEditor`. Edits are emitted as a
 * partial `FormFieldConfig` patch which the builder merges into the definition.
 *
 * For a **new field created from the field-type catalog** (a deferred real
 * column not yet provisioned), the panel additionally edits the field's
 * **label** and — for a **choice interface** — its **choices**, writing them
 * back into the pending `FieldSpec` via the `onNewFieldLabelChange` /
 * `onNewFieldChoicesChange` callbacks. The **column name is read-only** (fixed
 * at the name prompt; DaaS columns aren't renamable — Req 1.2a).
 *
 * For a **file field** (`file`, `files` or `file-image` interface) the panel
 * edits its limits (`file_limits`: allowed types, max size, max files), which
 * the form checks before anything is uploaded (FB-04).
 *
 * @package @buildpad/ui-forms
 */

'use client';

import {
  Badge,
  Divider,
  NumberInput,
  SegmentedControl,
  Select,
  Stack,
  Switch,
  Text,
  TextInput,
} from '@mantine/core';
import { useBuildpadTranslations } from '@buildpad/services';
import { interpolate, type DeepPartial, type FormsTranslations } from '@buildpad/utils';
import { ConditionsEditor } from './ConditionsEditor';
import { ChoicesInput, type Choice } from './ChoicesInput';
import type { Field, FieldCondition, FormFieldConfig, FormFileLimits } from '@buildpad/types';

/** Interfaces that hold files and take `file_limits`. */
export const FILE_INTERFACES: ReadonlySet<string> = new Set(['file', 'files', 'file-image']);

const MB = 1024 * 1024;

/** The rule kinds the panel edits on a plain column field. */
export type FieldRuleKind = '_regex' | '_gte' | '_lte';
const RULE_KINDS: FieldRuleKind[] = ['_regex', '_gte', '_lte'];

/**
 * The single-operator rule of `config.validation` for this field
 * (`{ [field]: { _regex: '…' } }`), else null (none, or a rule shape this
 * panel does not edit).
 */
export function fieldRuleOf(
  field: string,
  validation: Record<string, unknown> | null | undefined,
): { kind: FieldRuleKind; value: string } | null {
  const own = validation?.[field];
  if (!own || typeof own !== 'object' || Array.isArray(own)) return null;
  const entries = Object.entries(own as Record<string, unknown>);
  if (entries.length !== 1) return null;
  const [op, v] = entries[0];
  if (!RULE_KINDS.includes(op as FieldRuleKind)) return null;
  return { kind: op as FieldRuleKind, value: v == null ? '' : String(v) };
}

/** The `validation` filter for a rule (numbers for `_gte`/`_lte`). */
export function fieldRule(field: string, kind: FieldRuleKind, value: string): Record<string, unknown> {
  const n = Number(value);
  const v = kind === '_regex' || value.trim() === '' || Number.isNaN(n) ? value : n;
  return { [field]: { [kind]: v } };
}

function regexError(pattern: string): boolean {
  try {
    new RegExp(pattern);
    return false;
  } catch {
    return true;
  }
}

export interface FieldSettingsPanelProps {
  /** The schema field backing the selected config (for label/type display). */
  schemaField: Field;
  /** The selected field's current config. */
  config: FormFieldConfig;
  /** All collection fields (passed to `ConditionsEditor`'s `FilterPanel`). */
  fields: Field[];
  /** Emit a partial config patch to merge into the definition. */
  onChange: (patch: Partial<FormFieldConfig>) => void;
  /**
   * True when the selected field is a **deferred new real column** (from the
   * catalog, not yet provisioned). Enables label/choices editing and locks the
   * column name.
   */
  isNewColumn?: boolean;
  /** Whether this field's interface needs a choices list (choice interface). */
  requiresChoices?: boolean;
  /** Update the pending field's label (new columns only). */
  onNewFieldLabelChange?: (label: string | undefined) => void;
  /** Update the pending field's choices (new choice columns only). */
  onNewFieldChoicesChange?: (choices: Choice[] | undefined) => void;
  /** Per-instance overrides of the dictionary strings (`forms` namespace). */
  translations?: DeepPartial<FormsTranslations>;
}

/**
 * Edit the layout/override settings + conditions of the selected field.
 */
export function FieldSettingsPanel({
  schemaField,
  config,
  fields,
  onChange,
  isNewColumn = false,
  requiresChoices = false,
  onNewFieldLabelChange,
  onNewFieldChoicesChange,
  translations,
}: FieldSettingsPanelProps) {
  const t = useBuildpadTranslations((d) => d.forms, translations);
  const s = t.fieldSettingsPanel;
  const displayName = schemaField.meta?.note || schemaField.field;
  const currentChoices = (schemaField.meta?.options as { choices?: Choice[] })
    ?.choices;
  const iface = schemaField.meta?.interface ?? '';
  const isFileField = FILE_INTERFACES.has(iface);
  const limits = config.file_limits ?? {};
  // A field the panel can give a rule: a real column that is not a file,
  // group or relation (form elements have their own format settings).
  const ruleable = !config.kind && !isFileField && schemaField.type !== 'alias';
  const rule = fieldRuleOf(config.field, config.validation);
  const customRule = !!config.validation && !rule;
  const setLimits = (patch: Partial<FormFileLimits>) => {
    const next: FormFileLimits = { ...limits, ...patch };
    (Object.keys(next) as Array<keyof FormFileLimits>).forEach((k) => {
      if (next[k] === undefined) delete next[k];
    });
    onChange({ file_limits: Object.keys(next).length ? next : undefined });
  };

  return (
    <Stack gap="sm">
      <div>
        <Text size="sm" fw={600}>
          {displayName}
        </Text>
        <Badge size="xs" variant="light" color="gray">
          {interpolate(s.fieldBadge, {
            field: schemaField.field,
            type: schemaField.type,
          })}
        </Badge>
        {isNewColumn && (
          <Text size="10px" c="dimmed" mt={2}>
            {s.newColumnLocked}
          </Text>
        )}
      </div>

      {isNewColumn && (
        <>
          <TextInput
            size="xs"
            label={s.newLabel.label}
            description={s.newLabel.description}
            placeholder={schemaField.field}
            value={schemaField.meta?.note ?? ''}
            onChange={(e) =>
              onNewFieldLabelChange?.(e.currentTarget.value || undefined)
            }
            data-testid="settings-new-label"
          />
          {requiresChoices && (
            <ChoicesInput
              key={schemaField.field}
              value={currentChoices}
              onChange={(choices) => onNewFieldChoicesChange?.(choices)}
              translations={translations}
            />
          )}
        </>
      )}

      <div>
        <Text size="xs" fw={500} mb={4}>
          {s.width.title}
        </Text>
        <SegmentedControl
          size="xs"
          fullWidth
          value={config.width ?? 'full'}
          onChange={(value) =>
            onChange({ width: value as FormFieldConfig['width'] })
          }
          data={[
            { label: s.width.half, value: 'half' },
            { label: s.width.full, value: 'full' },
          ]}
        />
      </div>

      <Stack gap={6}>
        <Switch
          size="sm"
          label={s.overrides.required}
          checked={config.required ?? false}
          onChange={(e) => onChange({ required: e.currentTarget.checked })}
        />
        <Switch
          size="sm"
          label={s.overrides.readonly}
          checked={config.readonly ?? false}
          onChange={(e) => onChange({ readonly: e.currentTarget.checked })}
        />
        <Switch
          size="sm"
          label={s.overrides.hidden}
          checked={config.hidden ?? false}
          onChange={(e) => onChange({ hidden: e.currentTarget.checked })}
        />
      </Stack>

      {!isNewColumn && (
        <TextInput
          size="xs"
          label={s.noteOverride.label}
          description={s.noteOverride.description}
          placeholder={displayName}
          value={config.note ?? ''}
          onChange={(e) => onChange({ note: e.currentTarget.value || undefined })}
        />
      )}

      {isFileField && (
        <Stack gap={6} data-testid="settings-file-limits">
          <Divider my="xs" />
          <Text size="xs" fw={500}>
            {s.fileLimits.title}
          </Text>
          <TextInput
            size="xs"
            label={s.fileLimits.accept.label}
            description={s.fileLimits.accept.description}
            placeholder={iface === 'file-image' ? 'image/*' : 'image/*,.pdf'}
            value={limits.accept ?? ''}
            onChange={(e) => setLimits({ accept: e.currentTarget.value || undefined })}
            data-testid="settings-file-accept"
          />
          <NumberInput
            size="xs"
            label={s.fileLimits.maxSize.label}
            description={s.fileLimits.maxSize.description}
            min={0}
            decimalScale={2}
            value={limits.max_size ? limits.max_size / MB : ''}
            onChange={(v) =>
              setLimits({ max_size: typeof v === 'number' && v > 0 ? Math.round(v * MB) : undefined })
            }
            data-testid="settings-file-max-size"
          />
          {iface === 'files' && (
            <NumberInput
              size="xs"
              label={s.fileLimits.maxFiles.label}
              description={s.fileLimits.maxFiles.description}
              min={0}
              allowDecimal={false}
              value={limits.max_files ?? ''}
              onChange={(v) =>
                setLimits({ max_files: typeof v === 'number' && v > 0 ? Math.floor(v) : undefined })
              }
              data-testid="settings-file-max-files"
            />
          )}
          {iface === 'files' && (
            <Select
              size="xs"
              label={s.fileLimits.library.label}
              description={s.fileLimits.library.description}
              data={[
                { value: 'all', label: s.fileLimits.library.all },
                { value: 'related', label: s.fileLimits.library.related },
                { value: 'none', label: s.fileLimits.library.none },
              ]}
              value={limits.library ?? 'all'}
              allowDeselect={false}
              onChange={(v) =>
                setLimits({ library: v === 'related' || v === 'none' ? v : undefined })
              }
              data-testid="settings-file-library"
            />
          )}
        </Stack>
      )}

      {ruleable && (
        <Stack gap={6} data-testid="settings-rule">
          <Divider my="xs" />
          <Text size="xs" fw={500}>
            {s.rule.title}
          </Text>
          <Text size="10px" c="dimmed">
            {s.rule.description}
          </Text>
          {customRule ? (
            <Text size="xs" c="dimmed" data-testid="settings-rule-custom">
              {JSON.stringify(config.validation)}
            </Text>
          ) : (
            <>
              <Select
                size="xs"
                label={s.rule.type.label}
                data={[
                  { value: 'none', label: s.rule.type.none },
                  { value: '_regex', label: s.rule.type.regex },
                  { value: '_gte', label: s.rule.type.gte },
                  { value: '_lte', label: s.rule.type.lte },
                ]}
                value={rule?.kind ?? 'none'}
                allowDeselect={false}
                onChange={(v) =>
                  !v || v === 'none'
                    ? onChange({ validation: undefined, validation_message: undefined })
                    : onChange({ validation: fieldRule(config.field, v as FieldRuleKind, rule?.value ?? '') })
                }
                data-testid="settings-rule-kind"
              />
              {rule && (
                <TextInput
                  size="xs"
                  label={s.rule.value}
                  value={rule.value}
                  onChange={(e) => onChange({ validation: fieldRule(config.field, rule.kind, e.currentTarget.value) })}
                  error={rule.kind === '_regex' && regexError(rule.value) ? s.rule.invalidRegex : undefined}
                  data-testid="settings-rule-value"
                />
              )}
            </>
          )}
          {config.validation && (
            <TextInput
              size="xs"
              label={s.rule.message.label}
              description={s.rule.message.description}
              value={config.validation_message ?? ''}
              onChange={(e) => onChange({ validation_message: e.currentTarget.value || undefined })}
              data-testid="settings-rule-message"
            />
          )}
        </Stack>
      )}

      <Divider my="xs" />

      <ConditionsEditor
        fields={fields}
        conditions={config.conditions ?? []}
        onChange={(conditions: FieldCondition[]) => onChange({ conditions })}
        translations={translations}
      />
    </Stack>
  );
}

export default FieldSettingsPanel;
