'use client';

import { useCallback, useMemo } from 'react';
import { apiRequest, ItemsService } from '@buildpad/services';
import type { AnyItem, FormSubmissionDraft } from '@buildpad/types';
import { DEFAULT_FORM_DRAFTS_COLLECTION } from '@buildpad/utils';

/**
 * useFormSubmissionDrafts
 *
 * Saves a partly-filled submission without validation so the user can come
 * back to it. Drafts are items of an ordinary consumer-owned collection
 * (default `fb_submission_drafts`), one per user and form key, read back with
 * `user_created = $CURRENT_USER` — so give roles item rights on it filtered
 * the same way. The draft is deleted once the submission is made.
 *
 * @package @buildpad/hooks
 */

export interface UseFormSubmissionDraftsReturn {
  /**
   * The current user's draft for a form, or null. Filters on
   * `user_created = userId` when the id is given; else on `$CURRENT_USER`, and
   * when the backend refuses that in a query filter (400) it reads
   * `/api/users/me` and filters on the id. Other errors are thrown.
   */
  load: (formKey: string, options?: { userId?: string | null }) => Promise<FormSubmissionDraft | null>;
  /** Create or replace the current user's draft. */
  save: (draft: FormSubmissionDraft) => Promise<FormSubmissionDraft>;
  /** Delete a draft. */
  remove: (id: string) => Promise<void>;
}

function rowToDraft(row: AnyItem): FormSubmissionDraft {
  return {
    id: row.id as string,
    form_key: String(row.form_key ?? ''),
    form_version: row.form_version == null ? null : Number(row.form_version),
    data: (row.data ?? {}) as Record<string, unknown>,
    user_created: (row.user_created as string | null | undefined) ?? null,
    date_updated: (row.date_updated as string | null | undefined) ?? null,
  };
}

export function useFormSubmissionDrafts(
  draftsCollection: string = DEFAULT_FORM_DRAFTS_COLLECTION,
): UseFormSubmissionDraftsReturn {
  const service = useMemo(() => new ItemsService(draftsCollection), [draftsCollection]);

  const load = useCallback(
    async (formKey: string, options?: { userId?: string | null }) => {
      const query = (owner: string) =>
        service.readByQuery({
          filter: { form_key: { _eq: formKey }, user_created: { _eq: owner } },
          sort: ['-date_updated'],
          limit: 1,
        });
      let resp;
      if (options?.userId) {
        resp = await query(options.userId);
      } else {
        try {
          resp = await query('$CURRENT_USER');
        } catch (err) {
          if ((err as { status?: number })?.status !== 400) throw err;
          const me = await apiRequest<{ data?: { id?: string } }>('/api/users/me?fields=id');
          const id = me?.data?.id;
          if (!id) throw err;
          resp = await query(id);
        }
      }
      return resp.data[0] ? rowToDraft(resp.data[0]) : null;
    },
    [service],
  );

  const save = useCallback(
    async (draft: FormSubmissionDraft) => {
      const payload = {
        form_key: draft.form_key,
        form_version: draft.form_version ?? null,
        data: draft.data,
      };
      const row = draft.id
        ? await service.updateOne(draft.id, payload)
        : await service.createOne(payload);
      return rowToDraft(row);
    },
    [service],
  );

  const remove = useCallback(
    async (id: string) => {
      await service.deleteOne(id);
    },
    [service],
  );

  return { load, save, remove };
}

export default useFormSubmissionDrafts;
