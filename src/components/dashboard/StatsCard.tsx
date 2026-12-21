import React from 'react';

interface StatsCardProps {
  title: string;
  value: string;
  subtitle?: string;
  extraInfo?: string;
  icon: React.ReactNode;
  iconBgColor: string;
  iconColor: string;
  valueColor?: string;
  isLoading?: boolean;
}

export const StatsCard: React.FC<StatsCardProps> = ({
  title,
  value,
  subtitle,
  extraInfo,
  icon,
  iconBgColor,
  iconColor,
  valueColor = 'text-gray-900',
  isLoading = false,
}) => (
  <div
    className={`group min-w-0 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${
      isLoading ? 'opacity-65' : 'opacity-100'
    }`}
  >
    <div className='flex items-start justify-between gap-2 sm:gap-3'>
      <div className='min-w-0 flex-1'>
        <div className='flex min-h-9 items-start gap-1.5'>
          <p className='text-xs font-semibold leading-4 text-slate-500 sm:text-sm'>
            {title}
          </p>
          {isLoading && (
            <span
              role='status'
              aria-label='Updating'
              className='mt-0.5 inline-block h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-primary-600 border-t-transparent'
            />
          )}
        </div>
        <h3
          className={`mt-1 break-words text-lg font-bold leading-tight tracking-tight sm:text-2xl ${valueColor}`}
        >
          {value}
        </h3>
        {subtitle && (
          <p className='mt-2 text-[11px] leading-4 text-slate-500 sm:text-xs'>
            {subtitle}
          </p>
        )}
        {extraInfo && (
          <p className='mt-2 inline-flex rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-700 sm:text-xs'>
            {extraInfo}
          </p>
        )}
      </div>
      <div
        className={`shrink-0 rounded-xl p-2.5 sm:p-3 ${iconBgColor} ${iconColor}`}
        aria-hidden='true'
      >
        <div className='[&>svg]:h-5 [&>svg]:w-5 sm:[&>svg]:h-6 sm:[&>svg]:w-6'>
          {icon}
        </div>
      </div>
    </div>
  </div>
);
