import type { Meta, StoryObj } from '@storybook/react';
import type { ConfigRevision, ConfigTransferClient } from '@buildpad/services';
import { ConfigTransferPanel } from './ConfigTransferPanel';

/**
 * ConfigTransferPanel over the Engine's `/api/config-transfer`. `Live` uses
 * the real client (sign in as a project administrator in the DaaS
 * storybook); `Sample` runs on an in-memory client.
 */
const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 150));
const plan = {
  from_revision: 1,
  to_revision: 2,
  baseline: false,
  changes: {
    collections: { added: [{ name: 'fb_appeals', id: null, members: [], destructive: false, rows: null }], changed: [], removed: [] },
    fields: { added: [], changed: [{ name: 'fb_cases.status', id: null, members: ['meta.options'], destructive: false, rows: null }], removed: [] },
  },
  destructive: [],
  drift: { policies: [{ name: 'Officer', id: null, state: 'changed', members: ['permissions'] }] },
  conflicts: [],
};
const sample: ConfigTransferClient = {
  listRevisions: () =>
    delay<ConfigRevision[]>([
      { template_id: 't', number: 2, hash: 'h2', note: 'Appeals form', created_at: '2026-12-17T09:00:00Z', created_by: null, tenant_version: 9, summary: { collections: 6, fields: 48, policies: 3, config_rows: 4 } },
      { template_id: 't', number: 1, hash: 'h1', note: null, created_at: '2026-12-10T09:00:00Z', created_by: null, tenant_version: 5, summary: { collections: 5, fields: 40 } },
    ]),
  getRevision: (n) => delay({ template_id: 't', number: n, hash: 'h', note: null, created_at: '', created_by: null, tenant_version: 1, summary: {}, document: {} }),
  publish: () => delay({ template_id: 't', number: 3, hash: 'h3', note: null, created_at: '', created_by: null, tenant_version: 10, summary: {} }),
  listImported: () =>
    delay([{ tenant_id: 'p', number: 2, hash: 'h2', format: 1, tenant_version: 1, source: { deployment: 'dev', tenant_id: 't' }, summary: { collections: 6 }, created_at: '2026-12-17T10:00:00Z', created_by: null }]),
  importRevision: () => delay({ tenant_id: 'p', number: 3, hash: 'h3', format: 1, tenant_version: 1, source: { deployment: 'dev', tenant_id: 't' }, summary: {}, created_at: '', created_by: null }),
  dryRun: (n) => delay({ id: 'r', kind: 'dry_run', number: n, overwrite_drift: false, allow_destructive: false, state: 'done', outcome: 'skipped_drift', plan, error: null, started_at: '', finished_at: '', created_by: null }),
  apply: (n) => delay({ id: 'r', kind: 'apply', number: n, overwrite_drift: true, allow_destructive: false, state: 'done', outcome: 'applied', plan, error: null, started_at: '', finished_at: '', created_by: null }),
  getRun: () => Promise.reject(new Error('not used')),
  waitForRun: () => Promise.reject(new Error('not used')),
  adoptIdMap: () => delay({}),
  importState: () => delay({ source: { deployment: 'dev', tenant_id: 't' }, record: { number: 1, synced_at: '2026-12-11T09:00:00Z' }, last_outcome: 'applied', last_outcome_at: null, last_run_id: null, id_map: {} }),
};

const meta: Meta<typeof ConfigTransferPanel> = {
  title: 'Collections/ConfigTransferPanel',
  component: ConfigTransferPanel,
};
export default meta;

type Story = StoryObj<typeof ConfigTransferPanel>;

export const Sample: Story = { args: { client: sample } };
export const RevisionsOnly: Story = { args: { client: sample, hideImport: true } };
export const Live: Story = {};
