/**
 * DynamicForm `access="auto"` (FB-07): an existing submission is shown from
 * the version it was filled on, editable or read-only according to the
 * user's rights on that record. The Engine's per-item rights endpoint
 * (FB-12) decides when the backend has it; `/permissions/me` worked out in
 * the browser only when the endpoint is absent (404/405).
 */
import React from 'react';
import { render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FormDefinition, FormVersion } from '@buildpad/types';

const h = vi.hoisted(() => ({
  formProps: { current: null as Record<string, unknown> | null },
  draft: null as unknown as FormDefinition,
  versions: [] as FormVersion[],
  item: {} as Record<string, unknown>,
  access: {} as Record<string, unknown>,
  isAdmin: false,
  accessFails: false,
  /** The Engine's per-item answer; null = the backend has no such endpoint. */
  engine: null as Record<string, unknown> | null,
  engineStatus: 0,
  rightsCalls: [] as string[],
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
    list: async () => h.versions,
    getVersion: async (_k: string, n: number) => h.versions.find((v) => v.version === n) ?? null,
  }),
  useFormSubmissionDrafts: () => ({ load: async () => null, save: async (d: unknown) => d, remove: async () => undefined }),
}));

vi.mock('@buildpad/services', async () => {
  const utils = await import('@buildpad/utils');
  class ApiRequestError extends Error {
    status: number;
    errors?: unknown[];
    constructor(status: number, body: string) {
      super(`API error: ${status} - ${body}`);
      this.status = status;
      try {
        this.errors = JSON.parse(body).errors;
      } catch {
        this.errors = undefined;
      }
    }
  }
  return {
    ApiRequestError,
    apiRequest: async (path: string) => {
      h.rightsCalls.push(path);
      if (h.engineStatus) {
        throw new ApiRequestError(h.engineStatus, JSON.stringify({ errors: [{ message: 'x', extensions: { code: 'FORBIDDEN' } }] }));
      }
      if (!h.engine) throw new ApiRequestError(404, '<html>Not Found</html>');
      return { data: h.engine };
    },
    useBuildpadTranslations: (pick: (d: unknown) => unknown) => pick(utils.defaultTranslations),
    FieldsService: class {
      async readAll() {
        return [];
      }
    },
    ItemsService: class {
      async readOne() {
        return h.item;
      }
    },
    PermissionsService: {
      async getMyCollectionAccess() {
        if (h.accessFails) throw new Error('down');
        return { applications: h.access };
      },
      get isAdmin() {
        return h.isAdmin;
      },
    },
  };
});

import { DynamicForm } from '../src/DynamicForm';

const v1: FormVersion = {
  id: 'v1',
  form: 'f1',
  form_key: 'app',
  version: 1,
  effective_date: '2020-01-01T00:00:00Z',
  definition: { name: 'v1', target_collection: 'applications', sections: [{ id: 's', fields: [{ field: 'v1_field' }] }] },
};
const v2: FormVersion = { ...v1, id: 'v2', version: 2, definition: { ...v1.definition, sections: [{ id: 's', fields: [{ field: 'v2_field' }] }] } };

function renderForm(props: Partial<React.ComponentProps<typeof DynamicForm>> = {}) {
  return render(
    <MantineProvider>
      <DynamicForm definitionId="f1" itemId={7} access="auto" {...props} />
    </MantineProvider>,
  );
}

const rendered = () => h.formProps.current?.definition as FormDefinition;

beforeEach(() => {
  h.formProps.current = null;
  h.draft = { id: 'f1', name: 'Draft', target_collection: 'applications', key: 'app', sections: [{ id: 's', fields: [{ field: 'draft_field' }] }] };
  h.versions = [v2, v1];
  h.item = { id: 7, status: 'Draft', fb_form_key: 'app', fb_form_version: 1 };
  h.access = {
    read: { permissions: { status: { _in: ['Draft', 'Screening'] } } },
    update: { permissions: { status: { _in: ['Draft'] } } },
  };
  h.isAdmin = false;
  h.accessFails = false;
  h.engine = null;
  h.engineStatus = 0;
  h.rightsCalls = [];
});

