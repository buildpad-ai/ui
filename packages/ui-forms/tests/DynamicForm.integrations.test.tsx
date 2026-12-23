/**
 * DynamicForm — parent link (pre-fill, read-only parent field) and API
 * integration groups (button writes only the group's returned fields back
 * through `valuesPatch`; a failure changes nothing).
 */
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FormDefinition } from '@buildpad/types';

const h = vi.hoisted(() => ({
  formProps: { current: null as Record<string, unknown> | null },
  draft: null as unknown as FormDefinition,
  call: null as unknown as (service: string, body: unknown) => Promise<Record<string, unknown>>,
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
      throw new Error('no versions collection');
    },
    getVersion: async () => null,
  }),
  useFormSubmissionDrafts: () => ({ load: async () => null, save: async (d: unknown) => d, remove: async () => undefined }),
  useFormAction: () => ({ running: null, call: (s: string, b: unknown) => h.call(s, b) }),
}));

vi.mock('@buildpad/services', async () => {
  const utils = await import('@buildpad/utils');
  return {
    useBuildpadTranslations: (pick: (d: unknown) => unknown) => pick(utils.defaultTranslations),
    FieldsService: class {
      async readAll() {
        return [];
      }
    },
    ItemsService: class {
      async readOne() {
        return {};
      }
    },
  };
});

import { DynamicForm } from '../src/DynamicForm';

function renderForm(props: Partial<React.ComponentProps<typeof DynamicForm>> = {}) {
  return render(
    <MantineProvider>
      <DynamicForm definitionId="f1" injectActiveScope={false} {...props} />
    </MantineProvider>,
  );
}

beforeEach(() => {
  h.formProps.current = null;
  h.draft = {
    id: 'f1',
    name: 'Appeal',
    target_collection: 'appeals',
    sections: [{ id: 's', fields: [{ field: 'uen' }, { field: 'company_name' }] }],
  };
  h.call = async () => ({});
});

const rendered = () => h.formProps.current?.definition as FormDefinition;

describe('DynamicForm parent link', () => {
  it('pre-fills the parent and shows the parent field read-only', async () => {
    h.draft.parent_link = { collection: 'applications' };
    renderForm({ parentId: 'app-1' });
    await screen.findByTestId('collection-form');
    expect(h.formProps.current?.defaultValues).toEqual({ parent: 'app-1' });
    expect(rendered().sections[0].fields[0]).toEqual({ field: 'parent', readonly: true });
  });

  it('changes nothing for a form without a parent link', async () => {
    renderForm({ parentId: 'app-1' });
    await screen.findByTestId('collection-form');
    expect(h.formProps.current?.defaultValues).toBeUndefined();
    expect(rendered().sections[0].fields.map((f) => f.field)).toEqual(['uen', 'company_name']);
  });
});

describe('DynamicForm API integration groups', () => {
  beforeEach(() => {
    h.draft.api_groups = [{ id: 'g', label: 'Company', service: 'uen-lookup', fields: ['company_name'] }];
  });

  it('sends the current values and writes back only the group fields', async () => {
    const calls: unknown[] = [];
    h.call = async (service, body) => {
      calls.push({ service, body });
      return { company_name: 'Acme', uen: 'overwritten' };
    };
    renderForm();
    await screen.findByTestId('collection-form');
    act(() => (h.formProps.current?.onValuesChange as (v: Record<string, unknown>) => void)({ uen: '123' }));
    fireEvent.click(screen.getByTestId('api-integration-run-g'));
    await waitFor(() => expect(h.formProps.current?.valuesPatch).toBeTruthy());
    expect(calls).toEqual([
      { service: 'uen-lookup', body: { collection: 'appeals', values: { uen: '123' }, form: 'f1' } },
    ]);
    expect(h.formProps.current?.valuesPatch).toEqual({ seq: 1, values: { company_name: 'Acme' } });
  });

  it('shows the error and changes no field when the action fails', async () => {
    h.call = async () => {
      throw new Error('Lookup service unavailable');
    };
    renderForm();
    await screen.findByTestId('collection-form');
    fireEvent.click(screen.getByTestId('api-integration-run-g'));
    expect(await screen.findByTestId('api-integration-error-g')).toHaveTextContent('Lookup service unavailable');
    expect(h.formProps.current?.valuesPatch).toBeNull();
  });

  it('sends the form key', async () => {
    h.draft.key = 'grant-appeal';
    const bodies: unknown[] = [];
    h.call = async (_s, body) => {
      bodies.push(body);
      return {};
    };
    renderForm();
    await screen.findByTestId('collection-form');
    fireEvent.click(screen.getByTestId('api-integration-run-g'));
    await waitFor(() => expect(bodies).toHaveLength(1));
    expect(bodies[0]).toMatchObject({ form: 'grant-appeal' });
  });

  it("puts a $error.field refusal under that field, and drops it when the field changes", async () => {
    h.call = async () => {
      throw Object.assign(new Error('UEN not found'), { field: 'uen' });
    };
    renderForm();
    await screen.findByTestId('collection-form');
    fireEvent.click(screen.getByTestId('api-integration-run-g'));
    await waitFor(() => expect(h.formProps.current?.externalFieldErrors).toEqual({ uen: 'UEN not found' }));
    expect(screen.queryByTestId('api-integration-error-g')).toBeNull();
    act(() => (h.formProps.current?.onValuesChange as (v: Record<string, unknown>) => void)({ uen: '999' }));
    await waitFor(() => expect(h.formProps.current?.externalFieldErrors).toEqual({}));
  });

  it('has no button on a read-only view', async () => {
    renderForm({ itemId: 'i1', readOnly: true });
    await screen.findByTestId('collection-form');
    expect(screen.queryByTestId('api-integration-run-g')).toBeNull();
  });
});
