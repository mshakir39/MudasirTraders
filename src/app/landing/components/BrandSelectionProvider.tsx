'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import BrandsSection from './BrandsSection';
import Footer from './Footer';

interface BrandSelectionContextValue {
  selectedBrand: number;
  setSelectedBrand: (index: number) => void;
  selectBrandAndScroll: (index: number) => void;
}

const BrandSelectionContext = createContext<BrandSelectionContextValue | null>(
  null
);

export function BrandSelectionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [selectedBrand, setSelectedBrand] = useState(0);

  const selectBrandAndScroll = useCallback((index: number) => {
    setSelectedBrand(index);
    const element = document.getElementById('brands-section');
    if (element) {
      element.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'auto'
          : 'smooth',
      });
    }
  }, []);

  return (
    <BrandSelectionContext.Provider
      value={{ selectedBrand, setSelectedBrand, selectBrandAndScroll }}
    >
      {children}
    </BrandSelectionContext.Provider>
  );
}

function useBrandSelection() {
  const ctx = useContext(BrandSelectionContext);
  if (!ctx) {
    throw new Error(
      'useBrandSelection must be used within a BrandSelectionProvider'
    );
  }
  return ctx;
}

export function LandingBrandsSection() {
  const { selectedBrand, setSelectedBrand } = useBrandSelection();
  return (
    <BrandsSection
      selectedBrand={selectedBrand}
      setSelectedBrand={setSelectedBrand}
    />
  );
}

export function LandingFooter() {
  const { selectBrandAndScroll } = useBrandSelection();
  return <Footer onBrandClick={selectBrandAndScroll} />;
}
