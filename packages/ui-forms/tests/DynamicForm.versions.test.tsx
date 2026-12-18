/**
 * DynamicForm — published versions, stamps, read-only view, drafts.
 *
 * CollectionForm and the data hooks are doubles: the tests check which
 * definition DynamicForm hands to the renderer, the create-time defaults
 * (stamp + saved draft) and the read-only switch.
 */
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FormDefinition, FormVersion } from '@buildpad/types';

const h = vi.hoisted(() => ({
  formProps: { current: null as Record<string, unknown> | null },
  draft: null as unknown as FormDefinition,
  versions: [] as FormVersion[],
  versionsFail: false,
  item: {} as Record<string, unknown>,
  schema: [] as Array<{ field: string; type: string }>,
  savedDraft: null as null | { id: string; form_key: string; data: Record<string, unknown>; date_updated?: string },
  draftLoadError: null as Error | null,
  loadCalls: [] as unknown[][],
  removed: [] as string[],
}));

vi.mock('@buildpad/ui-collections', () => ({
  CollectionForm: (props: Record<string, unknown>) => {
    h.formProps.current = props;
    return <div data-testid="collection-form" />;
  },
}));

vi.mock('@buildpad/hooks', () => ({
  useFormDefinitions: () => ({ get: async () => h.draft }),
  useFormVersions: () => ({
    list: async () => {
      if (h.versionsFail) throw new Error('no collection');
      return h.versions;
    },
    getVersion: async (_k: string, n: number) => h.versions.find((v) => v.version === n) ?? null,
  }),
  useFormSubmissionDrafts: () => ({
    load: async (...args: unknown[]) => {
      h.loadCalls.push(args);
      if (h.draftLoadError) throw h.draftLoadError;
      return h.savedDraft;
    },
    save: async (d: unknown) => d,
    remove: async (id: string) => {
      h.removed.push(id);
    },
  }),
}));

vi.mock('@buildpad/services', async () => {
  const utils = await import('@buildpad/utils');
  return {
    useBuildpadTranslations: (pick: (d: unknown) => unknown) => pick(utils.defaultTranslations),
    FieldsService: class {
      async readAll() {
        return h.schema;
      }
    },
    ItemsService: class {
      async readOne() {
        return h.item;
      }
    },
  };
});

import { DynamicForm } from '../src/DynamicForm';

const section = (field: string) => [{ id: 's', fields: [{ field }] }];
const version = (n: number, field: string, effective = '2020-01-01T00:00:00Z'): FormVersion => ({
  id: `v${n}`,
  form: 'f1',
  form_key: 'app',
  version: n,
  effective_date: effective,
  definition: { name: `v${n}`, target_collection: 'applications', sections: section(field) },
});

function renderForm(props: Partial<React.ComponentProps<typeof DynamicForm>> = {}) {
  return render(
    <MantineProvider>
      <DynamicForm definitionId="f1" {...props} />
    </MantineProvider>,
  );
}

beforeEach(() => {
  h.formProps.current = null;
  h.draft = { id: 'f1', name: 'Draft', target_collection: 'applications', key: 'app', sections: section('draft_field') };
  h.versions = [];
  h.versionsFail = false;
  h.item = {};
  h.schema = [{ field: 'fb_form_key', type: 'string' }, { field: 'fb_form_version', type: 'integer' }];
  h.savedDraft = null;
  h.draftLoadError = null;
  h.loadCalls = [];
  h.removed = [];
});

const rendered = () => h.formProps.current?.definition as FormDefinition;

describe('DynamicForm versions', () => {
  it('renders the draft when nothing is published (as before)', async () => {
    h.versionsFail = true;
    renderForm();
    await screen.findByTestId('collection-form');
    expect(rendered().sections[0].fields[0].field).toBe('draft_field');
    // Stamp: key only (no version for the draft).
    expect(h.formProps.current?.defaultValues).toEqual({ fb_form_key: 'app' });
  });

  it('renders the current published version and stamps it', async () => {
    h.versions = [version(2, 'v2_field', '2999-01-01T00:00:00Z'), version(1, 'v1_field')];
    renderForm();
    await screen.findByTestId('collection-form');
    expect(rendered().sections[0].fields[0].field).toBe('v1_field');
    expect(h.formProps.current?.defaultValues).toEqual({ fb_form_key: 'app', fb_form_version: 1 });
  });

  it("does not stamp a collection without stamp columns", async () => {
    h.schema = [{ field: 'title', type: 'string' }];
    h.versions = [version(1, 'v1_field')];
    renderForm();
    await screen.findByTestId('collection-form');
    expect(h.formProps.current?.defaultValues).toBeUndefined();
  });

  it('shows a submission read-only from the version it was stamped with', async () => {
    h.versions = [version(2, 'v2_field'), version(1, 'v1_field')];
    h.item = { fb_form_key: 'app', fb_form_version: 1 };
    renderForm({ itemId: 7, readOnly: true });
    await screen.findByTestId('collection-form');
    expect(rendered().sections[0].fields[0]).toMatchObject({ field: 'v1_field', readonly: true });
    expect(h.formProps.current?.readOnly).toBe(true);
    expect(h.formProps.current?.mode).toBe('edit');
    expect(screen.getByTestId('dynamic-form-readonly-note').textContent).toMatch(/v1.*current is v2/);
  });

  it('restores a saved draft under the stamp', async () => {
    h.versions = [version(1, 'v1_field')];
    h.savedDraft = { id: 'd1', form_key: 'app', data: { v1_field: 'half done', fb_form_version: 0 } };
    renderForm({ enableDrafts: true });
    await screen.findByTestId('collection-form');
    expect(h.formProps.current?.defaultValues).toEqual({
      v1_field: 'half done',
      fb_form_key: 'app',
      fb_form_version: 1,
    });
    await waitFor(() => expect(screen.getByTestId('dynamic-form-save-draft')).toBeTruthy());
    // Said at the top, so the user of a long form knows it is their draft.
    const notice = screen.getByTestId('dynamic-form-draft-restored');
    expect(notice.textContent).toMatch(/draft .* restored/i);
    expect(screen.getByTestId('dynamic-form').firstElementChild).toBe(notice);
  });

  it('has no restored notice without a saved draft', async () => {
    renderForm({ enableDrafts: true });
    await screen.findByTestId('collection-form');
    expect(screen.queryByTestId('dynamic-form-draft-restored')).toBeNull();
  });

  it('shows a draft load error instead of swallowing it, and still renders the form (FB-06)', async () => {
    h.draftLoadError = new Error('API error: 403 - Forbidden');
    renderForm({ enableDrafts: true });
    await screen.findByTestId('collection-form');
    expect(screen.getByTestId('dynamic-form-draft-error').textContent).toMatch(/403/);
  });

  it('reads the draft for the given user, shows when it was saved, and deletes it after submit (FB-06)', async () => {
    h.savedDraft = { id: 'd1', form_key: 'app', data: {}, date_updated: '2026-12-16T10:00:00Z' };
    renderForm({ enableDrafts: true, currentUserId: 'u1' });
    await screen.findByTestId('collection-form');
    expect(h.loadCalls[0]).toEqual(['app', { userId: 'u1' }]);
    expect(screen.getByTestId('dynamic-form-draft-saved').textContent).toMatch(/Draft saved/);
    (h.formProps.current?.onSuccess as (d?: unknown) => void)({ id: 1 });
    await waitFor(() => expect(h.removed).toEqual(['d1']));
    await waitFor(() => expect(screen.queryByTestId('dynamic-form-draft-saved')).toBeNull());
  });
});
