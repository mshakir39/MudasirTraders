import React from 'react';
import { FaExclamationTriangle } from 'react-icons/fa';

interface AlertsBannerProps {
  alerts: {
    lowStock: number;
    outOfStock: number;
    pendingPayments: number;
  };
}

export const AlertsBanner: React.FC<AlertsBannerProps> = ({ alerts }) => {
  const hasAlerts =
    alerts.lowStock > 0 || alerts.outOfStock > 0 || alerts.pendingPayments > 0;

  if (!hasAlerts) return null;

  return (
    <div
      role='status'
      className='flex gap-3 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-white p-4 shadow-sm sm:items-start sm:p-5'
    >
      <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700'>
        <FaExclamationTriangle aria-hidden='true' />
      </div>
      <div className='min-w-0'>
        <h2 className='text-sm font-bold text-amber-950'>Attention needed</h2>
        <div className='mt-2 flex flex-wrap gap-2 text-xs font-medium text-amber-900 sm:text-sm'>
          {alerts.lowStock > 0 && (
            <span className='rounded-full border border-amber-200 bg-white/80 px-3 py-1.5'>
              {alerts.lowStock} low-stock items
            </span>
          )}
          {alerts.outOfStock > 0 && (
            <span className='rounded-full border border-rose-200 bg-white/80 px-3 py-1.5 text-rose-800'>
              {alerts.outOfStock} out of stock
            </span>
          )}
          {alerts.pendingPayments > 0 && (
            <span className='rounded-full border border-amber-200 bg-white/80 px-3 py-1.5'>
              Rs {alerts.pendingPayments.toLocaleString('en-PK')} pending
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
