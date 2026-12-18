import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { Repeater } from '../repeater';

const fields = [
  { field: 'name', name: 'Name' },
  { field: 'age', name: 'Age', type: 'integer' as const },
  { field: 'carer', name: 'Carer', type: 'boolean' as const },
];

const renderWithProvider = (component: React.ReactElement) =>
  render(<MantineProvider>{component}</MantineProvider>);

describe('Repeater', () => {
  it('adds a row', () => {
    const onChange = jest.fn();
    renderWithProvider(<Repeater fields={fields} value={null} onChange={onChange} data-testid="rep" />);
    expect(screen.getByText('No rows yet.')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('rep-add'));
    expect(onChange).toHaveBeenCalledWith([{}]);
  });

  it('edits and removes rows', () => {
    const onChange = jest.fn();
    renderWithProvider(
      <Repeater fields={fields} value={[{ name: 'A' }, { name: 'B' }]} onChange={onChange} data-testid="rep" />,
    );
    fireEvent.change(screen.getAllByLabelText('Name')[1], { target: { value: 'Bea' } });
    expect(onChange).toHaveBeenLastCalledWith([{ name: 'A' }, { name: 'Bea' }]);
    fireEvent.click(screen.getByTestId('rep-remove-0'));
    expect(onChange).toHaveBeenLastCalledWith([{ name: 'B' }]);
  });

  it('empties to null when the last row is removed', () => {
    const onChange = jest.fn();
    renderWithProvider(<Repeater fields={fields} value={[{ name: 'A' }]} onChange={onChange} data-testid="rep" />);
    fireEvent.click(screen.getByTestId('rep-remove-0'));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('respects the row limit', () => {
    renderWithProvider(<Repeater fields={fields} value={[{}]} onChange={jest.fn()} limit={1} data-testid="rep" />);
    expect(screen.queryByTestId('rep-add')).toBeNull();
  });

  it('shows the rows as a table when read-only', () => {
    renderWithProvider(
      <Repeater fields={fields} value={[{ name: 'A', age: 4, carer: true }]} readOnly data-testid="rep" />,
    );
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('Yes')).toBeInTheDocument();
    expect(screen.queryByTestId('rep-add')).toBeNull();
  });
});
