'use client';

import { useCallback, useEffect, useState } from 'react';
import { ItemsService } from '@buildpad/services';
import type { SearchItemsRow, SearchSkippedSource } from '@buildpad/types';
import { buildSearchRequest, DEFAULT_PARENT_FIELD } from '@buildpad/utils';
import { searchItems } from './useSubmissionSearch';

/**
 * Child records of a parent record (SG Enable FB-10): the items of the child
 * collections whose parent field holds the parent's id. One child collection
 * is read through the items API; several through the structured search
 * (`POST /api/search/items`), each with the caller's own permissions.
 *
 * @package @buildpad/hooks
 */

export interface UseRelatedFormsOptions {
  /** Id of the parent record. Nothing loads while it is empty. */
  parentId: string | number | null | undefined;
  /** Collections whose records may be children. */
  childCollections: string[];
  /** Parent field on the child collections. Default `parent`. */
  parentField?: string;
  /** Columns to read (present in every child collection). */
  fields?: string[];
  /** Sort keys. Default `['-id']`. */
  sort?: string[];
  limit?: number;
}

export interface UseRelatedFormsReturn {
  rows: SearchItemsRow[];
  /** Child collections the caller may not read. */
  skipped: SearchSkippedSource[];
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

/** List the children of a parent record. */
export function useRelatedForms(options: UseRelatedFormsOptions): UseRelatedFormsReturn {
  const { parentId, childCollections, parentField = DEFAULT_PARENT_FIELD, fields, sort, limit = 100 } = options;
  const [rows, setRows] = useState<SearchItemsRow[]>([]);
  const [skipped, setSkipped] = useState<SearchSkippedSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sourcesKey = childCollections.join(',');
  const fieldsKey = (fields ?? []).join(',');
  const sortKey = (sort ?? []).join(',');

  const reload = useCallback(async () => {
    const sources = sourcesKey ? sourcesKey.split(',') : [];
    if (parentId == null || parentId === '' || sources.length === 0) {
      setRows([]);
      setSkipped([]);
      return;
    }
    const cols = fieldsKey ? fieldsKey.split(',') : [];
    const order = sortKey ? sortKey.split(',') : ['-id'];
    const filter = { [parentField]: { _eq: parentId } };
    setLoading(true);
    setError(null);
    try {
      if (sources.length === 1) {
        const source = sources[0];
        const res = await new ItemsService(source).readByQuery({
          filter,
          fields: cols.length ? [...new Set(['id', ...cols])] : undefined,
          sort: order,
          limit,
        });
        setRows((res.data ?? []).map((r) => ({ ...r, source, id: r.id as string | number })));
        setSkipped([]);
      } else {
        const res = await searchItems(
          buildSearchRequest({ sources, filter, fields: cols, sort: order, limit }),
        );
        setRows(res.data);
        setSkipped(res.meta.skipped);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [parentId, sourcesKey, parentField, fieldsKey, sortKey, limit]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { rows, skipped, loading, error, reload };
}
