/**
 * ConfigTransferPanel
 *
 * The project's configuration export / import screen (SG Enable FB-15), over
 * the Engine's `/api/config-transfer` routes:
 *
 * - **Revisions**: the published revisions of this project, newest first,
 *   with "Publish revision" (an optional note) and a download of each
 *   revision as a JSON file (the export).
 * - **Import**: upload a revision file from another project, the imported
 *   revisions, and for each a dry run and an apply (options: overwrite this
 *   project's own changes, allow removals with the project path as
 *   confirmation). The run's plan shows added / changed / removed objects,
 *   removals, drift and conflicts.
 * - **Import state**: the source, the last applied revision and the last
 *   outcome.
 *
 * Who may use it is the Engine's decision: publishing and reading need a
 * project administrator or the `config:transfer` module access key; import,
 * dry run and apply need a project administrator (others get 403, shown as
 * the error). Put it on an admin page of the app; Studio has no such screen.
 *
 * @package @buildpad/ui-collections
 */

'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  FileInput,
  Group,
  Loader,
  Paper,
  SegmentedControl,
  Stack,
  Table,
  Tabs,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { IconAlertCircle, IconDownload, IconUpload } from '@tabler/icons-react';
import {
  configTransfer as defaultClient,
  idMapEntryFor,
  localObjectConflicts,
  useBuildpadTranslations,
  type ConfigIdMapEntry,
  type ConfigImportRun,
  type ConfigImportState,
  type ConfigPlan,
  type ConfigRevision,
  type ConfigRevisionSummary,
  type ConfigTransferClient,
  type ImportedConfigRevision,
} from '@buildpad/services';
import { interpolate, type CollectionsTranslations, type DeepPartial } from '@buildpad/utils';

export interface ConfigTransferPanelProps {
  /** Hide the Import tab (e.g. for a key holder who is not an administrator). */
  hideImport?: boolean;
  /** The client (default: `configTransfer` from @buildpad/services); for tests and stories. */
  client?: ConfigTransferClient;
  translations?: DeepPartial<CollectionsTranslations>;
}

function errorText(err: unknown): string {
  const detail = (err as { detail?: unknown } | null)?.detail;
  if (typeof detail === 'string' && detail) return detail;
  return err instanceof Error ? err.message : String(err);
}

/** "12 collections, 40 fields, ..." with only the kinds present. */
export function summaryText(summary: ConfigRevisionSummary | null | undefined): string {
  return Object.entries(summary ?? {})
    .filter(([, n]) => typeof n === 'number' && n > 0)
    .map(([k, n]) => `${n} ${k.replace(/_/g, ' ')}`)
    .join(', ');
}

function when(iso: string | null | undefined): string {
  return iso ? new Date(iso).toLocaleString() : '';
}

