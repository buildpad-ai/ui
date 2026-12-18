/**
 * Permission-checked export (SG Enable FB-14): `POST /api/utils/export/:collection`
 * reads the rows the caller may read, stores them as a file only the caller
 * (and administrators) can open, and writes an `export` activity entry.
 *
 * @package @buildpad/services
 */

import { apiRequest, ApiRequestError } from './api-request';
import { buildApiUrl, getApiHeadersAsync } from './daas-context';

export type ExportFormat = 'csv' | 'json';

export interface ExportRequest {
  format?: ExportFormat;
  /** Columns to export (default: every readable one). */
  fields?: string[];
  /** DaaS filter of the rows. */
  filter?: Record<string, unknown>;
  /** Sort keys, `-` for descending. */
  sort?: string[];
  /** Row cap (the Engine also caps one file). */
  limit?: number;
}

/** The stored export the Engine answers. */
export interface ExportedFile {
  id: string;
  filename: string;
  rows: number;
}

/** Run an export; resolves to the stored file. Throws the API error (e.g. no rows, no read access). */
export async function exportCollection(collection: string, req: ExportRequest = {}): Promise<ExportedFile> {
  const res = await apiRequest<{ data: ExportedFile }>(`/api/utils/export/${encodeURIComponent(collection)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      format: req.format ?? 'csv',
      ...(req.fields?.length ? { fields: req.fields } : {}),
      ...(req.filter && Object.keys(req.filter).length ? { filter: req.filter } : {}),
      ...(req.sort?.length ? { sort: req.sort } : {}),
      ...(req.limit != null ? { limit: req.limit } : {}),
    }),
  });
  return res.data;
}

/** Download a stored export (`/api/assets/:id?download`, with the session's headers). */
export async function downloadExport(file: ExportedFile): Promise<void> {
  const headers = await getApiHeadersAsync();
  delete headers['Content-Type'];
  const response = await fetch(buildApiUrl(`/api/assets/${encodeURIComponent(file.id)}?download`), { headers });
  if (!response.ok) throw new ApiRequestError(response.status, await response.text());
  const blob = await response.blob();
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') return;
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = file.filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
}

