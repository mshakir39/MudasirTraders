import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { InvoiceFilter } from '@/entities/invoice';
import { InvoiceFilters } from './InvoiceFilters';

describe('InvoiceFilters', () => {
  it('keeps all invoice filter choices connected to the change handler', () => {
    const onFilterChange = jest.fn();
    const filter: InvoiceFilter = {
      customer: 'Ayesha Traders',
      paymentStatus: 'pending',
      paymentMethod: 'Cash',
      warrantyStatus: 'active',
    };

    render(
      <InvoiceFilters
        filter={filter}
        onFilterChange={onFilterChange}
        customerOptions={['Ayesha Traders', 'Bilal Autos']}
        paymentMethodOptions={['Cash', 'Bank Transfer']}
      />
    );

    fireEvent.change(screen.getByRole('combobox', { name: 'Customer filter' }), {
      target: { value: 'Bilal Autos' },
    });
    expect(onFilterChange).toHaveBeenLastCalledWith({
      ...filter,
      customer: 'Bilal Autos',
    });

    fireEvent.change(
      screen.getByRole('combobox', { name: 'Payment status filter' }),
      { target: { value: 'paid' } }
    );
    expect(onFilterChange).toHaveBeenLastCalledWith({
      ...filter,
      paymentStatus: 'paid',
    });

    fireEvent.change(
      screen.getByRole('combobox', { name: 'Payment method filter' }),
      { target: { value: 'Bank Transfer' } }
    );
    expect(onFilterChange).toHaveBeenLastCalledWith({
      ...filter,
      paymentMethod: 'Bank Transfer',
    });

    fireEvent.change(
      screen.getByRole('combobox', { name: 'Warranty status filter' }),
      { target: { value: 'expired' } }
    );
    expect(onFilterChange).toHaveBeenLastCalledWith({
      ...filter,
      warrantyStatus: 'expired',
    });
  });
});
