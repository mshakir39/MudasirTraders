// src/features/invoice-management/ui/components/InvoiceDataGrid.tsx
// Invoice data grid component using generic Table with built-in virtualization

'use client';

import React from 'react';
import { SortingState } from '@tanstack/react-table';
import { Invoice } from '@/entities/invoice';
import { InvoiceDataTable } from './InvoiceDataTable';

interface InvoiceDataGridProps {
  invoices: Invoice[];
  onCreateInvoice: () => void;
  onPreview: (invoice: Invoice) => void;
  onEditInvoice: (invoice: Invoice) => void;
  onAddPayment: (invoice: Invoice) => void;
  onDeleteInvoice: (invoiceId: string) => void;
  onPreviewReplacement?: (replacementInvoiceId: string) => void;
  onRowClick?: (invoice: Invoice) => void;
  className?: string;
  pendingPartialTotal?: number;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  serverPagination?: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    onPageSizeChange: (size: number) => void;
    isLoading?: boolean;
  };
  serverSorting?: {
    sorting: SortingState;
    onSortingChange: (sorting: SortingState) => void;
  };
  extraToolbarActions?: React.ReactNode;
}

export const InvoiceDataGrid: React.FC<InvoiceDataGridProps> = ({
  invoices,
  onCreateInvoice,
  onPreview,
  onEditInvoice,
  onAddPayment,
  onDeleteInvoice,
  onPreviewReplacement,
  onRowClick,
  className = '',
  pendingPartialTotal = 0,
  searchValue,
  onSearchChange,
  serverPagination,
  serverSorting,
  extraToolbarActions,
}) => {
  return (
    <div className={className}>
      {/* Invoice Data Table with server-side pagination & sorting */}
      <InvoiceDataTable
        invoices={invoices}
        onCreateInvoice={onCreateInvoice}
        onPreview={onPreview}
        onEditInvoice={onEditInvoice}
        onAddPayment={onAddPayment}
        onDeleteInvoice={onDeleteInvoice}
        onPreviewReplacement={onPreviewReplacement}
        onRowClick={onRowClick}
        pendingPartialTotal={pendingPartialTotal}
        searchValue={searchValue}
        onSearchChange={onSearchChange}
        serverPagination={serverPagination}
        serverSorting={serverSorting}
        extraToolbarActions={extraToolbarActions}
      />
    </div>
  );
};
