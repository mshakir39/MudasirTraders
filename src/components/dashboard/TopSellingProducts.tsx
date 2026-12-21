import React from 'react';
import { FaShoppingCart } from 'react-icons/fa';
import { MdTrendingUp } from 'react-icons/md';

interface DateRange {
  start: Date;
  end: Date;
}

interface TopSellingProductsProps {
  products: Array<{
    brandName: string;
    series: string;
    soldCount: number;
    inStock: number;
  }>;
  dateRange: DateRange;
  isLoading?: boolean;
}

export const TopSellingProducts: React.FC<TopSellingProductsProps> = ({
  products,
  dateRange,
  isLoading = false,
}) => {
  const formatDateRange = (range: DateRange) => {
    const start = range.start.toLocaleDateString('en-PK', {
      month: 'short',
      day: 'numeric',
    });
    const end = range.end.toLocaleDateString('en-PK', {
      month: 'short',
      day: 'numeric',
    });
    const diffTime = Math.abs(range.end.getTime() - range.start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    return `${diffDays}d (${start} - ${end})`;
  };

  return (
    <div
      className={`flex h-full min-w-0 flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-opacity duration-150 sm:p-5 ${
        isLoading ? 'opacity-60' : 'opacity-100'
      }`}
    >
      <div className='mb-3 flex items-center justify-between sm:mb-4'>
        <h2 className='flex min-w-0 items-center text-base font-bold tracking-tight text-slate-900 sm:text-lg'>
          <MdTrendingUp className='mr-2 text-primary-600' />
          <span className='truncate'>Top selling products</span>
          {isLoading && (
            <span
              role='status'
              aria-label='Updating top products'
              className='ml-2 inline-block h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-primary-600 border-t-transparent'
            />
          )}
        </h2>
      </div>
      <div className='mb-3'>
        <p className='text-xs text-slate-500 sm:text-sm'>
          Showing sales data for {formatDateRange(dateRange)}
        </p>
      </div>
      {products.length > 0 ? (
        <div className='space-y-3'>
          {products.map((product, index) => (
            <div
              key={`${product.brandName}-${product.series}-${index}`}
              className='flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 sm:p-3.5'
            >
              <div className='flex items-center space-x-3'>
                <div className='flex h-8 w-8 items-center justify-center rounded-full bg-primary-50'>
                  <span
                    className='text-sm font-medium'
                    style={{ color: '#2563eb' }}
                  >
                    #{index + 1}
                  </span>
                </div>
                <div>
                  <p className='break-words text-sm font-semibold text-slate-900'>
                    {product.brandName || 'No Brand'} {product.series}
                  </p>
                  <p className='mt-0.5 text-xs text-slate-500'>
                    {product.inStock} in stock
                  </p>
                </div>
              </div>
              <div className='text-right'>
                <p className='whitespace-nowrap text-sm font-bold text-blue-700'>
                  {product.soldCount} sold
                </p>
                <p className='mt-0.5 text-xs text-slate-500'>
                  {product.inStock > 0 ? 'Available' : 'Out of stock'}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className='flex flex-1 flex-col justify-center py-8 text-center text-secondary-500'>
          <FaShoppingCart className='mx-auto mb-2 h-12 w-12 text-secondary-300' />
          <p>No sales data available for selected date range</p>
          <p className='mt-1 text-sm'>Try selecting a different time period</p>
        </div>
      )}
    </div>
  );
};

export default TopSellingProducts;
