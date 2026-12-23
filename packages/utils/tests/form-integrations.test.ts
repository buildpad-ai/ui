/**
 * Form integrations helpers: searchable fields, structured search body,
 * parent link, API group write-back and config collection meta.
 */
import { describe, expect, it } from 'vitest';
import type { FormDefinition, SearchableField } from '@buildpad/types';
import {
  activeSearchableFields,
  buildSearchFilter,
  buildSearchRequest,
  checkApiGroup,
  checkSearchableField,
  configCollectionMeta,
  createSearchableFieldConfig,
  mergeFormActionResult,
  operatorsForType,
  parentDefaults,
  searchableFieldSpec,
  searchableTypeMatches,
  withParentField,
} from '../src/form-integrations';
import { fieldSpecToDaaSField } from '../src/field-spec-mapper';

const sf = (p: Partial<SearchableField>): SearchableField => ({
  key: 'k',
  label: 'K',
  type: 'string',
  collection: 'fb_submissions',
  status: 'active',
  ...p,
});

describe('searchable fields', () => {
  it('checks key, type, label, collection and uniqueness', () => {
    const ok = { key: 'nric', label: 'NRIC', type: 'string' as const, collection: 'fb_submissions' };
    expect(checkSearchableField(ok)).toBeNull();
    expect(checkSearchableField({ ...ok, key: 'Bad-Key' })).toBe('key_invalid');
    expect(checkSearchableField({ ...ok, key: '1abc' })).toBe('key_invalid');
    expect(checkSearchableField({ ...ok, key: 'a'.repeat(64) })).toBe('key_invalid');
    expect(checkSearchableField({ ...ok, type: 'json' as never })).toBe('type_invalid');
    expect(checkSearchableField({ ...ok, label: ' ' })).toBe('label_missing');
    expect(checkSearchableField({ ...ok, collection: '' })).toBe('collection_missing');
    expect(checkSearchableField(ok, [{ key: 'nric', collection: 'fb_submissions', status: 'active' }])).toBe('key_taken');
    expect(checkSearchableField(ok, [{ key: 'nric', collection: 'other', status: 'active' }])).toBeNull();
    expect(checkSearchableField(ok, [{ key: 'nric', collection: 'fb_submissions', status: 'retired' }])).toBeNull();
  });

  it('builds an indexed column of the right type', () => {
    const spec = searchableFieldSpec({ key: 'applied_on', label: 'Applied on', type: 'datetime' });
    expect(spec).toMatchObject({ field: 'applied_on', type: 'dateTime', addIndex: true });
    const payload = fieldSpecToDaaSField('fb_submissions', spec);
    expect(payload.add_index).toBe(true);
  });

  it('matches column types, datetime accepting timestamp', () => {
    expect(searchableTypeMatches('datetime', 'timestamp')).toBe(true);
    expect(searchableTypeMatches('datetime', 'dateTime')).toBe(true);
    expect(searchableTypeMatches('integer', 'string')).toBe(false);
  });

  it('lists active fields of a collection in order and binds a placed one to its column', () => {
    const list = activeSearchableFields(
      [
        sf({ key: 'b', label: 'B', sort: 2 }),
        sf({ key: 'a', label: 'A', sort: 1 }),
        sf({ key: 'r', status: 'retired' }),
        sf({ key: 'x', collection: 'other' }),
      ],
      'fb_submissions',
    );
    expect(list.map((f) => f.key)).toEqual(['a', 'b']);
    expect(createSearchableFieldConfig({ key: 'nric' })).toEqual({ field: 'nric', store: 'column', searchable: 'nric' });
  });
});

