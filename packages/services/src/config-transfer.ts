/**
 * Project configuration export / import (SG Enable FB-15) over the Engine's
 * `/api/config-transfer` routes. Publishing and reading revisions needs a
 * project administrator or the `config:transfer` module access key; import,
 * dry run and apply are for project administrators only (the Engine refuses
 * the others with 403).
 *
 * The export file is a published revision as `GET /revisions/:number`
 * returns it (with its `document` and `hash`); importing it into another
 * project stores it, a dry run reports the plan (changes, destructive
 * changes, drift, conflicts) and an apply writes it.
 *
 * @package @buildpad/services
 */

import { apiRequest } from './api-request';

const BASE = '/api/config-transfer';

/** Counts per kind of a revision document. */
export type ConfigRevisionSummary = Record<string, number>;

/** A published revision of this project. `document` only when read one by one. */
export interface ConfigRevision {
  template_id: string;
  number: number;
  hash: string;
  note: string | null;
  created_at: string;
  created_by: string | null;
  tenant_version: number;
  summary: ConfigRevisionSummary;
  document?: unknown;
}

/** A revision imported into this project from another one. */
export interface ImportedConfigRevision {
  tenant_id: string;
  number: number;
  hash: string;
  format: number;
  tenant_version: number;
  source: { deployment: string; tenant_id: string };
  summary: ConfigRevisionSummary;
  created_at: string;
  created_by: string | null;
}

export interface ConfigPlanEntry {
  name: string;
  id: string | null;
  members: string[];
  destructive: boolean;
  rows: number | null;
}

/** What an apply would change (a dry run's answer), or did change. */
export interface ConfigPlan {
  from_revision: number | null;
  to_revision: number;
  baseline: boolean;
  changes: Record<string, { added: ConfigPlanEntry[]; changed: ConfigPlanEntry[]; removed: ConfigPlanEntry[] }>;
  destructive: Array<{ kind: string; name: string; change: string; rows: number | null }>;
  drift: Record<string, Array<{ name: string; id: string | null; state: string; members: string[] }>>;
  conflicts: Array<{ kind: string; name: string; reason: string }>;
  cron_status?: Array<{ id: string; name: string; from: string | null; to: string }>;
  would_refuse?: Array<Record<string, unknown>>;
}

/** A dry run or an apply; poll it until `state` is `done`. */
export interface ConfigImportRun {
  id: string;
  kind: 'dry_run' | 'apply' | 'adopt' | string;
  number: number;
  overwrite_drift: boolean;
  allow_destructive: boolean;
  state: 'running' | 'done' | string;
  outcome: string | null;
  plan: ConfigPlan | null;
  error: { kind: string | null; name: string | null; class: string; detail?: string | null } | null;
  started_at: string;
  finished_at: string | null;
  created_by: string | null;
  /**
   * A dry run's Id_Map proposals: a source object matched by its natural key
   * (name, key, ...) to an object this project holds under another id.
   */
  id_map_proposals?: ConfigIdMapProposal[] | null;
}

/** One proposal of a dry run: source `source_id` looks like this project's `target_id`. */
export interface ConfigIdMapProposal {
  kind: string;
  name: string;
  source_id: string;
  target_id: string;
}

/** One Id_Map entry a project administrator adopts. */
export interface ConfigIdMapEntry {
  kind: string;
  source_id: string;
  target_id: string;
}

/** The import side of this project: where it imports from and the last outcome. */
export interface ConfigImportState {
  source: { deployment: string; tenant_id: string } | null;
  record: { number: number; synced_at: string } | null;
  last_outcome: string | null;
  last_outcome_at: string | null;
  last_run_id: string | null;
  id_map: Record<string, Record<string, string>>;
}

export interface ConfigRunOptions {
  /** Overwrite what this project changed itself since the last import. */
  overwrite_drift?: boolean;
  /** Allow removals; an apply then also needs `confirm` (the project's path). */
  allow_destructive?: boolean;
  confirm?: string;
}

/**
 * The import body for an exported revision file. `deployment` names where the
 * file came from (free text, e.g. "dev" or the source host).
 */
export function importRequestFromExport(file: unknown, deployment: string): Record<string, unknown> {
  const rev = (file ?? {}) as Partial<ConfigRevision>;
  if (typeof rev.number !== 'number' || typeof rev.hash !== 'string' || rev.document == null || !rev.template_id) {
    throw new Error('Not a revision export: it needs template_id, number, hash and document.');
  }
  return {
    source: { deployment: deployment.trim(), tenant_id: rev.template_id },
    number: rev.number,
    hash: rev.hash,
    document: rev.document,
    id_map: {},
  };
}

type Data<T> = { data: T };

