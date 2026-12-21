// src/features/invoice-management/ui/components/InvoiceFilters.tsx
// Invoice filters component - <50 lines

'use client';

import React from 'react';
import { InvoiceFilter } from '@/entities/invoice';
import Dropdown from '@/components/dropdown';

interface InvoiceFiltersProps {
  filter: InvoiceFilter;
  onFilterChange: (filter: InvoiceFilter) => void;
  customerOptions: string[];
  paymentMethodOptions: string[];
  className?: string;
}

export const InvoiceFilters: React.FC<InvoiceFiltersProps> = ({
  filter,
  onFilterChange,
  customerOptions,
  paymentMethodOptions,
  className = '',
}) => {
  const handleFilterChange = (key: keyof InvoiceFilter, value: any) => {
    onFilterChange({
      ...filter,
      [key]: value,
    });
  };

  return (
    <div className={`${className}`}>
      <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4'>
        {/* Customer Filter */}
        <div>
          <label htmlFor='invoice-customer-filter' className='mb-1 block text-xs font-medium text-gray-700 sm:text-sm'>
            Customer
          </label>
          <Dropdown
            id='invoice-customer-filter'
            aria-label='Customer filter'
            value={filter.customer || ''}
            onChange={(e) => handleFilterChange('customer', e.target.value)}
          >
            <option value=''>All Customers</option>
            {customerOptions.map((customer) => (
              <option key={customer} value={customer}>
                {customer}
              </option>
            ))}
          </Dropdown>
        </div>

        {/* Payment Status Filter */}
        <div>
          <label htmlFor='invoice-payment-status-filter' className='mb-1 block text-xs font-medium text-gray-700 sm:text-sm'>
            Payment Status
          </label>
          <Dropdown
            id='invoice-payment-status-filter'
            aria-label='Payment status filter'
            value={filter.paymentStatus || 'all'}
            onChange={(e) =>
              handleFilterChange('paymentStatus', e.target.value)
            }
          >
            <option value='all'>All Status</option>
            <option value='pending'>Pending</option>
            <option value='partial'>Partial</option>
            <option value='paid'>Paid</option>
          </Dropdown>
        </div>

        {/* Payment Method Filter */}
        <div>
          <label htmlFor='invoice-payment-method-filter' className='mb-1 block text-xs font-medium text-gray-700 sm:text-sm'>
            Payment Method
          </label>
          <Dropdown
            id='invoice-payment-method-filter'
            aria-label='Payment method filter'
            value={filter.paymentMethod || ''}
            onChange={(e) =>
              handleFilterChange('paymentMethod', e.target.value)
            }
          >
            <option value=''>All Methods</option>
            {paymentMethodOptions.map((method) => (
              <option key={method} value={method}>
                {method}
              </option>
            ))}
          </Dropdown>
        </div>

        {/* Warranty Status Filter */}
        <div>
          <label htmlFor='invoice-warranty-status-filter' className='mb-1 block text-xs font-medium text-gray-700 sm:text-sm'>
            Warranty Status
          </label>
          <Dropdown
            id='invoice-warranty-status-filter'
            aria-label='Warranty status filter'
            value={filter.warrantyStatus || 'all'}
            onChange={(e) =>
              handleFilterChange('warrantyStatus', e.target.value)
            }
          >
            <option value='all'>All Warranties</option>
            <option value='active'>Active</option>
            <option value='expiring_soon'>Expiring Soon (≤ 30d)</option>
            <option value='expired'>Expired</option>
            <option value='none'>No Warranty</option>
          </Dropdown>
        </div>
      </div>
    </div>
  );
};
