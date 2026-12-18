'use client';

import { apiRequest } from '@buildpad/services';
import { configCollectionMeta, FB_CONFIG_COLLECTIONS } from '@buildpad/utils';

/**
 * Configuration transport (SG Enable FB-15): mark the form builder's config
 * collections (`fb_form_versions`, `fb_searchable_fields`) with collection
 * meta `config_collection: true` + `config_key`, so the Engine's revision
 * document carries their rows and a promotion re-creates them (identical rows
 * are left alone, a key with different content is a conflict).
 *
 * @package @buildpad/hooks
 */

/** Result per collection: marked, or why not. */
export interface MarkConfigCollectionResult {
  collection: string;
  ok: boolean;
  error?: string;
}

/**
 * Set `config_collection` / `config_key` on each config collection (default:
 * every `FB_CONFIG_COLLECTIONS` entry) through `PATCH /api/collections/{name}`.
 * Needs schema rights. A collection that fails is reported, the others still run.
 */
export async function markConfigCollections(
  keys: Readonly<Record<string, string | string[]>> = FB_CONFIG_COLLECTIONS,
): Promise<MarkConfigCollectionResult[]> {
  const out: MarkConfigCollectionResult[] = [];
  for (const collection of Object.keys(keys)) {
    const meta = configCollectionMeta(collection, keys);
    if (!meta) continue;
    try {
      await apiRequest(`/api/collections/${collection}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ meta }),
      });
      out.push({ collection, ok: true });
    } catch (err) {
      out.push({ collection, ok: false, error: err instanceof Error ? err.message : String(err) });
    }
  }
  return out;
}