describe('structured search', () => {
  it('offers operators by type', () => {
    expect(operatorsForType('string')).toContain('_contains');
    expect(operatorsForType('integer')).toContain('_gte');
    expect(operatorsForType('boolean')).not.toContain('_gt');
  });

  it('builds a filter, skipping empty values', () => {
    expect(buildSearchFilter([])).toBeNull();
    expect(buildSearchFilter([{ field: 'nric', operator: '_eq', value: '' }])).toBeNull();
    expect(buildSearchFilter([{ field: 'nric', operator: '_contains', value: 'S12' }])).toEqual({
      nric: { _contains: 'S12' },
    });
    expect(
      buildSearchFilter([
        { field: 'amount', operator: '_gte', value: 10 },
        { field: 'email', operator: '_null' },
      ]),
    ).toEqual({ _and: [{ amount: { _gte: 10 } }, { email: { _null: true } }] });
  });

  it('builds the request body, de-duplicating sources and capping the limit', () => {
    const body = buildSearchRequest({
      sources: ['a', 'b', 'a'],
      conditions: [{ field: 'nric', operator: '_eq', value: 'S1' }],
      fields: ['nric', 'nric'],
      sort: ['-submitted_at'],
      limit: 1000,
      offset: 50,
    });
    expect(body).toEqual({
      sources: ['a', 'b'],
      filter: { nric: { _eq: 'S1' } },
      fields: ['nric'],
      sort: ['-submitted_at'],
      limit: 200,
      offset: 50,
    });
    expect(() => buildSearchRequest({ sources: [] })).toThrow();
    expect(() => buildSearchRequest({ sources: Array.from({ length: 17 }, (_, i) => `c${i}`) })).toThrow();
  });
});

describe('parent link', () => {
  const def: FormDefinition = {
    name: 'Appeal',
    target_collection: 'appeals',
    sections: [{ id: 's', fields: [{ field: 'reason' }] }],
  };

  it('leaves a form without a link unchanged', () => {
    expect(withParentField(def)).toBe(def);
    expect(parentDefaults(def, 'p1')).toEqual({});
  });

  it('places the parent field read-only and pre-fills it', () => {
    const linked = { ...def, parent_link: { collection: 'applications' } };
    const out = withParentField(linked);
    expect(out.sections[0].fields[0]).toEqual({ field: 'parent', readonly: true });
    expect(parentDefaults(linked, 'p1')).toEqual({ parent: 'p1' });
    expect(parentDefaults(linked, null)).toEqual({});

    const placed = {
      ...def,
      parent_link: { collection: 'applications', field: 'application' },
      sections: [{ id: 's', fields: [{ field: 'application' }, { field: 'reason' }] }],
    };
    expect(withParentField(placed).sections[0].fields).toEqual([
      { field: 'application', readonly: true },
      { field: 'reason' },
    ]);
  });
});

describe('API integration groups', () => {
  const group = { id: 'g', service: 'uen-lookup', fields: ['company_name', 'address'] };

  it('writes back only the group fields that were returned', () => {
    const { values, applied } = mergeFormActionResult(
      { uen: '123', company_name: '' },
      { company_name: 'Acme', uen: 'changed', secret: 'x' },
      group,
    );
    expect(values).toEqual({ uen: '123', company_name: 'Acme' });
    expect(applied).toEqual(['company_name']);
    expect(mergeFormActionResult({ a: 1 }, null, group)).toEqual({ values: { a: 1 }, applied: [] });
  });

  it('checks the group configuration', () => {
    expect(checkApiGroup(group, ['company_name', 'address'])).toBeNull();
    expect(checkApiGroup({ ...group, service: 'Bad Name' }, [])).toBe('service_invalid');
    expect(checkApiGroup({ ...group, fields: [] }, [])).toBe('no_fields');
    expect(checkApiGroup(group, ['company_name'])).toBe('field_missing');
  });
});

describe('config collections', () => {
  it('names the natural key of each form builder config collection', () => {
    expect(configCollectionMeta('fb_form_versions')).toEqual({
      config_collection: true,
      config_key: ['form_key', 'version'],
    });
    expect(configCollectionMeta('fb_searchable_fields')).toEqual({ config_collection: true, config_key: 'key' });
    expect(configCollectionMeta('applications')).toBeNull();
  });
});
