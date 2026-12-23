/**
 * ExportButton
 *
 * The permission-checked export (SG Enable FB-14): a button with a CSV / JSON
 * menu that calls `POST /api/utils/export/:collection` for the rows the user
 * may read (narrowed by `filter`, `fields`, `sort`), then downloads the stored
 * file (`exportCollection` / `downloadExport` in @buildpad/services). The Engine writes an `export` activity entry and lets only the user
 * (and administrators) open the file.
 *
 * @package @buildpad/ui-collections
 */

'use client';

import { useState } from 'react';
import { Button, Group, Menu, Text } from '@mantine/core';
import { IconChevronDown, IconDownload } from '@tabler/icons-react';
import {
  downloadExport,
  exportCollection,
  useBuildpadTranslations,
  type ExportFormat,
  type ExportedFile,
} from '@buildpad/services';
import { interpolate, type CollectionsTranslations, type DeepPartial } from '@buildpad/utils';

export interface ExportButtonProps {
  collection: string;
  /** Columns to export (default: every readable one). */
  fields?: string[];
  /** DaaS filter, e.g. the list's current filter. */
  filter?: Record<string, unknown>;
  sort?: string[];
  limit?: number;
  /** Formats offered (default both). */
  formats?: ExportFormat[];
  /** Download the file after export (default true). */
  download?: boolean;
  onExported?: (file: ExportedFile) => void;
  disabled?: boolean;
  translations?: DeepPartial<CollectionsTranslations>;
}

export function ExportButton({
  collection,
  fields,
  filter,
  sort,
  limit,
  formats = ['csv', 'json'],
  download = true,
  onExported,
  disabled,
  translations,
}: ExportButtonProps) {
  const t = useBuildpadTranslations((d) => d.collections, translations).exportButton;
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<ExportedFile | null>(null);

  const start = async (format: ExportFormat) => {
    setExporting(true);
    setError(null);
    setDone(null);
    try {
      const file = await exportCollection(collection, { format, fields, filter, sort, limit });
      if (download) await downloadExport(file);
      setDone(file);
      onExported?.(file);
    } catch (err) {
      const detail = (err as { detail?: unknown } | null)?.detail;
      setError(typeof detail === 'string' && detail ? detail : err instanceof Error ? err.message : String(err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <Group gap="xs" wrap="nowrap">
      <Menu position="bottom-end" withinPortal>
        <Menu.Target>
          <Button
            variant="default"
            leftSection={<IconDownload size={16} />}
            rightSection={<IconChevronDown size={14} />}
            loading={exporting}
            disabled={disabled}
            data-testid="export-button"
          >
            {t.label}
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          {formats.map((f) => (
            <Menu.Item key={f} onClick={() => void start(f)} data-testid={`export-button-${f}`}>
              {f === 'csv' ? t.csv : t.json}
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>
      {done && !error && (
        <Text size="xs" c="dimmed" data-testid="export-button-done">
          {interpolate(t.done, { rows: done.rows, filename: done.filename })}
        </Text>
      )}
      {error && (
        <Text size="xs" c="red" data-testid="export-button-error">
          {t.failed}: {error}
        </Text>
      )}
    </Group>
  );
}

export default ExportButton;