describe('DynamicForm access="auto"', () => {
  it('is editable, on the stamped version, in a state the user may edit', async () => {
    renderForm();
    await screen.findByTestId('collection-form');
    expect(rendered().sections[0].fields[0]).toEqual({ field: 'v1_field' });
    expect(h.formProps.current?.readOnly).toBe(false);
    expect(h.formProps.current?.showDelete).toBe(false);
    expect(screen.queryByTestId('dynamic-form-access-note')).toBeNull();
  });

  it('is read-only in a state the user may only view', async () => {
    h.item = { ...h.item, status: 'Screening' };
    renderForm();
    await screen.findByTestId('collection-form');
    expect(rendered().sections[0].fields[0]).toMatchObject({ field: 'v1_field', readonly: true });
    expect(h.formProps.current?.readOnly).toBe(true);
    expect(screen.getByTestId('dynamic-form-access-note').textContent).toMatch(/view this record but not edit/);
  });

  it('refuses a record the user may not view', async () => {
    h.item = { ...h.item, status: 'Closed' };
    renderForm();
    await screen.findByTestId('dynamic-form-no-access');
    expect(h.formProps.current).toBeNull();
  });

  it('falls back to read-only when the rights check fails', async () => {
    h.accessFails = true;
    renderForm();
    await screen.findByTestId('collection-form');
    expect(h.formProps.current?.readOnly).toBe(true);
    expect(screen.getByTestId('dynamic-form-access-note').textContent).toMatch(/Could not check/);
  });

  it('uses resolveItemRights when given', async () => {
    const resolveItemRights = vi.fn(async () => ({ view: true, edit: true }));
    h.item = { ...h.item, status: 'Closed' };
    renderForm({ resolveItemRights });
    await screen.findByTestId('collection-form');
    expect(resolveItemRights).toHaveBeenCalledWith(expect.objectContaining({ collection: 'applications', itemId: 7 }));
    expect(h.formProps.current?.readOnly).toBe(false);
  });

  it('asks the Engine per item and per field when it has the endpoint', async () => {
    // The browser rules would refuse a Closed record; the Engine's answer wins.
    h.item = { ...h.item, status: 'Closed' };
    h.draft = { ...h.draft };
    h.versions = [
      { ...v1, definition: { ...v1.definition, sections: [{ id: 's', fields: [{ field: 'title' }, { field: 'notes' }] }] } },
    ];
    h.engine = {
      collection: 'applications',
      item: '7',
      read: { access: true, fields: ['id', 'title', 'notes'] },
      update: { access: true, fields: ['title'] },
      delete: { access: false },
      fields: { title: { readable: true, writable: true }, notes: { readable: true, writable: false } },
      version: '1',
    };
    renderForm();
    await screen.findByTestId('collection-form');
    expect(h.rightsCalls).toEqual(['/api/permissions/me/applications/7']);
    expect(h.formProps.current?.readOnly).toBe(false);
    const [title, notes] = rendered().sections[0].fields;
    expect(title).toEqual({ field: 'title' });
    expect(notes).toMatchObject({ field: 'notes', readonly: true });
  });

  it('refuses the record when the Engine hides the row (404 with an error code)', async () => {
    h.engineStatus = 404;
    renderForm();
    await screen.findByTestId('dynamic-form-no-access');
  });

  it('falls back to /permissions/me only when the endpoint is absent', async () => {
    h.engine = null; // 404 page, no error code
    renderForm();
    await screen.findByTestId('collection-form');
    expect(h.rightsCalls).toHaveLength(1);
    expect(h.formProps.current?.readOnly).toBe(false);
  });

  it("leaves the default edit view unchanged (current version, editable)", async () => {
    renderForm({ access: undefined });
    await screen.findByTestId('collection-form');
    expect(rendered().sections[0].fields[0]).toEqual({ field: 'v2_field' });
    expect(h.formProps.current?.readOnly).toBe(false);
  });
});
