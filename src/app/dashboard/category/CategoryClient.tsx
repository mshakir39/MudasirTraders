// src/app/dashboard/category/CategoryClient.tsx
// Client component that uses FSD category management

'use client';

import { CategoryManagement } from '@/features/category-management';
import SectionErrorBoundary from '@/components/SectionErrorBoundary';
import { JotaiProvider } from '@/components/providers/InvoiceProvider';

export default function CategoryClient() {
  return (
    <JotaiProvider>
      <SectionErrorBoundary section='Categories'>
        <CategoryManagement />
      </SectionErrorBoundary>
    </JotaiProvider>
  );
}
