// src/components/providers/GlobalDataProvider.tsx
// Route-aware lazy pre-loader for shared dashboard catalog data

'use client';

import React, { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useAtomValue, useSetAtom } from 'jotai';
import {
  categoriesAtom,
  stockAtom,
  brandsAtom,
  fetchCategoriesAtom,
  fetchStockAtom,
  fetchBrandsAtom,
} from '@/store/sharedAtoms';

interface GlobalDataProviderProps {
  children: React.ReactNode;
}

// Routes that need catalog data (categories, stock, brands)
const CATALOG_ROUTES = [
  '/dashboard/invoices',
  '/dashboard/stock',
  '/dashboard/category',
  '/dashboard/brands',
  '/dashboard/claims',
  '/dashboard/customers',
];

export const GlobalDataProvider: React.FC<GlobalDataProviderProps> = ({
  children,
}) => {
  const pathname = usePathname() || '';
  const categories = useAtomValue(categoriesAtom);
  const stock = useAtomValue(stockAtom);
  const brands = useAtomValue(brandsAtom);

  const fetchCategories = useSetAtom(fetchCategoriesAtom);
  const fetchStock = useSetAtom(fetchStockAtom);
  const fetchBrands = useSetAtom(fetchBrandsAtom);

  const fetchedCatalogRef = useRef(false);

  useEffect(() => {
    const needsCatalog = CATALOG_ROUTES.some((route) =>
      pathname.startsWith(route)
    );

    const tasks: Promise<void>[] = [];

    if (needsCatalog && !fetchedCatalogRef.current) {
      fetchedCatalogRef.current = true;
      if (categories.length === 0) tasks.push(fetchCategories());
      if (stock.length === 0) tasks.push(fetchStock());
      if (brands.length === 0) tasks.push(fetchBrands());
    }

    if (tasks.length > 0) {
      void Promise.allSettled(tasks);
    }
  }, [
    pathname,
    categories.length,
    stock.length,
    brands.length,
    fetchCategories,
    fetchStock,
    fetchBrands,
  ]);

  return <>{children}</>;
};
