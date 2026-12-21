import React from 'react';
import { FaLock } from 'react-icons/fa';

interface DashboardHeaderProps {
  onLock?: () => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({ onLock }) => (
  <header className='flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between'>
    <div className='min-w-0'>
      <p className='mb-2 text-xs font-bold uppercase tracking-[0.18em] text-primary-700'>
        Store overview
      </p>
      <h1 className='text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl'>
        Dashboard
      </h1>
      <p className='mt-2 max-w-2xl text-sm leading-6 text-slate-500 sm:text-base'>
        Welcome back. Here&apos;s what&apos;s happening with your store today.
      </p>
    </div>

    {onLock && (
      <button
        onClick={onLock}
        className='inline-flex min-h-11 w-fit items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100'
        title='Lock Dashboard'
        aria-label='Lock dashboard'
      >
        <FaLock aria-hidden='true' className='h-4 w-4 text-slate-500' />
        <span>Lock dashboard</span>
      </button>
    )}
  </header>
);
