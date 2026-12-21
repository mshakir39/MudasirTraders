import React from 'react';
import DateRangePicker from '@/components/CustomDateRangePicker';

interface DateRange {
  start: Date;
  end: Date;
  isAllTime?: boolean;
}

interface DateRangeControlsProps {
  revenueDateRange: DateRange;
  topProductsDateRange: DateRange;
  salesTrendDateRange: DateRange;
  onRevenueDateChange: (range: DateRange) => void;
  onTopProductsDateChange: (range: DateRange) => void;
  onSalesTrendDateChange: (range: DateRange) => void;
  onSetAllTime?: () => void;
  revenueLoading?: boolean;
  topProductsLoading?: boolean;
  salesTrendLoading?: boolean;
  isAllTimeLoading?: boolean;
}

export const DateRangeControls: React.FC<DateRangeControlsProps> = ({
  revenueDateRange,
  topProductsDateRange,
  salesTrendDateRange,
  onRevenueDateChange,
  onTopProductsDateChange,
  onSalesTrendDateChange,
  onSetAllTime,
  revenueLoading = false,
  topProductsLoading = false,
  salesTrendLoading = false,
  isAllTimeLoading = false,
}) => (
  <section className='relative z-30 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5'>
    <div className='mb-4 flex flex-wrap items-center justify-between gap-3'>
      <div>
        <h2 className='text-base font-bold tracking-tight text-slate-900'>
          Date range filters
        </h2>
        <p className='mt-1 text-xs text-slate-500'>Choose a period for each view.</p>
      </div>
      {onSetAllTime && (
        <button
          type='button'
          onClick={onSetAllTime}
          disabled={isAllTimeLoading}
          className='inline-flex min-h-10 items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-800 transition hover:bg-blue-100 disabled:cursor-wait disabled:opacity-60 sm:text-sm'
        >
          <span>Overall all time</span>
          {isAllTimeLoading && (
            <span
              role='status'
              aria-label='Loading all-time data'
              className='inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary-600 border-t-transparent'
            />
          )}
        </button>
      )}
    </div>
    <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3'>
      <div className='min-w-0 space-y-1.5'>
        <span className='block text-xs font-semibold text-slate-500'>
          Sales &amp; profit
        </span>
        <DateRangePicker
          onDateChange={onRevenueDateChange}
          initialDateRange={revenueDateRange}
          className='!w-full'
          isLoading={revenueLoading}
        />
      </div>
      <div className='min-w-0 space-y-1.5'>
        <span className='block text-xs font-semibold text-slate-500'>
          Sales trend
        </span>
        <DateRangePicker
          onDateChange={onSalesTrendDateChange}
          initialDateRange={salesTrendDateRange}
          className='!w-full'
          isLoading={salesTrendLoading}
        />
      </div>
      <div className='min-w-0 space-y-1.5'>
        <span className='block text-xs font-semibold text-slate-500'>
          Top products
        </span>
        <DateRangePicker
          onDateChange={onTopProductsDateChange}
          initialDateRange={topProductsDateRange}
          align='right'
          className='!w-full'
          isLoading={topProductsLoading}
        />
      </div>
    </div>
  </section>
);
