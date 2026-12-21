'use client';

import React, { useState } from 'react';
import { FaBolt, FaLock, FaShieldAlt } from 'react-icons/fa';
import { WarrantySearch, WarrantyInfo } from '@/features/warranty-management';
import WarrantyDetailsWrapper from '@/components/warranty/WarrantyDetailsWrapper';
// import WarrantyErrorBoundary from '@/components/warranty/WarrantyErrorBoundary'; // Temporarily disabled due to SWC error

export default function WarrantyCheckPage() {
  const [warrantyData, setWarrantyData] = useState<any>(null);
  const [isPending, setIsPending] = useState(false);

  const handleSearchResult = (result: any) => {
    if (result && (result.success || result.warranty)) {
      setWarrantyData(result);
    } else {
      setWarrantyData(null);
    }
    setIsPending(false);
  };

  return (
    <div className='mx-auto w-full max-w-6xl pb-8'>
      <section className='relative isolate mb-6 overflow-hidden rounded-[1.75rem] bg-gradient-to-br from-slate-950 via-blue-950 to-blue-700 px-5 py-7 text-white shadow-xl shadow-blue-950/15 sm:mb-8 sm:rounded-[2rem] sm:px-8 sm:py-9 lg:px-10'>
        <div
          aria-hidden='true'
          className='absolute -right-16 -top-24 h-72 w-72 rounded-full bg-blue-400/20 blur-3xl'
        />
        <div
          aria-hidden='true'
          className='absolute -bottom-28 right-1/4 h-52 w-52 rounded-full bg-cyan-300/10 blur-3xl'
        />
        <div className='relative max-w-3xl'>
          <div className='mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-blue-100 backdrop-blur'>
            <FaShieldAlt aria-hidden='true' />
            Warranty care
          </div>
          <h1 className='text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-5xl'>
            Your battery warranty,
            <span className='block text-blue-200'>made simple.</span>
          </h1>
          <p className='mt-3 max-w-2xl text-sm leading-6 text-blue-100/85 sm:mt-4 sm:text-base sm:leading-7'>
            Check coverage in seconds. Enter a warranty code or scan the card to
            securely find your battery&apos;s details.
          </p>
          <div className='mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-blue-100 sm:text-sm'>
            <span className='inline-flex items-center gap-2'>
              <FaBolt aria-hidden='true' className='text-amber-300' />
              Fast code lookup
            </span>
            <span className='inline-flex items-center gap-2'>
              <FaLock aria-hidden='true' className='text-emerald-300' />
              Private and secure
            </span>
          </div>
        </div>
      </section>

      <div className='grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(18rem,0.65fr)] lg:items-start lg:gap-6'>
        <section
          aria-labelledby='warranty-search-title'
          className='min-w-0 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-lg shadow-slate-900/[0.04] sm:p-6 lg:p-7'
        >
          <div className='mb-5 flex items-start gap-3 sm:mb-6'>
            <div className='flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-lg text-blue-700 ring-1 ring-blue-100 sm:h-12 sm:w-12'>
              <FaShieldAlt aria-hidden='true' />
            </div>
            <div className='min-w-0 pt-0.5'>
              <h2
                id='warranty-search-title'
                className='text-lg font-bold tracking-tight text-slate-900 sm:text-xl'
              >
                Check your coverage
              </h2>
              <p className='mt-1 text-sm leading-5 text-slate-500'>
                Search by code, or scan a warranty card.
              </p>
            </div>
          </div>
          <WarrantySearch onSearchResult={handleSearchResult} />
        </section>

        {!warrantyData && !isPending && (
          <aside className='min-w-0 lg:sticky lg:top-6'>
            <WarrantyInfo />
          </aside>
        )}
      </div>

      {warrantyData && (warrantyData.success || warrantyData.warranty) && (
        <section className='mt-6 sm:mt-8' aria-label='Warranty search result'>
          <WarrantyDetailsWrapper
            warranty={warrantyData.data || warrantyData}
          />
        </section>
      )}
    </div>
  );
}
