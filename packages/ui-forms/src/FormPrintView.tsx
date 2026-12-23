/**
 * FormPrintView
 *
 * A submission as it was filled, laid out for printing: the same
 * `DynamicForm` renderer in read-only mode (from the version the item was
 * stamped with; fields the user may not read stay hidden), under a heading
 * and a Print button. Print CSS (`FormPrintView.css`) drops the app chrome,
 * the button and the read-only note's colouring.
 *
 * @package @buildpad/ui-forms
 */

'use client';

import './FormPrintView.css';

import { Button, Group, Stack, Title } from '@mantine/core';
import { IconPrinter } from '@tabler/icons-react';
import { useState, type ReactNode } from 'react';
import { useBuildpadTranslations } from '@buildpad/services';
import type { DeepPartial, FormsTranslations } from '@buildpad/utils';
import { DynamicForm, type DynamicFormProps } from './DynamicForm';

export interface FormPrintViewProps
  extends Omit<DynamicFormProps, 'readOnly' | 'itemId' | 'enableDrafts' | 'onSuccess' | 'onCancel'> {
  /** The submission (target-collection item) to show. */
  itemId: string | number;
  /** Heading (default: the form's name). */
  title?: ReactNode;
  /** Extra content above the form (e.g. reference, submitted date, status). */
  header?: ReactNode;
  translations?: DeepPartial<FormsTranslations>;
}

export function FormPrintView({ title, header, translations, onResolved, ...rest }: FormPrintViewProps) {
  const t = useBuildpadTranslations((d) => d.forms, translations).formVersions.readOnly;
  const [formName, setFormName] = useState<string>('');
  const [version, setVersion] = useState<number | null>(null);

  return (
    <Stack gap="md" className="bp-form-print" data-testid="form-print-view">
      <Group justify="space-between" align="center">
        <Title order={3}>
          {title ?? formName}
          {title == null && version != null ? ` · v${version}` : ''}
        </Title>
        <Button
          className="bp-no-print"
          variant="default"
          leftSection={<IconPrinter size={16} />}
          onClick={() => window.print()}
          data-testid="form-print-btn"
        >
          {t.print}
        </Button>
      </Group>
      {header}
      <DynamicForm
        {...rest}
        translations={translations}
        itemId={rest.itemId}
        readOnly
        onResolved={(info) => {
          setFormName(info.definition.name);
          setVersion(info.version);
          onResolved?.(info);
        }}
      />
    </Stack>
  );
}

export default FormPrintView;