export interface ConfigTransferClient {
  listRevisions: () => Promise<ConfigRevision[]>;
  getRevision: (number: number) => Promise<ConfigRevision>;
  publish: (note?: string) => Promise<ConfigRevision>;
  listImported: () => Promise<ImportedConfigRevision[]>;
  importRevision: (file: unknown, deployment: string) => Promise<ImportedConfigRevision>;
  dryRun: (number: number, options?: ConfigRunOptions) => Promise<ConfigImportRun>;
  apply: (number: number, options?: ConfigRunOptions) => Promise<ConfigImportRun>;
  getRun: (id: string) => Promise<ConfigImportRun>;
  /** Poll a run until it is done (every `intervalMs`, at most `timeoutMs`). */
  waitForRun: (id: string, intervalMs?: number, timeoutMs?: number) => Promise<ConfigImportRun>;
  importState: () => Promise<ConfigImportState>;
  /**
   * Adopt Id_Map entries for this project (`POST /api/config-transfer/id-map`,
   * administrators): resolves a dry run's `local_object` conflicts. Answers
   * the merged map. 409 when an entry contradicts one already stored.
   */
  adoptIdMap: (entries: ConfigIdMapEntry[], revision?: number) => Promise<Record<string, Record<string, string>>>;
}

function runBody(options: ConfigRunOptions = {}): string {
  return JSON.stringify({
    ...(options.overwrite_drift ? { overwrite_drift: true } : {}),
    ...(options.allow_destructive ? { allow_destructive: true } : {}),
    ...(options.confirm ? { confirm: options.confirm } : {}),
  });
}

const post = (body: string) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body });

async function getRun(id: string): Promise<ConfigImportRun> {
  return (await apiRequest<Data<ConfigImportRun>>(`${BASE}/import-runs/${encodeURIComponent(id)}`)).data;
}

/** The `/api/config-transfer` client. */
export const configTransfer: ConfigTransferClient = {
  listRevisions: async () => (await apiRequest<Data<ConfigRevision[]>>(`${BASE}/revisions`)).data ?? [],
  getRevision: async (n: number) => (await apiRequest<Data<ConfigRevision>>(`${BASE}/revisions/${n}`)).data,
  publish: async (note?: string) =>
    (await apiRequest<Data<ConfigRevision>>(`${BASE}/revisions`, post(JSON.stringify(note ? { note } : {})))).data,
  listImported: async () => (await apiRequest<Data<ImportedConfigRevision[]>>(`${BASE}/imported-revisions`)).data ?? [],
  importRevision: async (file: unknown, deployment: string) =>
    (
      await apiRequest<Data<ImportedConfigRevision>>(
        `${BASE}/imported-revisions`,
        post(JSON.stringify(importRequestFromExport(file, deployment))),
      )
    ).data,
  dryRun: async (n: number, options?: ConfigRunOptions) =>
    (await apiRequest<Data<ConfigImportRun>>(`${BASE}/imported-revisions/${n}/dry-run`, post(runBody(options)))).data,
  apply: async (n: number, options?: ConfigRunOptions) =>
    (await apiRequest<Data<ConfigImportRun>>(`${BASE}/imported-revisions/${n}/apply`, post(runBody(options)))).data,
  getRun,
  waitForRun: async (id: string, intervalMs = 1000, timeoutMs = 120_000) => {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const run = await getRun(id);
      if (run.state !== 'running' || Date.now() > deadline) return run;
      await new Promise((r) => setTimeout(r, intervalMs));
    }
  },
  importState: async () => (await apiRequest<Data<ConfigImportState>>(`${BASE}/import-state`)).data,
  adoptIdMap: async (entries: ConfigIdMapEntry[], revision?: number) =>
    (
      await apiRequest<Data<Record<string, Record<string, string>>>>(
        `${BASE}/id-map`,
        post(JSON.stringify({ ...(revision != null ? { revision } : {}), entries })),
      )
    ).data,
};

/** Plan conflict kinds the Id_Map covers (collections, fields and relations are matched by name). */
const ID_MAP_KINDS = new Set([
  'module_access_key', 'policy', 'role', 'permission', 'grant', 'workflow',
  'workflow_binding', 'extension', 'custom_service', 'cron_job',
]);

/** A `local_object` conflict with the proposal that resolves it, when the dry run made one. */
export interface LocalObjectConflict {
  kind: string;
  name: string;
  proposal: ConfigIdMapProposal | null;
}

/** The `local_object` conflicts of a run that the Id_Map can resolve, each with its proposal. */
export function localObjectConflicts(run: Pick<ConfigImportRun, 'plan' | 'id_map_proposals'>): LocalObjectConflict[] {
  const proposals = run.id_map_proposals ?? [];
  return (run.plan?.conflicts ?? [])
    .filter((c) => c.reason === 'local_object' && ID_MAP_KINDS.has(c.kind))
    .map((c) => ({
      kind: c.kind,
      name: c.name,
      proposal: proposals.find((p) => p.kind === c.kind && p.name === c.name) ?? null,
    }));
}

/**
 * The Id_Map entry for a choice: `adopt` maps the source object onto the
 * project's existing one; `new` maps it onto a fresh id, so the apply adds a
 * separate object.
 */
export function idMapEntryFor(
  conflict: LocalObjectConflict,
  choice: 'adopt' | 'new',
  newId: () => string = () => globalThis.crypto.randomUUID(),
): ConfigIdMapEntry | null {
  const p = conflict.proposal;
  if (!p) return null;
  return { kind: p.kind, source_id: p.source_id, target_id: choice === 'adopt' ? p.target_id : newId() };
}
