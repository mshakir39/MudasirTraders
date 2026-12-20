// src/features/invoice-management/ui/components/InvoiceDataTable.tsx
// Invoice data table using the generic Table component with built-in virtualization

'use client';

import React, { useMemo } from 'react';
import { ColumnDef, SortingState } from '@tanstack/react-table';
import { Invoice } from '@/entities/invoice';
import { InvoiceGridActions } from './grid/InvoiceGridActions';
import InvoiceStatusBadge from './InvoiceStatusBadge';
import Table from '@/components/table';
import { formatCurrency } from '@/utils/formatters';
import {
  getInvoiceWarrantySummary,
  InvoiceWarrantySummary,
  WarrantyStatus,
} from '../../shared/warrantyRemainingUtils';

const WARRANTY_BADGE_CLASSES: Record<WarrantyStatus, string> = {
  active: 'bg-green-100 text-green-800',
  expiring_soon: 'bg-amber-100 text-amber-800',
  expired: 'bg-red-100 text-red-700',
  none: 'bg-gray-100 text-gray-500',
  voided: 'text-gray-400',
};

interface InvoiceDataTableProps {
  invoices: Invoice[];
  onPreview: (invoice: Invoice) => void;
  onEditInvoice: (invoice: Invoice) => void;
  onAddPayment: (invoice: Invoice) => void;
  onDeleteInvoice: (invoiceId: string) => void;
  onCreateInvoice?: () => void;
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

export const InvoiceDataTable: React.FC<InvoiceDataTableProps> = ({
  invoices,
  onPreview,
  onEditInvoice,
  onAddPayment,
  onDeleteInvoice,
  onCreateInvoice,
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
  // Memoize warranty summaries per invoice list so sorting, searching, and cell rendering stay fast
  const warrantySummaryMap = useMemo(() => {
    const now = new Date();
    const map = new WeakMap<Invoice, InvoiceWarrantySummary>();
    for (const invoice of invoices) {
      map.set(invoice, getInvoiceWarrantySummary(invoice, now));
    }
    return map;
  }, [invoices]);

  const getWarrantySummary = React.useCallback(
    (invoice: Invoice): InvoiceWarrantySummary =>
      warrantySummaryMap.get(invoice) ?? getInvoiceWarrantySummary(invoice),
    [warrantySummaryMap]
  );

  const columns = useMemo<ColumnDef<Invoice>[]>(
    () => [
      {
        accessorKey: 'invoiceNo',
        header: 'Invoice No',
        cell: ({ row }) => {
          const invoice = row.original;
          const date = invoice.createdDate;
          const dateStr = date ? new Date(date).toLocaleDateString() : '';
          return (
            <div>
              <div className='text-xs text-gray-500'>{dateStr}</div>
              <div className='font-medium'>{invoice.invoiceNo}</div>
            </div>
          );
        },
      },
      {
        accessorKey: 'customerName',
        header: 'Customer',
        cell: ({ row }) => {
          const invoice = row.original;
          return (
            <div>
              <div className='font-medium'>{invoice.customerName}</div>
              {invoice.customerContactNumber && (
                <div className='text-xs text-gray-500'>
                  {invoice.customerContactNumber}
                </div>
              )}
            </div>
          );
        },
      },
      // NEW: Status Column
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const invoice = row.original;
          return (
            <InvoiceStatusBadge
              invoice={invoice}
              showTransferLinks={true}
              onPreviewReplacement={onPreviewReplacement}
            />
          );
        },
      },
      {
        accessorKey: 'products',
        header: 'Products',
        cell: ({ row }) => {
          const invoice = row.original;
          const products = invoice.products || [];
          const productCount = products.length;

          if (productCount === 0) {
            return <span className='text-gray-400'>No products</span>;
          }

          if (productCount === 1) {
            const product = products[0];
            return (
              <div className='text-sm'>
                <div className='font-medium text-blue-600'>
                  {product.brandName || product.series || 'Unknown Product'} × {product.quantity}
                </div>
              </div>
            );
          }

          const firstProduct = products[0];
          const remainingCount = productCount - 1;

          return (
            <div className='text-sm'>
              <div className='font-medium text-blue-600'>
                {firstProduct.brandName || firstProduct.series} × {firstProduct.quantity}
              </div>
              {remainingCount > 0 && (
                <div className='mt-1 text-xs text-gray-500'>
                  +{remainingCount} more product{remainingCount > 1 ? 's' : ''}
                </div>
              )}
            </div>
          );
        },
      },
      {
        id: 'warrantyRemaining',
        header: 'Warranty',
        accessorFn: (invoice) => getWarrantySummary(invoice).sortDays,
        sortUndefined: 'last',
        cell: ({ row }) => {
          const summary = getWarrantySummary(row.original);

          if (summary.status === 'voided') {
            return (
              <span
                className={WARRANTY_BADGE_CLASSES.voided}
                title={summary.tooltip}
              >
                {summary.primaryLabel}
              </span>
            );
          }

          return (
            <div className='whitespace-nowrap' title={summary.tooltip}>
              <span
                className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${WARRANTY_BADGE_CLASSES[summary.status]}`}
              >
                {summary.primaryLabel}
              </span>
              {summary.secondaryLabel && (
                <div className='mt-0.5 text-xs text-gray-500'>
                  {summary.secondaryLabel}
                </div>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'totalAmount',
        header: 'Total Amount',
        cell: ({ row }) => formatCurrency(row.original.totalAmount),
      },
      {
        accessorKey: 'paymentDetails',
        header: 'Payment',
        cell: ({ row }) => {
          const invoice = row.original;
          const initialReceived = invoice.receivedAmount || 0;
          const additionalPayments = invoice.additionalPayment || [];
          const batteriesRate = invoice.batteriesRate || 0;

          // Calculate total amount correctly for consolidated invoices
          let totalAmount;
          if (invoice.consolidatedFrom && invoice.consolidatedFrom.length > 0) {
            // For consolidated invoices, total includes both consolidated amount and new items
            const consolidatedAmount =
              invoice.previousAmounts?.reduce(
                (sum: number, amount: number) => sum + amount,
                0
              ) || 0;
            const newItemsAmount =
              invoice.products?.reduce(
                (sum: number, product: any) => sum + (product.totalPrice || 0),
                0
              ) || 0;
            totalAmount = consolidatedAmount + newItemsAmount;
          } else {
            // For normal invoices, use the stored totalAmount
            totalAmount = invoice.totalAmount || 0;
          }

          // Calculate total received amount including additional payments
          const totalAdditionalReceived = additionalPayments.reduce(
            (sum: number, payment: any) => sum + Number(payment.amount),
            0
          );
          const totalReceived = initialReceived + totalAdditionalReceived;

          // Calculate actual remaining amount
          const actualRemaining = totalAmount - totalReceived - batteriesRate;

          const paymentLines = [];

          if (initialReceived > 0) {
            paymentLines.push(formatCurrency(initialReceived));
          }

          if (batteriesRate > 0) {
            paymentLines.push(`Old Battery: ${formatCurrency(batteriesRate)}`);
          }

          additionalPayments.forEach((payment: any) => {
            const paymentDate = payment.addedDate || payment.createdAt;
            const dateStr = paymentDate
              ? new Date(paymentDate).toLocaleString()
              : '';
            paymentLines.push(
              <div key={payment.id || Math.random()}>
                <span className='font-medium text-gray-900'>
                  {formatCurrency(payment.amount)}
                </span>
                {dateStr && (
                  <span className='ml-1 text-xs text-gray-500'>
                    ({dateStr})
                  </span>
                )}
              </div>
            );
          });

          return (
            <div className='text-sm'>
              {paymentLines.map((line, index) => (
                <div key={index}>{line}</div>
              ))}
              {actualRemaining > 0 && (
                <div className='text-xs text-red-600'>
                  Due: {formatCurrency(actualRemaining)}
                </div>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'paymentStatus',
        header: 'Status',
        cell: ({ row }) => {
          const invoice = row.original;
          const initialReceived = invoice.receivedAmount || 0;
          const additionalPayments = invoice.additionalPayment || [];
          const batteriesRate = invoice.batteriesRate || 0;

          // Calculate total amount correctly for consolidated invoices
          let totalAmount;
          if (invoice.consolidatedFrom && invoice.consolidatedFrom.length > 0) {
            // For consolidated invoices, total includes both consolidated amount and new items
            const consolidatedAmount =
              invoice.previousAmounts?.reduce(
                (sum: number, amount: number) => sum + amount,
                0
              ) || 0;
            const newItemsAmount =
              invoice.products?.reduce(
                (sum: number, product: any) => sum + (product.totalPrice || 0),
                0
              ) || 0;
            totalAmount = consolidatedAmount + newItemsAmount;
          } else {
            // For normal invoices, use the stored totalAmount
            totalAmount = invoice.totalAmount || 0;
          }

          // Calculate total received amount including additional payments
          const totalAdditionalReceived = additionalPayments.reduce(
            (sum: number, payment: any) => sum + Number(payment.amount),
            0
          );
          const totalReceived = initialReceived + totalAdditionalReceived;

          // Calculate actual remaining amount
          const actualRemaining = totalAmount - totalReceived - batteriesRate;

          // Show actual payment status based on actual received amount
          let actualStatus: 'pending' | 'partial' | 'paid';
          if (totalReceived === 0) {
            actualStatus = 'pending';
          } else if (actualRemaining > 0) {
            actualStatus = 'partial';
          } else {
            actualStatus = 'paid';
          }

          return (
            <span
              className={`rounded-full px-2 py-1 text-xs font-medium ${
                actualStatus === 'paid'
                  ? 'bg-green-100 text-green-800'
                  : actualStatus === 'partial'
                    ? 'bg-yellow-100 text-yellow-800'
                    : 'bg-red-100 text-red-800'
              }`}
            >
              {actualStatus}
            </span>
          );
        },
      },
      {
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => {
          const invoice = row.original;
          return (
            <InvoiceGridActions
              invoice={invoice}
              onPreview={onPreview}
              onEditInvoice={onEditInvoice}
              onAddPayment={onAddPayment}
              onDeleteInvoice={onDeleteInvoice}
            />
          );
        },
      },
    ],
    [
      onPreview,
      onEditInvoice,
      onAddPayment,
      onDeleteInvoice,
      onPreviewReplacement,
      getWarrantySummary,
    ]
  );

  // Enhanced search text for better filtering
  const extraGlobalSearchText = useMemo(
    () => (invoice: Invoice) => {
      const warrantySummary = getWarrantySummary(invoice);
      const parts = [
        invoice.invoiceNo,
        invoice.customerName,
        invoice.customerContactNumber,
        invoice.totalAmount?.toString(),
        invoice.paymentStatus,
        invoice.receivedAmount?.toString(),
        invoice.remainingAmount?.toString(),
        invoice.batteriesRate?.toString(),
        ...(invoice.paymentMethod || []),
        warrantySummary.primaryLabel,
        warrantySummary.secondaryLabel,
        ...(invoice.products || []).flatMap((p: any) => [
          p.brandName,
          p.series,
          p.warrentyCode,
        ]),
      ];

      // Add payment details to search
      if (invoice.additionalPayment) {
        invoice.additionalPayment.forEach((payment: any) => {
          parts.push(payment.amount?.toString());
          parts.push(payment.addedDate);
        });
      }

      return parts.filter(Boolean).join(' ');
    },
    [getWarrantySummary]
  );

  return (
    <div className={className}>
      <Table
        data={invoices}
        columns={columns}
        enableSearch={true}
        searchPlaceholder='Search invoice #, customer, phone, brand, warranty code...'
        searchValue={searchValue}
        onSearchChange={onSearchChange}
        enablePagination={true}
        pageSize={serverPagination?.pageSize ?? 10}
        serverPagination={serverPagination}
        serverSorting={serverSorting}
        extraGlobalSearchText={
          serverPagination ? undefined : extraGlobalSearchText
        }
        emptyMessage='No invoices found. Try adjusting your search or filters.'
        showButton={!!onCreateInvoice}
        buttonTitle='Create Invoice'
        buttonOnClick={onCreateInvoice}
        buttonExtraContent={
          pendingPartialTotal > 0
            ? `Total: Rs ${pendingPartialTotal.toLocaleString()}`
            : undefined
        }
        extraToolbarActions={extraToolbarActions}
        onRowClick={onRowClick}
      />
    </div>
  );
};
