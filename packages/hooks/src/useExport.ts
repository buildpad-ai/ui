'use client';

import { useCallback, useState } from 'react';
import {
  downloadExport,
  exportCollection,
  type ExportedFile,
  type ExportFormat,
  type ExportRequest,
} from '@buildpad/services';

/**
 * `useExport`: run the permission-checked export of one collection
 * (`exportCollection` in @buildpad/services) and download the file.
 *
 * @package @buildpad/hooks
 */

export { downloadExport, exportCollection };
export type { ExportedFile, ExportFormat, ExportRequest };

export interface UseExportReturn {
  /** True while an export runs. */
  exporting: boolean;
  error: string | null;
  /** The last stored export. */
  last: ExportedFile | null;
  /** Export and (unless `download: false`) download the file. */
  run: (req?: ExportRequest & { download?: boolean }) => Promise<ExportedFile | null>;
}

/** Export one collection: the button state, the error and the last file. */
export function useExport(collection: string): UseExportReturn {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<ExportedFile | null>(null);
  const run = useCallback(
    async (req: ExportRequest & { download?: boolean } = {}) => {
      setExporting(true);
      setError(null);
      try {
        const { download = true, ...body } = req;
        const file = await exportCollection(collection, body);
        setLast(file);
        if (download) await downloadExport(file);
        return file;
      } catch (err) {
        const detail = (err as { detail?: unknown } | null)?.detail;
        setError(typeof detail === 'string' && detail ? detail : err instanceof Error ? err.message : String(err));
        return null;
      } finally {
        setExporting(false);
      }
    },
    [collection],
  );
  return { exporting, error, last, run };
}
