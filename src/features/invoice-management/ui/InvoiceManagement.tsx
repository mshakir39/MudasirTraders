// src/features/invoice-management/ui/InvoiceManagement.tsx
// Main invoice management component with server-side pagination, search & warranty filter

'use client';

import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { SortingState } from '@tanstack/react-table';
import { toast } from 'react-toastify';
import {
  Invoice,
  InvoiceFilter,
  InvoiceModalState,
  InvoiceModalType,
} from '@/entities/invoice';
import { InvoiceApi } from '@/entities/invoice';
import { useAtom, useSetAtom } from 'jotai';

// Import accordion methods for EditInvoiceModal
import { useAccordionData } from '../lib/useAccordionData';
import { useCustomers } from '../lib/useCustomers';
import {
  InvoiceFilters,
  InvoiceDataGrid,
  InvoiceModals,
  InvoiceDeleteModal,
} from './components';
import { FloatingInvoiceButton } from '@/components/FloatingInvoiceButton';
import InvoiceCreateModal from './components/InvoiceCreateModal';
import {
  categoriesAtom,
  stockAtom,
  fetchStockAtom,
  setStockAtom,
  showCreateInvoiceModalAtom,
} from '@/store/sharedAtoms';
import { downloadCsv, formatCsvDate } from '@/utils/csvExport';
import { getInvoiceWarrantySummary } from '../shared/warrantyRemainingUtils';
import Button from '@/components/button';
import { FaDownload } from 'react-icons/fa';

interface InvoiceManagementProps {
  initialInvoices: Invoice[];
  onCreateInvoice?: () => void;
  className?: string;
}

function hydrateInvoiceDates(raw: any): Invoice {
  return {
    ...raw,
    id: raw.id || raw._id || '',
    products: Array.isArray(raw.products)
      ? raw.products
      : Array.isArray(raw.productDetail)
        ? raw.productDetail
        : [],
    paymentMethod: Array.isArray(raw.paymentMethod)
      ? raw.paymentMethod
      : raw.paymentMethod
        ? [raw.paymentMethod]
        : [],
    createdDate: new Date(raw.createdDate || raw.createdAt || Date.now()),
    dueDate: raw.dueDate ? new Date(raw.dueDate) : undefined,
    updatedAt: raw.updatedAt ? new Date(raw.updatedAt) : undefined,
    voidedAt: raw.voidedAt ? new Date(raw.voidedAt) : undefined,
    batteriesRate: raw.batteriesRate || 0,
    batteriesCountAndWeight: raw.batteriesCountAndWeight || '',
  };
}

