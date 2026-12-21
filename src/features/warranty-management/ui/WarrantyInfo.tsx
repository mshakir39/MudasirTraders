// src/features/warranty-management/ui/WarrantyInfo.tsx
// Warranty help information - <60 lines

import React from 'react';
import { FaCamera, FaInfoCircle } from 'react-icons/fa';

export const WarrantyInfo: React.FC = () => {
  return (
    <section className='rounded-3xl border border-slate-200/80 bg-white p-5 shadow-lg shadow-slate-900/[0.04] sm:p-6'>
      <div className='flex items-start gap-3'>
        <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600'>
          <FaInfoCircle aria-hidden='true' />
        </div>
        <div>
          <p className='text-xs font-semibold uppercase tracking-[0.14em] text-blue-700'>
            Quick guide
          </p>
          <h2 className='mt-1 text-lg font-bold tracking-tight text-slate-900'>
            Find your warranty code
          </h2>
          <p className='mt-1 text-sm leading-5 text-slate-500'>
            Your code is usually printed on one of these documents.
          </p>
        </div>
      </div>

      <ol className='mt-5 space-y-3'>
        {[
          'Battery warranty card',
          'Battery purchase invoice',
          'Warranty section of your sales receipt',
        ].map((item, index) => (
          <li key={item} className='flex items-center gap-3'>
            <span className='flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-blue-700'>
              {index + 1}
            </span>
            <span className='text-sm font-medium text-slate-700'>{item}</span>
          </li>
        ))}
      </ol>

      <div className='mt-5 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-100'>
        <div className='flex items-center gap-2 text-sm font-semibold text-slate-800'>
          <FaCamera aria-hidden='true' className='text-blue-600' />
          No code handy?
        </div>
        <p className='mt-1.5 text-sm leading-5 text-slate-600'>
          Scan the card and we&apos;ll check the detected code variations for you.
        </p>
      </div>

      <p className='mt-4 text-xs leading-5 text-slate-500'>
        Codes often look like <span className='font-semibold text-slate-700'>
          ABC-1234567
        </span>. Multiple codes can be separated with a comma or a space.
      </p>
    </section>
  );
};
