/**
 * File limits — allowed types, largest size and most files of a file field
 * (request FB-04), checked in the browser before anything is uploaded.
 *
 * A form definition carries them as `file_limits` on the field config
 * (`{ accept, max_size, max_files }`); `fileLimitsToOptions` turns them into
 * the interface props (`accept`, `maxSize`, `maxFiles`) that the `file`,
 * `files` and `file-image` interfaces enforce through `checkFileLimits`.
 *
 * The check runs in the browser only: it saves the user an upload the form
 * would refuse, it does not replace a server-side limit on the files
 * collection.
 *
 * @package @buildpad/utils
 */

import type { FormFileLimits } from '@buildpad/types';

/** The interface props a file field's limits become (`field.meta.options`). */
export interface FileLimitOptions {
  accept?: string;
  maxSize?: number;
  maxFiles?: number;
  /** `'related'`: Add Existing offers only the user's own / related files. */
  libraryScope?: 'all' | 'related';
  /** `false` hides Add Existing (`library: 'none'`). */
  enableSelect?: boolean;
}

/** A file as far as the check needs it (a browser `File` fits). */
export interface FileLike {
  name: string;
  type?: string;
  size: number;
}

/** A file the check refused, and why. */
export interface FileRejection {
  name: string;
  reason: 'type' | 'size' | 'count';
}

/** Result of {@link checkFileLimits}. */
export interface FileLimitCheck<F extends FileLike> {
  accepted: F[];
  rejected: FileRejection[];
}

function positive(n: unknown): number | undefined {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : undefined;
}

/** Limits on a field config → interface props. Absent limits are left out. */
export function fileLimitsToOptions(limits: FormFileLimits | null | undefined): FileLimitOptions {
  if (!limits) return {};
  const out: FileLimitOptions = {};
  if (limits.accept && limits.accept.trim()) out.accept = limits.accept.trim();
  const size = positive(limits.max_size);
  if (size) out.maxSize = size;
  const count = positive(limits.max_files);
  if (count) out.maxFiles = Math.floor(count);
  if (limits.library === 'related') out.libraryScope = 'related';
  if (limits.library === 'none') out.enableSelect = false;
  return out;
}

/**
 * Whether a file matches an `accept` list (the HTML `accept` syntax:
 * comma-separated MIME types, `type/*` wildcards and `.ext` extensions,
 * case-insensitive). An empty list accepts everything.
 */
export function matchesAccept(file: Pick<FileLike, 'name' | 'type'>, accept: string | string[] | null | undefined): boolean {
  const list = (Array.isArray(accept) ? accept : (accept ?? '').split(','))
    .map((a) => a.trim().toLowerCase())
    .filter(Boolean);
  if (list.length === 0) return true;
  const name = file.name.toLowerCase();
  const type = (file.type ?? '').toLowerCase();
  return list.some((a) => {
    if (a.startsWith('.')) return name.endsWith(a);
    if (a.endsWith('/*')) return type.startsWith(a.slice(0, -1));
    return type === a;
  });
}

/**
 * Split files into the ones the limits accept and the ones they refuse.
 * Type and size are checked per file; then the count: `existing` files are
 * already held, so only `maxFiles - existing` of the accepted ones are kept,
 * in order, and the rest are refused with reason `count`.
 */
export function checkFileLimits<F extends FileLike>(
  files: F[],
  limits: FileLimitOptions,
  existing = 0,
): FileLimitCheck<F> {
  const accepted: F[] = [];
  const rejected: FileRejection[] = [];
  const maxSize = positive(limits.maxSize);
  const maxFiles = positive(limits.maxFiles);
  let room = maxFiles ? Math.max(0, Math.floor(maxFiles) - existing) : Infinity;
  for (const f of files) {
    if (!matchesAccept(f, limits.accept)) rejected.push({ name: f.name, reason: 'type' });
    else if (maxSize && f.size > maxSize) rejected.push({ name: f.name, reason: 'size' });
    else if (room <= 0) rejected.push({ name: f.name, reason: 'count' });
    else {
      accepted.push(f);
      room--;
    }
  }
  return { accepted, rejected };
}

/** A byte count for people: `512 B`, `2 KB`, `10 MB`, `1.5 GB`. */
export function formatFileSize(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let n = bytes;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  const rounded = n >= 10 || Number.isInteger(n) ? Math.round(n) : Math.round(n * 10) / 10;
  return `${rounded} ${units[i]}`;
}

/**
 * A field's `options` with the form builder's limits written in, in the
 * spelling the Engine enforces (`file_limits: { accept, max_size, max_files }`,
 * bytes) plus the browser spelling (`accept`, `maxSize`, `maxFiles`) that the
 * stock file interfaces read. Matches Studio's file-field settings. Other
 * options (`file_access`, `folder`, …) are kept; limits not set are removed.
 */
export function withFieldFileLimits(
  options: Record<string, unknown> | null | undefined,
  limits: FormFileLimits | null | undefined,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...(options ?? {}) };
  delete next.accept;
  delete next.maxSize;
  delete next.maxFiles;
  delete next.allowed_types;
  const out: Record<string, unknown> = {};
  const accept = limits?.accept?.trim();
  if (accept) out.accept = accept;
  const size = positive(limits?.max_size);
  if (size) out.max_size = Math.round(size);
  const count = positive(limits?.max_files);
  if (count) out.max_files = Math.floor(count);
  if (Object.keys(out).length > 0) next.file_limits = out;
  else delete next.file_limits;
  if (out.accept) next.accept = out.accept;
  if (out.max_size) next.maxSize = out.max_size;
  if (out.max_files) next.maxFiles = out.max_files;
  return next;
}
