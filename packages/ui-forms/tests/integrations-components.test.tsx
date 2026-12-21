/**
 * Integrations components: the searchable-fields palette group, the
 * submission search (filter builder → request body, skipped sources, row
 * open) and the related-forms list.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SearchableField, SearchItemsRequest, SearchItemsResponse } from '@buildpad/types';

const h = vi.hoisted(() => ({
  searches: [] as SearchItemsRequest[],
  answer: null as unknown as SearchItemsResponse,
  services: null as string[] | null,
  listDefs: async () => [{ key: 'access', name: 'Access case form' }] as unknown[],
  related: { rows: [] as unknown[], skipped: [] as { source: string; reason: string }[], loading: false, error: null as string | null },
}));

vi.mock('@buildpad/hooks', async () => {
  const React = await import('react');
  return {
    useSearchableFields: () => ({ fields: [], active: [], loading: false, error: null }),
    useSubmissionSearch: () => {
      const [result, setResult] = React.useState<SearchItemsResponse | null>(null);
      return {
        result,
        loading: false,
        error: null,
        search: async (body: SearchItemsRequest) => {
          h.searches.push(body);
          setResult(h.answer);
          return h.answer;
        },
        reset: () => setResult(null),
      };
    },
    useFormDefinitions: () => ({ list: h.listDefs }),
    useRelatedForms: () => ({ ...h.related, reload: async () => undefined }),
    useFormActionServices: () => ({ services: h.services, error: null }),
  };
});

vi.mock('@buildpad/services', async () => {
  const utils = await import('@buildpad/utils');
  return { useBuildpadTranslations: (pick: (d: unknown) => unknown) => pick(utils.defaultTranslations) };
});

import { SearchableFieldsPaletteGroup } from '../src/SearchableFieldsPaletteGroup';
import { SubmissionSearch } from '../src/SubmissionSearch';
import { RelatedForms } from '../src/RelatedForms';
import { ApiGroupsEditor } from '../src/ApiGroupsEditor';

const FIELDS: SearchableField[] = [
  { key: 'nric', label: 'NRIC', type: 'string', collection: 'fb_submissions', status: 'active' },
  { key: 'amount', label: 'Amount', type: 'decimal', collection: 'fb_submissions', status: 'active' },
  { key: 'old', label: 'Old', type: 'string', collection: 'fb_submissions', status: 'retired' },
];

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>);

beforeEach(() => {
  h.searches = [];
  h.answer = {
    data: [{ source: 'grants', id: 5, nric: 'S1', amount: null }],
    meta: { total: 1, skipped: [{ source: 'secret_forms', reason: 'no_read_access' }] },
  };
  h.related = { rows: [], skipped: [], loading: false, error: null };
});

describe('SearchableFieldsPaletteGroup', () => {
  it('lists active, unplaced fields and places one on click', () => {
    const onAdd = vi.fn();
    wrap(<SearchableFieldsPaletteGroup fields={FIELDS} placed={['amount']} onAdd={onAdd} />);
    expect(screen.getByTestId('palette-searchable-nric')).toBeInTheDocument();
    expect(screen.queryByTestId('palette-searchable-amount')).toBeNull();
    expect(screen.queryByTestId('palette-searchable-old')).toBeNull();
    fireEvent.click(screen.getByTestId('palette-searchable-nric'));
    expect(onAdd).toHaveBeenCalledWith(FIELDS[0]);
  });

  it('says every field is placed when none is left', () => {
    wrap(<SearchableFieldsPaletteGroup fields={FIELDS} placed={['amount', 'nric']} onAdd={vi.fn()} />);
    expect(screen.getByTestId('palette-searchable')).toHaveTextContent('All searchable fields are already in this form');
  });

  it('says none is set up when there are no active fields', () => {
    wrap(<SearchableFieldsPaletteGroup fields={[FIELDS[2]]} onAdd={vi.fn()} />);
    expect(screen.getByTestId('palette-searchable')).toHaveTextContent('No searchable fields set up yet');
  });
});

describe('SubmissionSearch', () => {
  it('searches all sources on mount, names skipped sources and opens a row', async () => {
    const onOpen = vi.fn();
    wrap(<SubmissionSearch sources={['grants', 'secret_forms']} searchableFields={FIELDS} onOpen={onOpen} />);
    await screen.findByTestId('search-row-grants-5');
    expect(h.searches[0]).toEqual({
      sources: ['grants', 'secret_forms'],
      fields: ['id', 'fb_form_key', 'amount', 'nric'],
      sort: ['-id'],
      limit: 25,
    });
    expect(screen.getByTestId('search-skipped')).toHaveTextContent('secret_forms');
    expect(screen.getByTestId('search-skipped')).not.toHaveTextContent('[object Object]');
    fireEvent.click(screen.getByTestId('search-row-grants-5'));
    expect(onOpen).toHaveBeenCalledWith(h.answer.data[0]);
  });

  it('shows the form name once, the reference, local dates, and sorts by a hidden column', async () => {
    const at = '2026-12-21T03:35:54.186217+00:00';
    h.answer = {
      data: [{ source: 'grants', id: 'abcdef12-3456', fb_form_key: 'access', created_at: at }],
      meta: { total: 1, skipped: [] },
    };
    wrap(
      <SubmissionSearch
        sources={['grants']}
        searchableFields={FIELDS}
        columns={['fb_form_key', 'created_at']}
        sortField="updated_at"
        getRowHref={(row) => `/cases/${row.id}`}
      />,
    );
    const ref = await screen.findByTestId('search-ref-grants-abcdef12-3456');
    expect(ref).toHaveTextContent('abcdef12');
    expect(ref.querySelector('a')?.getAttribute('href')).toBe('/cases/abcdef12-3456');
    expect(await screen.findByText('Access case form')).toBeInTheDocument();
    expect(screen.getAllByRole('columnheader').map((c) => c.textContent)).toEqual(['Reference', 'Form', 'created_at']);
    expect(screen.queryByText(at)).toBeNull();
    expect(screen.getByText(new Date(at).toLocaleString())).toBeInTheDocument();
    expect(h.searches[0].fields).toEqual(['id', 'fb_form_key', 'updated_at', 'created_at']);
    expect(h.searches[0].sort).toEqual(['-updated_at']);
  });

  it('sends a condition built in the filter builder', async () => {
    wrap(<SubmissionSearch sources={['grants']} searchableFields={FIELDS} searchOnMount={false} />);
    fireEvent.click(screen.getByTestId('search-add-condition'));
    // First field in order is "Amount" (decimal, first operator _eq): value coerced to a number.
    fireEvent.change(screen.getByTestId('search-value-0'), { target: { value: '12.5' } });
    fireEvent.click(screen.getByTestId('search-run'));
    await waitFor(() => expect(h.searches).toHaveLength(1));
    expect(h.searches[0].filter).toEqual({ amount: { _eq: 12.5 } });
  });
});

describe('RelatedForms', () => {
  it('shows the empty state', () => {
    wrap(<RelatedForms parentId="p1" childCollections={['appeals']} />);
    expect(screen.getByTestId('related-empty')).toBeInTheDocument();
  });

  it('lists children and starts a new child', () => {
    h.related.rows = [{ source: 'appeals', id: 'c1' }];
    const onOpen = vi.fn();
    const onAddChild = vi.fn();
    wrap(<RelatedForms parentId="p1" childCollections={['appeals']} onOpen={onOpen} onAddChild={onAddChild} />);
    fireEvent.click(screen.getByTestId('related-row-appeals-c1'));
    expect(onOpen).toHaveBeenCalledWith({ source: 'appeals', id: 'c1' });
    fireEvent.click(screen.getByTestId('related-add-appeals'));
    expect(onAddChild).toHaveBeenCalledWith('appeals');
  });
});

describe('ApiGroupsEditor service name', () => {
  const group = { id: 'g', service: '', fields: [] };

  it('is a picker of the form-action services when they can be read', async () => {
    h.services = ['uen-lookup', 'postcode'];
    const onChange = vi.fn();
    wrap(<ApiGroupsEditor value={[group]} onChange={onChange} placedFields={['a']} />);
    fireEvent.click(screen.getByTestId('api-group-service-g'));
    fireEvent.click(await screen.findByText('uen-lookup'));
    expect(onChange).toHaveBeenCalledWith([{ ...group, service: 'uen-lookup' }]);
  });

  it('falls back to typed text when the list cannot be read', () => {
    h.services = null;
    const onChange = vi.fn();
    wrap(<ApiGroupsEditor value={[group]} onChange={onChange} placedFields={['a']} />);
    fireEvent.change(screen.getByTestId('api-group-service-g'), { target: { value: 'x ' } });
    expect(onChange).toHaveBeenCalledWith([{ ...group, service: 'x' }]);
  });
});
