/**
 * Builder settings for the review gaps:
 * - FB-02: email / phone elements — the phone's format pattern (default,
 *   E.164 or custom) and the error message;
 * - FB-04: a file field's limits (allowed types, max size, max files).
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { describe, expect, it, vi } from 'vitest';
import type { Field, FormFieldConfig } from '@buildpad/types';

vi.mock('@buildpad/services', async () => {
  const utils = await import('@buildpad/utils');
  return { useBuildpadTranslations: (pick: (d: unknown) => unknown) => pick(utils.defaultTranslations) };
});
vi.mock('../src/ConditionsEditor', () => ({ ConditionsEditor: () => null }));

import { E164_PHONE_PATTERN, EMAIL_PATTERN, createFormElement } from '@buildpad/utils';
import { FormElementSettings } from '../src/FormElementSettings';
import { FieldSettingsPanel, fieldRule, fieldRuleOf } from '../src/FieldSettingsPanel';

const wrap = (ui: React.ReactElement) => render(<MantineProvider>{ui}</MantineProvider>);

describe('FormElementSettings: email and phone', () => {
  it('sets a custom phone pattern, or the E.164 preset', () => {
    const onChange = vi.fn();
    wrap(<FormElementSettings config={createFormElement('phone', 'mobile')} onChange={onChange} />);
    fireEvent.change(screen.getByTestId('form-element-pattern'), { target: { value: '^[89][0-9]{7}$' } });
    expect(onChange).toHaveBeenLastCalledWith({ validation: { mobile: { _regex: '^[89][0-9]{7}$' } } });
    fireEvent.click(screen.getByTestId('form-element-pattern-e164'));
    expect(onChange).toHaveBeenLastCalledWith({ validation: { mobile: { _regex: E164_PHONE_PATTERN } } });
  });

  it('edits the error message of an email field (no pattern box)', () => {
    const onChange = vi.fn();
    const email = createFormElement('email', 'contact');
    expect(email.validation).toEqual({ contact: { _regex: EMAIL_PATTERN } });
    wrap(<FormElementSettings config={email} onChange={onChange} />);
    expect(screen.queryByTestId('form-element-pattern')).toBeNull();
    fireEvent.change(screen.getByTestId('form-element-validation-message'), { target: { value: 'Use your work email' } });
    expect(onChange).toHaveBeenLastCalledWith({ validation_message: 'Use your work email' });
  });
});

describe('FieldSettingsPanel: file limits', () => {
  const filesField = {
    collection: 'c',
    field: 'docs',
    type: 'alias',
    meta: { interface: 'files', note: 'Documents' },
  } as unknown as Field;

  it('edits allowed types, max size (MB) and max files of a files field', () => {
    const onChange = vi.fn();
    const config: FormFieldConfig = { field: 'docs', file_limits: { accept: '.pdf' } };
    wrap(<FieldSettingsPanel schemaField={filesField} config={config} fields={[]} onChange={onChange} />);
    fireEvent.change(screen.getByTestId('settings-file-max-size'), { target: { value: '2' } });
    expect(onChange).toHaveBeenLastCalledWith({ file_limits: { accept: '.pdf', max_size: 2 * 1024 * 1024 } });
    fireEvent.change(screen.getByTestId('settings-file-max-files'), { target: { value: '3' } });
    expect(onChange).toHaveBeenLastCalledWith({ file_limits: { accept: '.pdf', max_files: 3 } });
    fireEvent.change(screen.getByTestId('settings-file-accept'), { target: { value: '' } });
    expect(onChange).toHaveBeenLastCalledWith({ file_limits: undefined });
  });

  it('sets what Add Existing offers (FB-04)', () => {
    const onChange = vi.fn();
    wrap(<FieldSettingsPanel schemaField={filesField} config={{ field: 'docs' }} fields={[]} onChange={onChange} />);
    expect(screen.getByTestId('settings-file-library')).toBeTruthy();
  });

  it('shows no file limits for other fields', () => {
    const text = { collection: 'c', field: 't', type: 'string', meta: { interface: 'input' } } as unknown as Field;
    wrap(<FieldSettingsPanel schemaField={text} config={{ field: 't' }} fields={[]} onChange={vi.fn()} />);
    expect(screen.queryByTestId('settings-file-limits')).toBeNull();
  });
});

describe('FieldSettingsPanel: validation rule of a plain column field', () => {
  const nric = { field: 'nric', type: 'string', collection: 'c', meta: { interface: 'input' } } as unknown as Field;

  it('sets a regex rule with its message, versioned in the form config', async () => {
    const onChange = vi.fn();
    const { rerender } = wrap(
      <FieldSettingsPanel schemaField={nric} config={{ field: 'nric' }} fields={[]} onChange={onChange} />,
    );
    fireEvent.click(screen.getByTestId('settings-rule-kind'));
    fireEvent.click(await screen.findByText('Matches regex'));
    expect(onChange).toHaveBeenLastCalledWith({ validation: { nric: { _regex: '' } } });

    const config: FormFieldConfig = { field: 'nric', validation: { nric: { _regex: '' } } };
    rerender(
      <MantineProvider>
        <FieldSettingsPanel schemaField={nric} config={config} fields={[]} onChange={onChange} />
      </MantineProvider>,
    );
    fireEvent.change(screen.getByTestId('settings-rule-value'), { target: { value: '^[ST]\\d{7}[A-Z]$' } });
    expect(onChange).toHaveBeenLastCalledWith({ validation: { nric: { _regex: '^[ST]\\d{7}[A-Z]$' } } });
    fireEvent.change(screen.getByTestId('settings-rule-message'), { target: { value: 'Enter an NRIC' } });
    expect(onChange).toHaveBeenLastCalledWith({ validation_message: 'Enter an NRIC' });
  });

  it('stores numbers for at least / at most', () => {
    expect(fieldRule('age', '_gte', '18')).toEqual({ age: { _gte: 18 } });
    expect(fieldRuleOf('age', { age: { _lte: 99 } })).toEqual({ kind: '_lte', value: '99' });
    expect(fieldRuleOf('age', { _and: [] })).toBeNull();
  });
});
