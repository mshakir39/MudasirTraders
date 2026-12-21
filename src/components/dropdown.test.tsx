import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import Dropdown, { DropdownOption } from './dropdown';

describe('Dropdown', () => {
  it('renders a modern native select and reports selected options', () => {
    const onSelect = jest.fn();
    const options: DropdownOption[] = [
      { label: 'Cash', value: 'cash' },
      { label: 'Bank transfer', value: 'bank' },
    ];

    render(
      <Dropdown
        aria-label='Payment method'
        options={options}
        onSelect={onSelect}
        placeholder='Choose a method'
      />
    );

    const select = screen.getByRole('combobox', { name: 'Payment method' });
    expect((select as HTMLSelectElement).value).toBe('');
    expect(select.classList.contains('rounded-xl')).toBe(true);
    fireEvent.change(select, { target: { value: 'bank' } });
    expect(onSelect).toHaveBeenCalledWith(options[1]);
  });

  it('supports controlled values and native children', () => {
    const onChange = jest.fn();
    render(
      <Dropdown
        aria-label='Page size'
        value={20}
        variant='compact'
        onChange={onChange}
      >
        <option value='10'>10</option>
        <option value='20'>20</option>
      </Dropdown>
    );

    const select = screen.getByRole('combobox', { name: 'Page size' });
    expect((select as HTMLSelectElement).value).toBe('20');
    fireEvent.change(select, { target: { value: '10' } });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('preserves required and disabled form behavior', () => {
    render(
      <Dropdown
        aria-label='Dealer'
        name='dealer'
        required
        disabled
        placeholder='Choose a dealer'
        options={[]}
      />
    );

    const select = screen.getByRole('combobox', { name: 'Dealer' });
  expect((select as HTMLSelectElement).disabled).toBe(true);
  expect((select as HTMLSelectElement).required).toBe(true);
  expect((select as HTMLSelectElement).name).toBe('dealer');
  });

  it('resolves default values supplied as option labels', () => {
    render(
      <Dropdown
        aria-label='Customer'
        defaultValue='Regular Customer'
        options={[
          { label: 'Walk-in Customer', value: 'walk-in' },
          { label: 'Regular Customer', value: 'regular' },
        ]}
      />
    );

    expect(
      (screen.getByRole('combobox', { name: 'Customer' }) as HTMLSelectElement)
        .value
    ).toBe('regular');
  });
});