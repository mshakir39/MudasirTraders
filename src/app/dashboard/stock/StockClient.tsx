// src/app/dashboard/stock/StockClient.tsx
// Client component that uses global state for stock management

'use client';

import StockLayout from '@/layouts/stockLayout';
import SectionErrorBoundary from '@/components/SectionErrorBoundary';
import { JotaiProvider } from '@/components/providers/InvoiceProvider';

export default function StockClient() {
  return (
    <JotaiProvider>
      <SectionErrorBoundary section='Stock'>
        <StockLayout categories={[]} />
      </SectionErrorBoundary>
    </JotaiProvider>
  );
}
