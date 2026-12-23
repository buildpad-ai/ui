/**
 * ensureFormCollections — create the standard forms collections that do not
 * exist yet (request FB-08): the submission collection, `fb_form_versions`
 * and `fb_submission_drafts`, from the specs in `@buildpad/utils`
 * (`submissionCollectionSpec`, `formVersionsCollectionSpec`,
 * `submissionDraftsCollectionSpec`). Needs schema rights. Collections that
 * already exist are left exactly as they are.
 *
 * The unique index on `fb_form_versions (form_key, version)` cannot be made
 * through the schema API (it creates single-column indexes only): the result
 * carries the SQL to run once (`uniqueIndexSql`).
 *
 * Names go through the form builder's `fb_` prefix like every collection the
 * builder makes (`normalizeCollectionName`).
 */

import type { CollectionSpec } from '@buildpad/types';
import {
  formVersionsCollectionSpec,
  formVersionsUniqueIndexSql,
  submissionCollectionSpec,
  submissionDraftsCollectionSpec,
} from '@buildpad/utils';
import { CollectionsService, normalizeCollectionName } from './collections';

export interface EnsureFormCollectionsOptions {
  /** Submission collection to create, or `false` to skip it. Default `fb_submissions`. */
  submissions?: string | false;
  /** Versions collection, or `false` to skip it. Default `fb_form_versions`. */
  versions?: string | false;
  /** Drafts collection, or `false` to skip it. Default `fb_submission_drafts`. */
  drafts?: string | false;
  /** Service to use (tests, another DaaS config). */
  service?: Pick<CollectionsService, 'readByQuery' | 'createCollection'>;
}

export interface EnsureFormCollectionsResult {
  /** Collections created by this call. */
  created: string[];
  /** Collections that were there already (left unchanged). */
  existing: string[];
  /** Run once to give the versions collection its unique (form_key, version) index; null when versions were skipped. */
  uniqueIndexSql: string | null;
}

export async function ensureFormCollections(
  options: EnsureFormCollectionsOptions = {},
): Promise<EnsureFormCollectionsResult> {
  const service = options.service ?? new CollectionsService();
  const specs: CollectionSpec[] = [];
  let versionsName: string | null = null;
  if (options.submissions !== false) {
    specs.push(submissionCollectionSpec(options.submissions ? normalizeCollectionName(options.submissions) : undefined));
  }
  if (options.versions !== false) {
    const spec = formVersionsCollectionSpec(options.versions ? normalizeCollectionName(options.versions) : undefined);
    versionsName = spec.collection;
    specs.push(spec);
  }
  if (options.drafts !== false) {
    specs.push(submissionDraftsCollectionSpec(options.drafts ? normalizeCollectionName(options.drafts) : undefined));
  }

  const present = new Set((await service.readByQuery()).map((c) => c.collection));
  const created: string[] = [];
  const existing: string[] = [];
  for (const spec of specs) {
    if (present.has(spec.collection)) {
      existing.push(spec.collection);
      continue;
    }
    await service.createCollection(spec);
    created.push(spec.collection);
  }
  return {
    created,
    existing,
    uniqueIndexSql: versionsName ? formVersionsUniqueIndexSql(versionsName) : null,
  };
}
