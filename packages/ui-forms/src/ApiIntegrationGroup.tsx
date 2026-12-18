/**
 * ApiIntegrationGroup
 *
 * Runtime of an API integration group (SG Enable FB-03): a button that sends
 * the form's current values to `POST /api/form-actions/{service}` and hands
 * back only the returned keys that are fields of the group. Never called
 * automatically; on failure the error is shown and no field changes.
 *
 * @package @buildpad/ui-forms
 */

'use client';

import { useState } from 'react';
import { Alert, Button, Group, Paper, Text } from '@mantine/core';
import { IconAlertCircle, IconCloudDownload } from '@tabler/icons-react';
import { useFormAction } from '@buildpad/hooks';
import { useBuildpadTranslations } from '@buildpad/services';
import {
  interpolate,
  mergeFormActionResult,
  type DeepPartial,
  type FormsTranslations,
} from '@buildpad/utils';
import type { FormApiGroup } from '@buildpad/types';

export interface ApiIntegrationGroupProps {
  group: FormApiGroup;
  /** Target collection of the form. */
  collection: string;
  /** Item being edited, if any. */
  itemId?: string | number;
  /**
   * Key of the form this group is on. Sent as `form`, so the Engine binds
   * the service to this form only (two forms on one collection cannot call
   * each other's services).
   */
  formKey?: string;
  /**
   * Called when the service refused with `$error.field`: the message belongs
   * under that field. Without it the message shows under the group.
   */
  onFieldError?: (field: string, message: string) => void;
  /** Current form values (read when the button is clicked). */
  getValues: () => Record<string, unknown>;
  /** Write the returned values of the group's fields. */
  onApply: (values: Record<string, unknown>, applied: string[]) => void;
  disabled?: boolean;
  translations?: DeepPartial<FormsTranslations>;
}

export function ApiIntegrationGroup({
  group,
  collection,
  itemId,
  formKey,
  onFieldError,
  getValues,
  onApply,
  disabled,
  translations,
}: ApiIntegrationGroupProps) {
  const t = useBuildpadTranslations((d) => d.forms, translations).integrations.apiGroups;
  const { call } = useFormAction();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const current = getValues();
      const returned = await call(group.service, {
        collection,
        values: current,
        ...(itemId != null ? { item_id: itemId } : {}),
        ...(formKey ? { form: formKey } : {}),
      });
      const { values, applied } = mergeFormActionResult(current, returned, group);
      if (applied.length === 0) {
        setMessage(t.noValues);
        return;
      }
      const patch: Record<string, unknown> = {};
      for (const k of applied) patch[k] = values[k];
      onApply(patch, applied);
      setMessage(interpolate(t.filled, { count: applied.length }));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const field = (err as { field?: unknown } | null)?.field;
      if (onFieldError && typeof field === 'string' && field) {
        onFieldError(field, message);
        return;
      }
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Paper withBorder p="sm" data-testid={`api-integration-${group.id}`}>
      <Group justify="space-between" wrap="nowrap">
        <Text size="sm" fw={500}>
          {group.label ?? ''}
        </Text>
        <Button
          size="xs"
          variant="light"
          leftSection={<IconCloudDownload size={14} />}
          loading={busy}
          disabled={disabled}
          onClick={() => void run()}
          data-testid={`api-integration-run-${group.id}`}
        >
          {group.button_label || t.defaultButton}
        </Button>
      </Group>
      {message && (
        <Text size="xs" c="dimmed" mt={4} data-testid={`api-integration-message-${group.id}`}>
          {message}
        </Text>
      )}
      {error && (
        <Alert
          mt="xs"
          color="red"
          icon={<IconAlertCircle size={16} />}
          title={t.failedTitle}
          data-testid={`api-integration-error-${group.id}`}
        >
          {error}
        </Alert>
      )}
    </Paper>
  );
}

export default ApiIntegrationGroup;
