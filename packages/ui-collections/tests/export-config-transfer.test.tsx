/**
 * ExportButton (FB-14) and ConfigTransferPanel (FB-15).
 */
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConfigTransferClient } from '@buildpad/services';

const m = vi.hoisted(() => ({ exportCollection: vi.fn(), downloadExport: vi.fn() }));
vi.mock('@buildpad/services', async (orig) => ({
  ...(await orig<typeof import('@buildpad/services')>()),
  exportCollection: m.exportCollection,
  downloadExport: m.downloadExport,
}));

import { ExportButton } from '../src/ExportButton';
import { ConfigTransferPanel, summaryText } from '../src/ConfigTransferPanel';

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('ExportButton', () => {
  it('exports the filtered rows as CSV and downloads the stored file', async () => {
    m.exportCollection.mockResolvedValue({ id: 'f1', filename: 'export-cases.csv', rows: 3 });
    m.downloadExport.mockResolvedValue(undefined);
    wrap(<ExportButton collection="cases" fields={['title']} filter={{ status: { _eq: 'open' } }} />);
    fireEvent.click(screen.getByTestId('export-button'));
    fireEvent.click(await screen.findByTestId('export-button-csv'));
    await waitFor(() => expect(screen.getByTestId('export-button-done').textContent).toContain('3 rows'));
    expect(m.exportCollection).toHaveBeenCalledWith('cases', {
      format: 'csv',
      fields: ['title'],
      filter: { status: { _eq: 'open' } },
      sort: undefined,
      limit: undefined,
    });
    expect(m.downloadExport).toHaveBeenCalledWith({ id: 'f1', filename: 'export-cases.csv', rows: 3 });
  });

  it("shows the Engine's refusal", async () => {
    m.exportCollection.mockRejectedValue(Object.assign(new Error('API error: 400'), { detail: 'No data to export' }));
    wrap(<ExportButton collection="cases" />);
    fireEvent.click(screen.getByTestId('export-button'));
    fireEvent.click(await screen.findByTestId('export-button-json'));
    expect((await screen.findByTestId('export-button-error')).textContent).toContain('No data to export');
  });
});

function fakeClient(over: Partial<ConfigTransferClient> = {}): ConfigTransferClient {
  return {
    listRevisions: vi.fn().mockResolvedValue([
      { template_id: 't', number: 2, hash: 'h', note: 'second', created_at: '2026-12-17T10:00:00Z', created_by: null, tenant_version: 1, summary: { collections: 3, config_rows: 4 } },
    ]),
    getRevision: vi.fn(),
    publish: vi.fn().mockResolvedValue({ number: 3 }),
    listImported: vi.fn().mockResolvedValue([
      { tenant_id: 't2', number: 5, hash: 'h', format: 1, tenant_version: 1, source: { deployment: 'dev', tenant_id: 't' }, summary: {}, created_at: '2026-12-17T10:00:00Z', created_by: null },
    ]),
    importRevision: vi.fn().mockResolvedValue({ number: 6 }),
    dryRun: vi.fn().mockResolvedValue({ id: 'r1', state: 'running', number: 5, kind: 'dry_run' }),
    apply: vi.fn().mockResolvedValue({ id: 'r2', state: 'done', number: 5, kind: 'apply', outcome: 'applied', plan: null, error: null }),
    getRun: vi.fn(),
    waitForRun: vi.fn().mockResolvedValue({
      id: 'r1',
      state: 'done',
      number: 5,
      kind: 'dry_run',
      outcome: 'applied',
      error: null,
      plan: {
        from_revision: null,
        to_revision: 5,
        baseline: false,
        changes: { collections: { added: [{ name: 'cases', id: null, members: [], destructive: false, rows: null }], changed: [], removed: [] } },
        destructive: [],
        drift: {},
        conflicts: [{ kind: 'roles', name: 'Officer', reason: 'changed here' }],
      },
    }),
    adoptIdMap: vi.fn().mockResolvedValue({}),
    importState: vi.fn().mockResolvedValue({ source: { deployment: 'dev', tenant_id: 't' }, record: null, last_outcome: 'applied', last_outcome_at: null, last_run_id: null, id_map: {} }),
    ...over,
  } as ConfigTransferClient;
}

