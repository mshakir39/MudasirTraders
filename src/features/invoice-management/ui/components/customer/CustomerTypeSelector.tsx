// src/features/invoice-management/ui/components/customer/CustomerTypeSelector.tsx
// Customer type selector component - <40 lines

'use client';

import React from 'react';
import Dropdown from '@/components/dropdown';

interface CustomerTypeSelectorProps {
  customerType: string;
  onChange: (value: string) => void;
}

export const CustomerTypeSelector: React.FC<CustomerTypeSelectorProps> = ({
  customerType,
  onChange,
}) => {
  const customerTypes = [
    { label: 'Walk In Customer', value: 'WalkIn Customer' },
    { label: 'Regular Customer', value: 'Regular' },
  ];

  const selectedOption = customerTypes.find(
    (option) => option.value === customerType
  );

  return (
    <div>
      <label htmlFor='invoice-customer-type' className='mb-1 block text-sm font-medium text-gray-700'>
        Customer Type
      </label>
      <Dropdown
        id='invoice-customer-type'
        options={customerTypes}
        value={selectedOption || null}
        onSelect={(option) => onChange(String(option.value))}
        placeholder='Select Customer Type'
      />
    </div>
  );
};