export const InvoiceManagement: React.FC<InvoiceManagementProps> = ({
  initialInvoices,
  className = '',
}) => {
  const [categories] = useAtom(categoriesAtom);
  const [stock] = useAtom(stockAtom);
  const fetchStock = useSetAtom(fetchStockAtom);
  const updateGlobalStock = useSetAtom(setStockAtom);
  const [showCreateModal] = useAtom(showCreateInvoiceModalAtom);

  // Initialize accordion data and customers for EditInvoiceModal
  const { accordionData } = useAccordionData(categories || [], stock || []);
  const { customers } = useCustomers();

  const [invoices, setInvoices] = useState<Invoice[]>(() =>
    (initialInvoices || []).map(hydrateInvoiceDates)
  );
  const [isTableLoading, setIsTableLoading] = useState<boolean>(true);
  const [isMutating, setIsMutating] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Server pagination, search & sort state
  const [page, setPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [totalEntries, setTotalEntries] = useState<number>(
    initialInvoices?.length || 0
  );
  const [totalPages, setTotalPages] = useState<number>(1);
  const [pendingPartialTotal, setPendingPartialTotal] = useState<number>(0);

  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [sorting, setSorting] = useState<SortingState>([]);
  const [refreshTick, setRefreshTick] = useState<number>(0);

  // Filter state
  const [filter, setFilter] = useState<InvoiceFilter>({
    customer: '',
    status: 'all',
    paymentStatus: 'all',
    paymentMethod: '',
    warrantyStatus: 'all',
    dateRange: undefined,
  });

  // Dropdown options fetched once via lightweight distinct query
  const [customerOptions, setCustomerOptions] = useState<string[]>([]);
  const [paymentMethodOptions, setPaymentMethodOptions] = useState<string[]>(
    []
  );

  const [modalState, setModalState] = useState<InvoiceModalState>({
    isOpen: false,
    type: 'create',
  });
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    invoiceId: '',
    invoiceNo: '',
  });

  // Debounce search input by 300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Fetch filter dropdown metadata (distinct customers & payment methods)
  const fetchFilterMeta = useCallback(async () => {
    try {
      const response = await fetch('/api/invoices?meta=true');
      if (!response.ok) return;
      const result = await response.json();
      if (result.success) {
        if (Array.isArray(result.customers)) {
          setCustomerOptions(result.customers);
        }
        if (Array.isArray(result.paymentMethods)) {
          setPaymentMethodOptions(result.paymentMethods);
        }
      }
    } catch (error) {
      console.error('Failed to fetch invoice filter metadata:', error);
    }
  }, []);

  useEffect(() => {
    // The callback updates metadata only after its network response resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchFilterMeta();
  }, [fetchFilterMeta]);

  const buildFilterQueryParams = useCallback(
    (overrides?: { page?: number; limit?: number; export?: boolean }) => {
      const params = new URLSearchParams();
      if (overrides?.export) {
        params.set('export', 'true');
      } else {
        params.set('page', String(overrides?.page ?? page));
        params.set('limit', String(overrides?.limit ?? pageSize));
      }

      if (debouncedSearch) params.set('search', debouncedSearch);
      if (filter.customer) params.set('customer', filter.customer);
      if (filter.status && filter.status !== 'all') {
        params.set('status', filter.status);
      }
      if (filter.paymentStatus && filter.paymentStatus !== 'all') {
        params.set('paymentStatus', filter.paymentStatus);
      }
      if (filter.paymentMethod && filter.paymentMethod !== 'all') {
        params.set('paymentMethod', filter.paymentMethod);
      }
      if (filter.warrantyStatus && filter.warrantyStatus !== 'all') {
        params.set('warrantyStatus', filter.warrantyStatus);
      }

      if (sorting.length > 0) {
        params.set('sortBy', sorting[0].id);
        params.set('sortDir', sorting[0].desc ? 'desc' : 'asc');
      }

      return params;
    },
    [page, pageSize, debouncedSearch, filter, sorting]
  );

  // Fetch paginated invoices whenever query parameters change
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const loadPage = async () => {
      setIsTableLoading(true);
      try {
        const params = buildFilterQueryParams();
        const response = await fetch(`/api/invoices?${params.toString()}`, {
          signal: controller.signal,
        });
        if (response.status === 422) {
          toast.error('Too many invoices to process. Add filters and retry.');
          return;
        }
        if (!response.ok) {
          throw new Error('Failed to fetch invoices');
        }
        const result = await response.json();
        if (controller.signal.aborted) return;

        if (result.success && Array.isArray(result.data)) {
          setInvoices(result.data.map(hydrateInvoiceDates));
          if (result.pagination) {
            setTotalEntries(result.pagination.total ?? result.data.length);
            setTotalPages(result.pagination.totalPages ?? 1);
            if (result.pagination.page && result.pagination.page !== page) {
              setPage(result.pagination.page);
            }
          }
          setPendingPartialTotal(result.pendingPartialTotal ?? 0);
        }
      } catch (error: any) {
        if (error?.name === 'AbortError') return;
        console.error('Error fetching paginated invoices:', error);
        toast.error('Failed to load invoices');
      } finally {
        if (!controller.signal.aborted) {
          setIsTableLoading(false);
        }
      }
    };

    void loadPage();

    return () => {
      controller.abort();
    };
  }, [buildFilterQueryParams, page, refreshTick]);

  const triggerRefresh = useCallback(() => {
    setRefreshTick((prev) => prev + 1);
  }, []);

  // Reset to page 1 when filters, search, or sorting change
  const handleFilterChange = useCallback((nextFilter: InvoiceFilter) => {
    setFilter(nextFilter);
    setPage(1);
  }, []);

  const handleSearchChange = useCallback((value: string) => {
    setSearchInput(value);
    setPage(1);
  }, []);

  const handleSortingChange = useCallback((nextSorting: SortingState) => {
    setSorting(nextSorting);
    setPage(1);
  }, []);

  const handlePageSizeChange = useCallback((newSize: number) => {
    setPageSize(newSize);
    setPage(1);
  }, []);

  const handleOpenModal = useCallback(
    (type: InvoiceModalType, data?: Invoice) => {
      setModalState({
        isOpen: true,
        type,
        data,
      });
    },
    []
  );

  const handleCloseModal = useCallback(() => {
    setModalState({
      isOpen: false,
      type: 'create',
    });
  }, []);

  // Handle invoice creation
  const handleCreateInvoice = useCallback(
    async (invoiceData: Partial<Invoice>) => {
      try {
        setIsMutating(true);

        const validation = InvoiceApi.validateInvoice(invoiceData);
        if (!validation.isValid) {
          validation.errors.forEach((error) => toast.error(error));
          return;
        }

        if (validation.warnings && validation.warnings.length > 0) {
          validation.warnings.forEach((warning) => toast.warning(warning));
        }

        const lastInvoiceNo =
          invoices.length > 0 ? invoices[0].invoiceNo : undefined;
        const invoiceNo =
          invoiceData.invoiceNo ||
          InvoiceApi.generateInvoiceNumber(lastInvoiceNo);

        const dueDate =
          invoiceData.dueDate || InvoiceApi.calculateDueDate(new Date());

        const newInvoice: Invoice = {
          id: '',
          invoiceNo,
          customerName: invoiceData.customerName!,
          customerAddress: invoiceData.customerAddress,
          customerContactNumber: invoiceData.customerContactNumber!,
          customerType: invoiceData.customerType || 'WalkIn Customer',
          products: invoiceData.products!,
          subtotal: invoiceData.subtotal!,
          taxAmount: invoiceData.taxAmount!,
          totalAmount: invoiceData.totalAmount!,
          receivedAmount: invoiceData.receivedAmount || 0,
          remainingAmount: InvoiceApi.calculateRemainingAmount({
            ...invoiceData,
            totalAmount: invoiceData.totalAmount!,
            receivedAmount: invoiceData.receivedAmount || 0,
          } as Invoice),
          paymentMethod: invoiceData.paymentMethod!,
          paymentStatus: InvoiceApi.updatePaymentStatus({
            ...invoiceData,
            totalAmount: invoiceData.totalAmount!,
            receivedAmount: invoiceData.receivedAmount || 0,
          } as Invoice),
          status: 'active',
          useCustomDate: invoiceData.useCustomDate,
          customDate: invoiceData.customDate,
          batteriesRate: invoiceData.batteriesRate || 0,
          batteriesCountAndWeight: invoiceData.batteriesCountAndWeight || '',
          createdDate:
            invoiceData.useCustomDate && invoiceData.customDate
              ? new Date(invoiceData.customDate)
              : new Date(),
          dueDate,
          notes: invoiceData.notes,
        };

        await InvoiceApi.create(newInvoice);

        setPage(1);
        triggerRefresh();
        void fetchFilterMeta();
        await fetchStock();

        try {
          const stockResponse = await fetch('/api/stock');
          const stockResult = await stockResponse.json();
          if (stockResult.success && Array.isArray(stockResult.data)) {
            updateGlobalStock(stockResult.data);
          }
        } catch (error) {
          console.error('Stock refresh failed:', error);
        }

        toast.success('Invoice created successfully');
        handleCloseModal();
      } catch (error: any) {
        console.error('Error creating invoice:', error);
        toast.error(error?.message || 'Failed to create invoice');
      } finally {
        setIsMutating(false);
      }
    },
    [
      invoices,
      handleCloseModal,
      triggerRefresh,
      fetchFilterMeta,
      fetchStock,
      updateGlobalStock,
    ]
  );

  // Handle invoice update
  const handleUpdateInvoice = useCallback(
    async (invoiceData: Partial<Invoice>) => {
      try {
        setIsMutating(true);

        const validation = InvoiceApi.validateInvoice(invoiceData);
        if (!validation.isValid) {
          validation.errors.forEach((error) => toast.error(error));
          return;
        }

        triggerRefresh();
        void fetchFilterMeta();
        await fetchStock();

        toast.success('Invoice updated successfully');
        handleCloseModal();
      } catch (error: any) {
        console.error('Error updating invoice:', error);
        toast.error(error?.message || 'Failed to update invoice');
      } finally {
        setIsMutating(false);
      }
    },
    [handleCloseModal, triggerRefresh, fetchFilterMeta, fetchStock]
  );

  // Handle invoice deletion
  const handleDeleteInvoice = useCallback(
    async (invoiceId: string) => {
      const invoice = invoices.find((inv) => inv.id === invoiceId);
      if (!invoice) return;

      setDeleteModal({
        isOpen: true,
        invoiceId,
        invoiceNo: invoice.invoiceNo,
      });
    },
    [invoices]
  );

  const handleDeleteConfirm = useCallback(async () => {
    try {
      setIsMutating(true);

      const response = await fetch('/api/invoice', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id: deleteModal.invoiceId }),
      });

      const result = await response.json();

      if (response.ok) {
        triggerRefresh();
        await fetchStock();

        toast.success(`Invoice ${deleteModal.invoiceNo} deleted successfully`);
        setDeleteModal({ isOpen: false, invoiceId: '', invoiceNo: '' });
      } else {
        toast.error(result.error || 'Failed to delete invoice');
      }
    } catch (error: any) {
      console.error('Error deleting invoice:', error);
      toast.error(error?.message || 'Failed to delete invoice');
    } finally {
      setIsMutating(false);
    }
  }, [deleteModal.invoiceId, deleteModal.invoiceNo, triggerRefresh, fetchStock]);

  const handleDeleteCancel = useCallback(() => {
    setDeleteModal({ isOpen: false, invoiceId: '', invoiceNo: '' });
  }, []);

  // Handle adding payment
  const handleAddPayment = useCallback(
    async (invoiceId: string, paymentAmount: number, paymentMethod: string) => {
      try {
        setIsMutating(true);

        const response = await fetch('/api/invoice', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            id: invoiceId,
            additionalPayment: paymentAmount.toString(),
            paymentMethod: [paymentMethod],
          }),
        });

        const result = await response.json();

        if (!response.ok) {
          toast.error(result.error || 'Failed to add payment');
          return;
        }

        triggerRefresh();
        await fetchStock();

        toast.success('Payment added successfully');
        handleCloseModal();
      } catch (error: any) {
        console.error('Error adding payment:', error);
        toast.error(error?.message || 'Failed to add payment');
      } finally {
        setIsMutating(false);
      }
    },
    [handleCloseModal, triggerRefresh, fetchStock]
  );

  // Listen for consolidation refresh events
  useEffect(() => {
    const handleConsolidationRefresh = async () => {
      triggerRefresh();
      void fetchFilterMeta();
      try {
        await fetchStock();
      } catch (error) {
        console.warn('Failed to refresh stock after consolidation:', error);
      }
    };

    window.addEventListener(
      'consolidation-refresh',
      handleConsolidationRefresh
    );
    return () => {
      window.removeEventListener(
        'consolidation-refresh',
        handleConsolidationRefresh
      );
    };
  }, [triggerRefresh, fetchFilterMeta, fetchStock]);

  const handlePreviewReplacement = useCallback(
    async (replacementInvoiceId: string) => {
      const localMatch = invoices.find((inv) => inv.id === replacementInvoiceId);
      if (localMatch) {
        handleOpenModal('preview', localMatch);
        return;
      }

      try {
        const res = await fetch(
          `/api/invoices?id=${encodeURIComponent(replacementInvoiceId)}`
        );
        const result = await res.json();
        if (result.success && result.data) {
          handleOpenModal('preview', hydrateInvoiceDates(result.data));
        } else {
          toast.error('Replacement invoice not found');
        }
      } catch {
        toast.error('Failed to load replacement invoice');
      }
    },
    [invoices, handleOpenModal]
  );

  const serverPagination = useMemo(
    () => ({
      page,
      pageSize,
      total: totalEntries,
      totalPages,
      onPageChange: setPage,
      onPageSizeChange: handlePageSizeChange,
      isLoading: isTableLoading,
    }),
    [page, pageSize, totalEntries, totalPages, handlePageSizeChange, isTableLoading]
  );

  const serverSorting = useMemo(
    () => ({
      sorting,
      onSortingChange: handleSortingChange,
    }),
    [sorting, handleSortingChange]
  );

  const handleExportInvoices = useCallback(async () => {
    setIsExporting(true);
    try {
      const params = buildFilterQueryParams({ export: true });
      const response = await fetch(`/api/invoices?${params.toString()}`);
      if (response.status === 422) {
        toast.error('Too many invoices to export. Add filters and retry.');
        return;
      }
      if (!response.ok) {
        throw new Error('Failed to fetch invoices for export');
      }
      const result = await response.json();
      const rows: Invoice[] =
        result.success && Array.isArray(result.data)
          ? result.data.map(hydrateInvoiceDates)
          : [];

      if (rows.length === 0) {
        toast.info('No matching invoices to export');
        return;
      }

      const now = new Date();
      downloadCsv(`invoices-export-${formatCsvDate(now)}`, rows, [
        { header: 'Invoice No', accessor: (inv) => inv.invoiceNo },
        { header: 'Date', accessor: (inv) => formatCsvDate(inv.createdDate) },
        { header: 'Customer', accessor: (inv) => inv.customerName },
        { header: 'Phone', accessor: (inv) => inv.customerContactNumber },
        { header: 'Invoice Status', accessor: (inv) => inv.status },
        {
          header: 'Products',
          accessor: (inv) =>
            (inv.products || [])
              .map(
                (p) =>
                  `${p.brandName || ''} ${p.series || ''} x ${p.quantity}`.trim()
              )
              .join(' | '),
        },
        {
          header: 'Warranty Codes',
          accessor: (inv) =>
            (inv.products || [])
              .map((p) => p.warrentyCode)
              .filter(Boolean)
              .join(' | '),
        },
        {
          header: 'Warranty Remaining',
          accessor: (inv) => getInvoiceWarrantySummary(inv, now).primaryLabel,
        },
        {
          header: 'Warranty Details',
          accessor: (inv) =>
            getInvoiceWarrantySummary(inv, now).secondaryLabel || '',
        },
        { header: 'Total Amount', accessor: (inv) => inv.totalAmount || 0 },
        {
          header: 'Received Amount',
          accessor: (inv) => {
            const additional = (inv.additionalPayment || []).reduce(
              (sum, p) => sum + Number(p.amount || 0),
              0
            );
            return (inv.receivedAmount || 0) + additional;
          },
        },
        { header: 'Old Battery', accessor: (inv) => inv.batteriesRate || 0 },
        {
          header: 'Remaining Due',
          accessor: (inv) => {
            const additional = (inv.additionalPayment || []).reduce(
              (sum, p) => sum + Number(p.amount || 0),
              0
            );
            const covered =
              (inv.receivedAmount || 0) +
              additional +
              (inv.batteriesRate || 0);
            return Math.max(0, (inv.totalAmount || 0) - covered);
          },
        },
        { header: 'Payment Status', accessor: (inv) => inv.paymentStatus },
        {
          header: 'Payment Method',
          accessor: (inv) => (inv.paymentMethod || []).join(', '),
        },
        { header: 'Notes', accessor: (inv) => inv.notes || '' },
      ]);

      toast.success(`Exported ${rows.length} invoices to CSV`);
    } catch (error) {
      console.error('Error exporting invoices:', error);
      toast.error('Failed to export invoices');
    } finally {
      setIsExporting(false);
    }
  }, [buildFilterQueryParams]);

  return (
    <div className={`space-y-6 ${className}`}>
      <InvoiceFilters
        filter={filter}
        onFilterChange={handleFilterChange}
        customerOptions={customerOptions}
        paymentMethodOptions={paymentMethodOptions}
      />

      <InvoiceDataGrid
        invoices={invoices}
        onCreateInvoice={() => handleOpenModal('create')}
        onPreview={(invoice) => handleOpenModal('preview', invoice)}
        onEditInvoice={(invoice) => handleOpenModal('edit', invoice)}
        onAddPayment={(invoice) => handleOpenModal('payment', invoice)}
        onDeleteInvoice={handleDeleteInvoice}
        onRowClick={(invoice) => handleOpenModal('preview', invoice)}
        pendingPartialTotal={pendingPartialTotal}
        searchValue={searchInput}
        onSearchChange={handleSearchChange}
        serverPagination={serverPagination}
        serverSorting={serverSorting}
        onPreviewReplacement={handlePreviewReplacement}
        extraToolbarActions={
          <Button
            variant='outline'
            text={isExporting ? 'Exporting...' : 'Export CSV'}
            icon={<FaDownload className='h-3.5 w-3.5' />}
            onClick={handleExportInvoices}
            disabled={isExporting}
          />
        }
      />

      <InvoiceModals
        modalState={modalState}
        onClose={handleCloseModal}
        onCreateInvoice={handleCreateInvoice}
        onUpdateInvoice={handleUpdateInvoice}
        onAddPayment={handleAddPayment}
        categories={categories}
        customers={customers}
        stock={stock}
        isLoading={isMutating}
        accordionData={accordionData}
      />

      <InvoiceCreateModal
        isOpen={showCreateModal}
        onClose={() => {}}
        onSubmit={handleCreateInvoice}
        isLoading={isMutating}
        categories={categories}
        customers={customers}
        stock={stock}
      />

      <FloatingInvoiceButton />

      <InvoiceDeleteModal
        isOpen={deleteModal.isOpen}
        onClose={handleDeleteCancel}
        onConfirm={handleDeleteConfirm}
        invoiceNo={deleteModal.invoiceNo}
        isLoading={isMutating}
      />
    </div>
  );
};
