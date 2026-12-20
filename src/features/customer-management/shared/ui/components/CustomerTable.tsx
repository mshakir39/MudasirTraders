// src/features/customer-management/shared/ui/components/CustomerTable.tsx
// Customer table component - matches old design

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { FaEye, FaTrash, FaEdit } from 'react-icons/fa';
import { Customer } from '@/features/customer-management/entities/customer/model/types';
import Table from '@/components/table';
import { ColumnDef } from '@tanstack/react-table';

const CUSTOMERS_TABLE_SCROLL_HEIGHT = 'min(900px, calc(100dvh - 12rem))';

interface CustomerTableProps {
  customers: Customer[];
  onViewInvoices: (customer: Customer) => void;
  onEditCustomer: (customer: Customer) => void;
  onDeleteCustomer: (customer: Customer) => void;
  loading?: boolean;
  className?: string;
  onAddCustomer?: () => void;
  onNearBottom?: () => void;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  extraToolbarActions?: React.ReactNode;
}

export const CustomerTable: React.FC<CustomerTableProps> = ({
  customers,
  onViewInvoices,
  onEditCustomer,
  onDeleteCustomer,
  loading = false,
  className = '',
  onAddCustomer,
  onNearBottom,
  searchValue,
  onSearchChange,
  extraToolbarActions,
}) => {
  const [scrollRoot, setScrollRoot] = useState<HTMLDivElement | null>(null);
  const onNearBottomRef = React.useRef(onNearBottom);
  const hasNearBottom = Boolean(onNearBottom);

  useEffect(() => {
    onNearBottomRef.current = onNearBottom;
  }, [onNearBottom]);

  const handleScrollContainerRef = useCallback((el: HTMLDivElement | null) => {
    setScrollRoot(el);
  }, []);

  useEffect(() => {
    if (!scrollRoot || !hasNearBottom) return;

    const sentinel = scrollRoot.querySelector('[data-sales-load-sentinel]');
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          onNearBottomRef.current?.();
        }
      },
      { root: scrollRoot, rootMargin: '200px', threshold: 0 }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [scrollRoot, hasNearBottom]);

  const columns: ColumnDef<Customer>[] = React.useMemo(
    () => [
      {
        accessorKey: 'customerName',
        header: 'Customer Name',
        cell: ({ row }) => (
          <span className='font-medium text-secondary-900'>
            {row.original.customerName}
          </span>
        ),
      },
      {
        accessorKey: 'phoneNumber',
        header: 'Phone Number',
        cell: ({ row }) => (
          <span style={{ color: '#2563eb' }}>{row.original.phoneNumber}</span>
        ),
      },
      {
        accessorKey: 'email',
        header: 'Email',
        cell: ({ row }) => {
          const email = row.original.email;
          return email ? (
            <a
              href={`mailto:${email}`}
              className='text-blue-500 hover:underline'
              style={{ color: '#2563eb' }}
            >
              {email}
            </a>
          ) : (
            <span className='text-secondary-400'>No email</span>
          );
        },
      },
      {
        accessorKey: 'address',
        header: 'Address',
        cell: ({ row }) => (
          <span>
            {row.original.address || (
              <span className='text-secondary-400'>No address</span>
            )}
          </span>
        ),
      },
      {
        accessorKey: 'createdAt',
        header: 'Created Date',
        cell: ({ row }) => (
          <span className='text-secondary-600'>
            {row.original.createdAt
              ? new Date(row.original.createdAt).toLocaleDateString()
              : 'N/A'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => (
          <div className='flex gap-2'>
            <button
              onClick={() => onViewInvoices(row.original)}
              className='p-2'
              style={{ color: '#2563eb' }}
              title='View Customer Invoices'
            >
              <FaEye size={16} />
            </button>
            <button
              onClick={() => onEditCustomer(row.original)}
              className='p-2'
              style={{ color: '#0284c7' }}
              title='Edit Customer'
            >
              <FaEdit size={16} />
            </button>
            <button
              onClick={() => onDeleteCustomer(row.original)}
              className='p-2'
              style={{ color: '#dc2626' }}
              title='Delete Customer'
            >
              <FaTrash size={16} />
            </button>
          </div>
        ),
      },
    ],
    [onViewInvoices, onEditCustomer, onDeleteCustomer]
  );

  return (
    <div className={className}>
      <Table
        data={customers}
        columns={columns}
        enableSearch={true}
        searchPlaceholder='Search customers...'
        showButton={!!onAddCustomer}
        buttonTitle='Add Customer'
        buttonOnClick={onAddCustomer}
        extraToolbarActions={extraToolbarActions}
        emptyMessage='No customers found.'
        enableRowVirtualization={false}
        compactLayout
        stickyHeader
        bodyScrollHeight={CUSTOMERS_TABLE_SCROLL_HEIGHT}
        showLoadMoreSentinel={!!onNearBottom}
        onScrollContainerRef={handleScrollContainerRef}
        searchValue={searchValue}
        onSearchChange={onSearchChange}
      />
    </div>
  );
};