/** A file's text (FileReader where Blob.text is missing). */
function readText(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

/** Save a value as a JSON file in the browser. */
function saveJson(value: unknown, filename: string) {
  if (typeof document === 'undefined' || typeof URL.createObjectURL !== 'function') return;
  const href = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
}

export function ConfigTransferPanel({ hideImport = false, client = defaultClient, translations }: ConfigTransferPanelProps) {
  const t = useBuildpadTranslations((d) => d.collections, translations).configTransfer;
  return (
    <Paper p="md" withBorder data-testid="config-transfer">
      <Stack gap="sm">
        <div>
          <Title order={4}>{t.title}</Title>
          <Text size="sm" c="dimmed">
            {t.description}
          </Text>
        </div>
        <Tabs defaultValue="revisions">
          <Tabs.List>
            <Tabs.Tab value="revisions" data-testid="config-transfer-tab-revisions">
              {t.tabs.revisions}
            </Tabs.Tab>
            {!hideImport && (
              <Tabs.Tab value="import" data-testid="config-transfer-tab-import">
                {t.tabs.import}
              </Tabs.Tab>
            )}
          </Tabs.List>
          <Tabs.Panel value="revisions" pt="sm">
            <RevisionsTab client={client} t={t} />
          </Tabs.Panel>
          {!hideImport && (
            <Tabs.Panel value="import" pt="sm">
              <ImportTab client={client} t={t} />
            </Tabs.Panel>
          )}
        </Tabs>
      </Stack>
    </Paper>
  );
}

type T = CollectionsTranslations['configTransfer'];

function LoadError({ error, retry, t }: { error: string; retry: () => void; t: T }) {
  return (
    <Alert color="red" icon={<IconAlertCircle size={16} />} data-testid="config-transfer-error">
      <Group justify="space-between" gap="sm">
        <Text size="sm">
          {t.loadFailed} {error}
        </Text>
        <Button size="xs" variant="light" color="red" onClick={retry}>
          {t.retry}
        </Button>
      </Group>
    </Alert>
  );
}

function RevisionsTab({ client, t }: { client: ConfigTransferClient; t: T }) {
  const [rows, setRows] = useState<ConfigRevision[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(() => {
    setError(null);
    client
      .listRevisions()
      .then(setRows)
      .catch((err: unknown) => setError(errorText(err)));
  }, [client]);
  useEffect(load, [load]);

  const publish = async () => {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      const before = rows?.[0]?.number ?? null;
      const rev = await client.publish(note.trim() || undefined);
      setMessage(interpolate(rev.number === before ? t.revisions.unchanged : t.revisions.published, { number: rev.number }));
      setNote('');
      load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const download = async (n: number) => {
    try {
      const rev = await client.getRevision(n);
      saveJson(rev, `config-revision-${n}.json`);
    } catch (err) {
      setError(errorText(err));
    }
  };

  return (
    <Stack gap="sm" data-testid="config-transfer-revisions">
      <Group align="flex-end" gap="sm">
        <TextInput
          placeholder={t.revisions.notePlaceholder}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
          style={{ flex: 1 }}
          data-testid="config-transfer-note"
        />
        <Button onClick={() => void publish()} loading={busy} data-testid="config-transfer-publish">
          {t.revisions.publish}
        </Button>
      </Group>
      {message && (
        <Text size="sm" c="green" data-testid="config-transfer-message">
          {message}
        </Text>
      )}
      {error && <LoadError error={error} retry={load} t={t} />}
      {rows == null && !error ? (
        <Loader size="sm" />
      ) : rows && rows.length === 0 ? (
        <Text size="sm" c="dimmed">
          {t.revisions.empty}
        </Text>
      ) : rows ? (
        <Table striped withTableBorder>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t.revisions.columns.number}</Table.Th>
              <Table.Th>{t.revisions.columns.note}</Table.Th>
              <Table.Th>{t.revisions.columns.created}</Table.Th>
              <Table.Th>{t.revisions.columns.summary}</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.map((r) => (
              <Table.Tr key={r.number} data-testid="config-transfer-revision-row">
                <Table.Td>{r.number}</Table.Td>
                <Table.Td>{r.note ?? ''}</Table.Td>
                <Table.Td>{when(r.created_at)}</Table.Td>
                <Table.Td>
                  <Text size="xs">{summaryText(r.summary)}</Text>
                </Table.Td>
                <Table.Td>
                  <Button
                    size="xs"
                    variant="subtle"
                    leftSection={<IconDownload size={14} />}
                    onClick={() => void download(r.number)}
                    data-testid={`config-transfer-download-${r.number}`}
                  >
                    {t.revisions.download}
                  </Button>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      ) : null}
    </Stack>
  );
}

function ImportTab({ client, t }: { client: ConfigTransferClient; t: T }) {
  const it = t.importTab;
  const [rows, setRows] = useState<ImportedConfigRevision[] | null>(null);
  const [state, setState] = useState<ConfigImportState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [deployment, setDeployment] = useState('');
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [overwriteDrift, setOverwriteDrift] = useState(false);
  const [allowDestructive, setAllowDestructive] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [running, setRunning] = useState<string | null>(null);
  const [run, setRun] = useState<ConfigImportRun | null>(null);

  const load = useCallback(() => {
    setError(null);
    client
      .listImported()
      .then(setRows)
      .catch((err: unknown) => setError(errorText(err)));
    client
      .importState()
      .then(setState)
      .catch(() => setState(null));
  }, [client]);
  useEffect(load, [load]);

  const doImport = async () => {
    if (!file) return;
    setImporting(true);
    setError(null);
    setMessage(null);
    try {
      let parsed: unknown;
      try {
        parsed = JSON.parse(await readText(file));
      } catch {
        throw new Error(it.badFile);
      }
      const rev = await client.importRevision(parsed, deployment || 'unknown');
      setMessage(interpolate(it.imported, { number: rev.number }));
      setFile(null);
      load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setImporting(false);
    }
  };

  const start = async (n: number, kind: 'dry_run' | 'apply') => {
    setRunning(`${kind}:${n}`);
    setError(null);
    setRun(null);
    try {
      const options = {
        overwrite_drift: overwriteDrift,
        allow_destructive: allowDestructive,
        ...(kind === 'apply' && allowDestructive && confirm.trim() ? { confirm: confirm.trim() } : {}),
      };
      const started = kind === 'apply' ? await client.apply(n, options) : await client.dryRun(n, options);
      const finished = started.state === 'running' ? await client.waitForRun(started.id) : started;
      setRun(finished);
      if (kind === 'apply') load();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setRunning(null);
    }
  };

  return (
    <Stack gap="sm" data-testid="config-transfer-import">
      <Text size="xs" c="dimmed">
        {it.adminOnly}
      </Text>
      <Group align="flex-end" gap="sm">
        <FileInput
          label={it.file}
          description={it.fileHelp}
          accept="application/json,.json"
          value={file}
          onChange={setFile}
          clearable
          style={{ flex: 1 }}
          data-testid="config-transfer-file"
        />
        <TextInput
          label={it.deployment}
          description={it.deploymentHelp}
          value={deployment}
          onChange={(e) => setDeployment(e.currentTarget.value)}
          data-testid="config-transfer-deployment"
        />
        <Button
          leftSection={<IconUpload size={16} />}
          onClick={() => void doImport()}
          loading={importing}
          disabled={!file}
          data-testid="config-transfer-import-btn"
        >
          {it.import}
        </Button>
      </Group>
      {message && (
        <Text size="sm" c="green" data-testid="config-transfer-import-message">
          {message}
        </Text>
      )}
      {error && <LoadError error={error} retry={load} t={t} />}

      <Group gap="md">
        <Checkbox
          label={it.overwriteDrift}
          checked={overwriteDrift}
          onChange={(e) => setOverwriteDrift(e.currentTarget.checked)}
          data-testid="config-transfer-overwrite-drift"
        />
        <Checkbox
          label={it.allowDestructive}
          checked={allowDestructive}
          onChange={(e) => setAllowDestructive(e.currentTarget.checked)}
          data-testid="config-transfer-allow-destructive"
        />
        {allowDestructive && (
          <TextInput
            size="xs"
            placeholder={it.confirm}
            description={it.confirmHelp}
            value={confirm}
            onChange={(e) => setConfirm(e.currentTarget.value)}
            data-testid="config-transfer-confirm"
          />
        )}
      </Group>

      {rows == null && !error ? (
        <Loader size="sm" />
      ) : rows && rows.length === 0 ? (
        <Text size="sm" c="dimmed">
          {it.empty}
        </Text>
      ) : rows ? (
        <Table striped withTableBorder>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{it.columns.number}</Table.Th>
              <Table.Th>{it.columns.source}</Table.Th>
              <Table.Th>{it.columns.created}</Table.Th>
              <Table.Th>{it.columns.summary}</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {rows.map((r) => (
              <Table.Tr key={r.number} data-testid="config-transfer-imported-row">
                <Table.Td>{r.number}</Table.Td>
                <Table.Td>{r.source?.deployment}</Table.Td>
                <Table.Td>{when(r.created_at)}</Table.Td>
                <Table.Td>
                  <Text size="xs">{summaryText(r.summary)}</Text>
                </Table.Td>
                <Table.Td>
                  <Group gap={4} wrap="nowrap">
                    <Button
                      size="xs"
                      variant="light"
                      loading={running === `dry_run:${r.number}`}
                      disabled={running != null}
                      onClick={() => void start(r.number, 'dry_run')}
                      data-testid={`config-transfer-dry-run-${r.number}`}
                    >
                      {it.dryRun}
                    </Button>
                    <Button
                      size="xs"
                      color="orange"
                      loading={running === `apply:${r.number}`}
                      disabled={running != null || (allowDestructive && !confirm.trim())}
                      onClick={() => void start(r.number, 'apply')}
                      data-testid={`config-transfer-apply-${r.number}`}
                    >
                      {it.apply}
                    </Button>
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      ) : null}

      {run && (
        <RunView
          run={run}
          t={t}
          resolver={
            run.kind === 'dry_run' ? (
              <ConflictResolver
                run={run}
                client={client}
                t={t}
                onSaved={() => void start(run.number, 'dry_run')}
              />
            ) : null
          }
        />
      )}
      <ImportStateView state={state} t={t} />
    </Stack>
  );
}

function PlanList({ title, items, color }: { title: string; items: string[]; color?: string }) {
  if (items.length === 0) return null;
  return (
    <div>
      <Text size="sm" fw={500} c={color}>
        {title}
      </Text>
      <Text size="xs" component="ul" m={0} pl="md">
        {items.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </Text>
    </div>
  );
}

/** The plan of a dry run or an apply: changes per kind, removals, drift and conflicts. */
export function ConfigPlanView({ plan, t }: { plan: ConfigPlan; t: T }) {
  const p = t.plan;
  const added: string[] = [];
  const changed: string[] = [];
  const removed: string[] = [];
  for (const [kind, c] of Object.entries(plan.changes ?? {})) {
    for (const e of c.added ?? []) added.push(`${kind}: ${e.name}`);
    for (const e of c.changed ?? []) changed.push(`${kind}: ${e.name}${e.members?.length ? ` (${e.members.join(', ')})` : ''}`);
    for (const e of c.removed ?? []) removed.push(`${kind}: ${e.name}`);
  }
  const destructive = (plan.destructive ?? []).map(
    (d) => `${d.kind}: ${d.name} (${d.change}${d.rows != null ? `, ${d.rows} rows` : ''})`,
  );
  const drift = Object.entries(plan.drift ?? {}).flatMap(([kind, list]) =>
    (list ?? []).map((d) => `${kind}: ${d.name} (${d.state})`),
  );
  const conflicts = (plan.conflicts ?? []).map((c) => `${c.kind}: ${c.name} - ${c.reason}`);
  const empty = !added.length && !changed.length && !removed.length && !destructive.length && !drift.length && !conflicts.length;
  return (
    <Stack gap={6} data-testid="config-transfer-plan">
      {empty && (
        <Text size="sm" c="dimmed">
          {p.noChanges}
        </Text>
      )}
      <PlanList title={p.added} items={added} color="green" />
      <PlanList title={p.changed} items={changed} />
      <PlanList title={p.removed} items={removed} color="red" />
      <PlanList title={p.destructive} items={destructive} color="red" />
      <PlanList title={p.drift} items={drift} color="orange" />
      <PlanList title={p.conflicts} items={conflicts} color="red" />
    </Stack>
  );
}

/**
 * The `local_object` conflicts of a dry run, each with a choice: adopt the
 * project's existing object (Id_Map source -> its id) or create a new one
 * (source -> a fresh id). Saved through `POST /api/config-transfer/id-map`,
 * then the dry run is repeated.
 */
export function ConflictResolver({
  run,
  client,
  t,
  onSaved,
}: {
  run: ConfigImportRun;
  client: ConfigTransferClient;
  t: T;
  onSaved?: () => void;
}) {
  const r = t.plan.resolve;
  const conflicts = localObjectConflicts(run);
  const [choices, setChoices] = useState<Record<string, 'adopt' | 'new' | 'skip'>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  if (conflicts.length === 0) return null;
  const keyOf = (c: { kind: string; name: string }) => `${c.kind}:${c.name}`;

  const save = async () => {
    const entries: ConfigIdMapEntry[] = [];
    for (const c of conflicts) {
      const choice = choices[keyOf(c)];
      if (choice !== 'adopt' && choice !== 'new') continue;
      const entry = idMapEntryFor(c, choice);
      if (entry) entries.push(entry);
    }
    if (entries.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      await client.adoptIdMap(entries, run.number);
      setMessage(interpolate(r.saved, { count: entries.length }));
      onSaved?.();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const chosen = conflicts.some((c) => c.proposal && (choices[keyOf(c)] === 'adopt' || choices[keyOf(c)] === 'new'));
  return (
    <Stack gap={6} data-testid="config-transfer-resolve">
      <Text size="sm" fw={500}>
        {r.title}
      </Text>
      <Text size="xs" c="dimmed">
        {r.help}
      </Text>
      {conflicts.map((c) => (
        <Group key={keyOf(c)} gap="xs" wrap="wrap" data-testid={`config-transfer-resolve-${keyOf(c)}`}>
          <Text size="xs" style={{ minWidth: 200 }}>
            {c.kind}: {c.name}
          </Text>
          {c.proposal ? (
            <>
              <SegmentedControl
                size="xs"
                value={choices[keyOf(c)] ?? 'skip'}
                onChange={(v) => setChoices((prev) => ({ ...prev, [keyOf(c)]: v as 'adopt' | 'new' | 'skip' }))}
                data={[
                  { value: 'skip', label: r.skip },
                  { value: 'adopt', label: r.adopt },
                  { value: 'new', label: r.createNew },
                ]}
                data-testid={`config-transfer-choice-${keyOf(c)}`}
              />
              <Text size="xs" c="dimmed">
                {interpolate(r.adoptTarget, { target: c.proposal.target_id })}
              </Text>
            </>
          ) : (
            <Text size="xs" c="dimmed">
              {r.noMatch}
            </Text>
          )}
        </Group>
      ))}
      {error && (
        <Text size="xs" c="red">
          {error}
        </Text>
      )}
      {message && (
        <Text size="xs" c="green">
          {message}
        </Text>
      )}
      <Group>
        <Button size="xs" loading={saving} disabled={!chosen} onClick={() => void save()} data-testid="config-transfer-resolve-save">
          {r.save}
        </Button>
      </Group>
    </Stack>
  );
}

function RunView({ run, t, resolver }: { run: ConfigImportRun; t: T; resolver?: ReactNode }) {
  return (
    <Paper withBorder p="sm" data-testid="config-transfer-run">
      <Stack gap={6}>
        <Group gap="xs">
          <Text size="sm" fw={600}>
            {interpolate(t.plan.title, { number: run.number, kind: run.kind })}
          </Text>
          {run.state === 'running' ? (
            <Badge color="gray">{t.importTab.running}</Badge>
          ) : (
            <Badge color={run.error ? 'red' : 'blue'} data-testid="config-transfer-outcome">
              {interpolate(t.plan.outcome, { outcome: run.outcome ?? run.state })}
            </Badge>
          )}
        </Group>
        {run.error && (
          <Text size="sm" c="red">
            {interpolate(t.plan.error, { detail: run.error.detail ?? run.error.class })}
          </Text>
        )}
        {run.plan && <ConfigPlanView plan={run.plan} t={t} />}
        {resolver}
      </Stack>
    </Paper>
  );
}

function ImportStateView({ state, t }: { state: ConfigImportState | null; t: T }) {
  const s = t.state;
  return (
    <Stack gap={2} data-testid="config-transfer-state">
      <Text size="sm" fw={500}>
        {s.title}
      </Text>
      {!state || (!state.source && !state.record) ? (
        <Text size="xs" c="dimmed">
          {s.none}
        </Text>
      ) : (
        <>
          {state.source && (
            <Text size="xs">{interpolate(s.source, { source: `${state.source.deployment} (${state.source.tenant_id})` })}</Text>
          )}
          {state.record && (
            <Text size="xs">{interpolate(s.record, { number: state.record.number, at: when(state.record.synced_at) })}</Text>
          )}
          {state.last_outcome && <Text size="xs">{interpolate(s.lastOutcome, { outcome: state.last_outcome })}</Text>}
        </>
      )}
    </Stack>
  );
}

export default ConfigTransferPanel;
