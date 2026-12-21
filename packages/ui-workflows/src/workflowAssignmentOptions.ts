/**
 * The options of the assignment form's two pickers.
 *
 * An assignment stores the id of a workflow definition and the name of a
 * collection. The form offers both by name, so it needs the whole list of
 * each: a picker fed one page of a paged list (25 rows by default) cannot
 * select a definition past that page, and shows a saved one from past it as
 * blank.
 */
import { toDaaSRequestError } from '@buildpad/hooks';
import { apiRequest } from '@buildpad/services';

/** A workflow definition the Workflow picker can offer: its id (what the assignment stores) and its name. */
export interface WorkflowDefinitionOption {
  id: string;
  name: string;
}

/**
 * The name of every collection the caller can see (`GET /api/collections`),
 * sorted, as the options of the Collection picker.
 *
 * Rejects with a `DaaSRequestError` when the request is refused or fails, and
 * when the answer is not a list — a failed load is never "no collections".
 * One backend serves this route to administrators only; the form falls back
 * to a text field for a caller it refuses.
 */
export async function loadWorkflowCollectionNames(): Promise<string[]> {
  let answer: unknown;
  try {
    answer = await apiRequest<unknown>('/api/collections');
  } catch (err) {
    throw toDaaSRequestError(err);
  }

  // `{ data: [...] }` from both backends (`data: null` for no rows); a bare
  // array is accepted as well
  const data =
    answer && typeof answer === 'object' && !Array.isArray(answer) ? (answer as { data?: unknown }).data : answer;
  if (data === null) return [];
  if (!Array.isArray(data)) {
    throw toDaaSRequestError(new Error('The server answered the collections request without a list of collections'));
  }

  const names = new Set<string>();
  data.forEach((row: unknown) => {
    const name = row && typeof row === 'object' ? (row as { collection?: unknown }).collection : row;
    if (typeof name === 'string' && name) names.add(name);
  });
  return Array.from(names).sort((a, b) => a.localeCompare(b));
}

/** Field types a state name can be written into. */
const STATE_FIELD_TYPES = new Set(['string', 'text', 'varchar', 'char', 'character varying', 'csv', 'hash']);

/**
 * The fields of `collection` that can hold a state name (string-ish types,
 * no aliases), sorted, as the options of the State field picker. A field
 * named `status` comes first, so the form can default to it.
 */
export async function loadWorkflowStateFieldNames(collection: string): Promise<string[]> {
  let answer: unknown;
  try {
    answer = await apiRequest<unknown>(`/api/fields/${encodeURIComponent(collection)}`);
  } catch (err) {
    throw toDaaSRequestError(err);
  }
  const data =
    answer && typeof answer === 'object' && !Array.isArray(answer) ? (answer as { data?: unknown }).data : answer;
  if (data === null) return [];
  if (!Array.isArray(data)) {
    throw toDaaSRequestError(new Error('The server answered the fields request without a list of fields'));
  }
  return pickStateFieldNames(data);
}

/** The string-ish field names of a `/api/fields` answer, `status` first. */
export function pickStateFieldNames(rows: unknown[]): string[] {
  const names = new Set<string>();
  rows.forEach((row) => {
    if (!row || typeof row !== 'object') return;
    const { field, type, meta, schema } = row as {
      field?: unknown;
      type?: unknown;
      meta?: { special?: unknown } | null;
      schema?: { data_type?: unknown } | null;
    };
    if (typeof field !== 'string' || !field) return;
    const special: unknown[] = Array.isArray(meta?.special) ? (meta?.special as unknown[]) : [];
    if (special.some((s) => s === 'alias' || s === 'no-data')) return;
    const kind = String(type ?? schema?.data_type ?? '').toLowerCase();
    if (STATE_FIELD_TYPES.has(kind)) names.add(field);
  });
  return Array.from(names).sort((a, b) => (a === 'status' ? -1 : b === 'status' ? 1 : a.localeCompare(b)));
}
