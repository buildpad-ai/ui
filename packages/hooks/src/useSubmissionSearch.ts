'use client';

import { useCallback, useRef, useState } from 'react';
import { apiRequest } from '@buildpad/services';
import type { SearchItemsRequest, SearchItemsResponse, SearchSkippedSource } from '@buildpad/types';

/**
 * Structured search across submission collections (SG Enable FB-13), over
 * the Engine's `POST /api/search/items`. Each source is read with the
 * caller's own item permissions; sources the caller cannot read come back in
 * `meta.skipped`, fields they may not read come back null.
 *
 * @package @buildpad/hooks
 */

/** Run one search. */
export async function searchItems(body: SearchItemsRequest): Promise<SearchItemsResponse> {
  const res = await apiRequest<RawSearchItemsResponse | null>('/api/search/items', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return {
    data: res?.data ?? [],
    meta: { total: res?.meta?.total ?? 0, skipped: normalizeSkipped(res?.meta) },
  };
}

/** The Engine's answer before normalising `meta.skipped`. */
type RawSearchItemsResponse = Omit<SearchItemsResponse, 'meta'> & {
  meta?: {
    total?: number;
    skipped?: Array<string | SearchSkippedSource>;
    skipped_reasons?: Record<string, string>;
  };
};

/**
 * The Engine names skipped sources as strings with their reasons in
 * `meta.skipped_reasons`; an object form `{source, reason}` is accepted too.
 */
export function normalizeSkipped(meta: RawSearchItemsResponse['meta']): SearchSkippedSource[] {
  const reasons = meta?.skipped_reasons ?? {};
  return (meta?.skipped ?? []).map((s) =>
    typeof s === 'string' ? { source: s, reason: reasons[s] ?? '' } : s,
  );
}

export interface UseSubmissionSearchReturn {
  result: SearchItemsResponse | null;
  loading: boolean;
  error: string | null;
  /** Run a search; an older search that answers later is ignored. */
  search: (body: SearchItemsRequest) => Promise<SearchItemsResponse | null>;
  reset: () => void;
}

/** State around `searchItems`. */
export function useSubmissionSearch(): UseSubmissionSearchReturn {
  const [result, setResult] = useState<SearchItemsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const search = useCallback(async (body: SearchItemsRequest) => {
    const mine = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const res = await searchItems(body);
      if (mine !== seq.current) return null;
      setResult(res);
      return res;
    } catch (err) {
      if (mine !== seq.current) return null;
      setError(err instanceof Error ? err.message : String(err));
      setResult(null);
      return null;
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    seq.current++;
    setResult(null);
    setError(null);
    setLoading(false);
  }, []);

  return { result, loading, error, search, reset };
}