describe('ConfigTransferPanel', () => {
  it('lists revisions with their contents and publishes a new one with a note', async () => {
    const client = fakeClient();
    wrap(<ConfigTransferPanel client={client} />);
    const rows = await screen.findAllByTestId('config-transfer-revision-row');
    expect(rows[0].textContent).toContain('second');
    expect(rows[0].textContent).toContain('3 collections, 4 config rows');
    fireEvent.change(screen.getByTestId('config-transfer-note'), { target: { value: 'release 1' } });
    fireEvent.click(screen.getByTestId('config-transfer-publish'));
    expect((await screen.findByTestId('config-transfer-message')).textContent).toContain('Revision 3 published');
    expect(client.publish).toHaveBeenCalledWith('release 1');
  });

  it('runs a dry run and shows the plan with conflicts, and the import state', async () => {
    const client = fakeClient();
    wrap(<ConfigTransferPanel client={client} />);
    fireEvent.click(screen.getByTestId('config-transfer-tab-import'));
    fireEvent.click(await screen.findByTestId('config-transfer-dry-run-5'));
    const plan = await screen.findByTestId('config-transfer-plan');
    expect(plan.textContent).toContain('collections: cases');
    expect(plan.textContent).toContain('roles: Officer - changed here');
    expect(client.dryRun).toHaveBeenCalledWith(5, { overwrite_drift: false, allow_destructive: false });
    expect(client.waitForRun).toHaveBeenCalledWith('r1');
    expect(screen.getByTestId('config-transfer-state').textContent).toContain('dev');
  });

  it('applies with removals only after the project path is typed', async () => {
    const client = fakeClient();
    wrap(<ConfigTransferPanel client={client} />);
    fireEvent.click(screen.getByTestId('config-transfer-tab-import'));
    await screen.findByTestId('config-transfer-apply-5');
    fireEvent.click(screen.getByTestId('config-transfer-allow-destructive'));
    expect((screen.getByTestId('config-transfer-apply-5') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByTestId('config-transfer-confirm'), { target: { value: 'acme/sg' } });
    fireEvent.click(screen.getByTestId('config-transfer-apply-5'));
    await waitFor(() =>
      expect(client.apply).toHaveBeenCalledWith(5, { overwrite_drift: false, allow_destructive: true, confirm: 'acme/sg' }),
    );
  });

  it('imports a revision file from another project', async () => {
    const client = fakeClient();
    wrap(<ConfigTransferPanel client={client} />);
    fireEvent.click(screen.getByTestId('config-transfer-tab-import'));
    const exported = { template_id: 't', number: 6, hash: 'a'.repeat(64), document: { format: 1 } };
    const file = new File([JSON.stringify(exported)], 'config-revision-6.json', { type: 'application/json' });
    fireEvent.change(screen.getByTestId('config-transfer-file'), { target: { files: [file] } });
    fireEvent.change(screen.getByTestId('config-transfer-deployment'), { target: { value: 'dev' } });
    fireEvent.click(screen.getByTestId('config-transfer-import-btn'));
    expect((await screen.findByTestId('config-transfer-import-message')).textContent).toContain('Revision 6 imported');
    expect(client.importRevision).toHaveBeenCalledWith(exported, 'dev');
  });

  it('shows a 403 from the Engine (not an administrator)', async () => {
    const client = fakeClient({
      listImported: vi.fn().mockRejectedValue(Object.assign(new Error('API error: 403'), { detail: 'Forbidden' })),
    });
    wrap(<ConfigTransferPanel client={client} />);
    fireEvent.click(screen.getByTestId('config-transfer-tab-import'));
    expect((await screen.findByTestId('config-transfer-error')).textContent).toContain('Forbidden');
  });

  it('resolves local_object conflicts through the id map (adopt existing / create new), then dry-runs again', async () => {
    const run = {
      id: 'r1',
      state: 'done',
      number: 5,
      kind: 'dry_run',
      outcome: 'skipped_conflict',
      error: null,
      plan: {
        from_revision: null,
        to_revision: 5,
        baseline: false,
        changes: {},
        destructive: [],
        drift: {},
        conflicts: [
          { kind: 'policy', name: 'Officer', reason: 'local_object' },
          { kind: 'role', name: 'Applicant', reason: 'local_object' },
          { kind: 'field', name: 'cases.uen', reason: 'local_object' },
          { kind: 'workflow', name: 'Review', reason: 'local_object' },
        ],
      },
      id_map_proposals: [
        { kind: 'policy', name: 'Officer', source_id: 'src-pol', target_id: 'here-pol' },
        { kind: 'role', name: 'Applicant', source_id: 'src-role', target_id: 'here-role' },
      ],
    };
    const client = fakeClient({ waitForRun: vi.fn().mockResolvedValue(run) });
    wrap(<ConfigTransferPanel client={client} />);
    fireEvent.click(screen.getByTestId('config-transfer-tab-import'));
    fireEvent.click(await screen.findByTestId('config-transfer-dry-run-5'));
    const resolver = await screen.findByTestId('config-transfer-resolve');
    // A structure conflict (field) is not an Id_Map kind; a workflow with no proposal says so.
    expect(resolver.textContent).not.toContain('cases.uen');
    expect(screen.getByTestId('config-transfer-resolve-workflow:Review').textContent).toContain('No matching object');
    expect((screen.getByTestId('config-transfer-resolve-save') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getAllByText('Adopt existing')[0]);
    fireEvent.click(screen.getAllByText('Create new')[1]);
    fireEvent.click(screen.getByTestId('config-transfer-resolve-save'));
    await waitFor(() => expect(client.adoptIdMap).toHaveBeenCalledTimes(1));
    const [entries, revision] = (client.adoptIdMap as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(revision).toBe(5);
    expect(entries[0]).toEqual({ kind: 'policy', source_id: 'src-pol', target_id: 'here-pol' });
    expect(entries[1].kind).toBe('role');
    expect(entries[1].source_id).toBe('src-role');
    expect(entries[1].target_id).not.toBe('here-role');
    await waitFor(() => expect(client.dryRun).toHaveBeenCalledTimes(2));
  });

  it('summaryText lists only the kinds present', () => {
    expect(summaryText({ collections: 2, fields: 0, module_access_keys: 1 })).toBe('2 collections, 1 module access keys');
  });
});
