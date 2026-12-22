/**
 * FormVersionsPanel
 *
 * Lists a form's published versions — number, effective date, publisher,
 * note — marking the current one (what new submissions use) and any
 * scheduled for a later date. Versions are immutable; "View" hands the
 * version to the host (e.g. to open it in `FormPreview`).
 *
 * @package @buildpad/ui-forms
 */

'use client';

import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Stack, Table, Text } from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';
import { useFormVersions } from '@buildpad/hooks';
import { useBuildpadTranslations } from '@buildpad/services';
import { formatLocalDateTime,
  pickCurrentVersion,
  type DeepPartial,
  type FormsTranslations,
} from '@buildpad/utils';
import type { FormVersion } from '@buildpad/types';

export interface FormVersionsPanelProps {
  /** Draft definition id (unsaved form: undefined). */
  formId?: string | number;
  /** Versions collection (default `fb_form_versions`). */
  versionsCollection?: string;
  /** Bump to reload (e.g. after publishing). */
  reloadKey?: number;
  /** Static versions instead of fetching (stories/tests). */
  versions?: FormVersion[];
  /** Open one version. */
  onView?: (version: FormVersion) => void;
  translations?: DeepPartial<FormsTranslations>;
}

export function FormVersionsPanel({
  formId,
  versionsCollection,
  reloadKey = 0,
  versions: staticVersions,
  onView,
  translations,
}: FormVersionsPanelProps) {
  const t = useBuildpadTranslations((d) => d.forms, translations).formVersions.versionsPanel;
  const { list } = useFormVersions({ versionsCollection });
  const [rows, setRows] = useState<FormVersion[]>(staticVersions ?? []);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (staticVersions) {
      setRows(staticVersions);
      return;
    }
    if (formId == null) return;
    let cancelled = false;
    setFailed(false);
    list(formId)
      .then((r) => !cancelled && setRows(r))
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formId, versionsCollection, reloadKey, staticVersions]);

  if (formId == null && !staticVersions) {
    return <Text size="sm" c="dimmed">{t.saveFirst}</Text>;
  }
  if (failed) {
    return (
      <Alert icon={<IconAlertCircle size={16} />} color="yellow">
        {t.loadFailed}
      </Alert>
    );
  }
  if (rows.length === 0) {
    return <Text size="sm" c="dimmed" data-testid="form-versions-empty">{t.empty}</Text>;
  }

  const now = Date.now();
  const current = pickCurrentVersion(rows)?.version ?? null;
  const sorted = [...rows].sort((a, b) => b.version - a.version);

  return (
    <Stack gap="sm">
      <Table withTableBorder data-testid="form-versions-table">
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t.column.version}</Table.Th>
            <Table.Th>{t.column.effective}</Table.Th>
            <Table.Th>{t.column.publishedBy}</Table.Th>
            <Table.Th>{t.column.note}</Table.Th>
            <Table.Th />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {sorted.map((v) => {
            const at = Date.parse(v.effective_date);
            return (
              <Table.Tr key={v.id ?? v.version} data-testid={`form-version-${v.version}`}>
                <Table.Td>
                  <Text size="sm" fw={600} span>
                    v{v.version}
                  </Text>{' '}
                  {v.version === current && (
                    <Badge size="xs" color="green">{t.current}</Badge>
                  )}
                  {at > now && <Badge size="xs" color="gray">{t.scheduled}</Badge>}
                </Table.Td>
                <Table.Td>
                  {formatLocalDateTime(Number.isNaN(at) ? null : at)}
                </Table.Td>
                <Table.Td>{v.user_created ?? ''}</Table.Td>
                <Table.Td>{v.note ?? ''}</Table.Td>
                <Table.Td>
                  {onView && (
                    <Button size="xs" variant="subtle" onClick={() => onView(v)}>
                      {t.view}
                    </Button>
                  )}
                </Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </Stack>
  );
}

export default FormVersionsPanel;
