// src/app/dashboard/invoices/InvoicesClient.tsx
// Client component that uses global state for instant loading

'use client';

import SectionErrorBoundary from '@/components/SectionErrorBoundary';
import InvoiceManagementPage from '@/views/InvoiceManagementPage';

export default function InvoicesClient() {
  return (
    <SectionErrorBoundary section='Invoices'>
      <InvoiceManagementPage
        initialInvoices={[]} // Empty initial data - will use global state
      />
    </SectionErrorBoundary>
  );
}
