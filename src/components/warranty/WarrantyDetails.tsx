import React from 'react';
import { format, isValid } from 'date-fns';
import { FaBatteryFull, FaCalendarAlt, FaUser } from 'react-icons/fa';

interface WarrantyDetailsProps {
  warranty: {
    productName: string;
    brandName: string;
    series: string;
    warrentyStartDate: string;
    warrentyDuration: number;
    warrentyCode: string;
    customerName: string;
    customerContactNumber: string;
    invoiceNumber: string;
    saleDate: string;
  };
}

const formatDate = (dateString: string): string => {
  if (!dateString) return '—';
  const date = new Date(dateString);
  return isValid(date) ? format(date, 'dd MMM yyyy') : '—';
};

interface DetailItemProps {
  label: string;
  value?: React.ReactNode;
}

const DetailItem: React.FC<DetailItemProps> = ({ label, value }) => (
  <div className='min-w-0 rounded-xl bg-slate-50 px-3.5 py-3 ring-1 ring-slate-100 sm:px-4'>
    <dt className='text-xs font-medium uppercase tracking-wide text-slate-500'>
      {label}
    </dt>
    <dd className='mt-1 break-words text-sm font-semibold text-slate-800'>
      {value || '—'}
    </dd>
  </div>
);

const WarrantyDetails: React.FC<WarrantyDetailsProps> = ({ warranty }) => {
  const startDate = new Date(warranty.warrentyStartDate);
  const endDate = isValid(startDate) ? new Date(startDate) : new Date();

  if (isValid(startDate)) {
    // Add months to start date (warranty duration is in months)
    const duration = parseInt(String(warranty.warrentyDuration || 0));
    endDate.setMonth(endDate.getMonth() + duration);
  }

  const now = new Date();
  const isExpired = isValid(endDate) && endDate < now;

  // Calculate exact days remaining (use floor for accuracy)
  const daysRemaining = isValid(endDate)
    ? Math.max(
        0,
        Math.floor((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      )
    : 0;

  return (
    <article className='overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-lg shadow-slate-900/[0.05]'>
      <header
        className={`flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7 sm:py-6 ${
          isExpired
            ? 'bg-gradient-to-r from-rose-50 to-white'
            : 'bg-gradient-to-r from-emerald-50 via-white to-blue-50'
        }`}
      >
        <div className='flex items-start gap-3'>
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
              isExpired
                ? 'bg-rose-100 text-rose-700'
                : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            <FaBatteryFull aria-hidden='true' className='text-lg' />
          </div>
          <div>
            <p className='text-xs font-semibold uppercase tracking-[0.14em] text-slate-500'>
              Coverage summary
            </p>
            <h2 className='mt-1 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl'>
              {isExpired ? 'Warranty expired' : 'Warranty is active'}
            </h2>
          </div>
        </div>

        <div
          className={`inline-flex w-fit items-center gap-2 rounded-full px-3.5 py-2 text-sm font-semibold ${
            isExpired
              ? 'bg-rose-100 text-rose-800'
              : 'bg-emerald-100 text-emerald-800'
          }`}
        >
          <span
            aria-hidden='true'
            className={`h-2 w-2 rounded-full ${
              isExpired ? 'bg-rose-600' : 'bg-emerald-600'
            }`}
          />
          {isExpired ? 'Expired' : `${daysRemaining} days remaining`}
        </div>
      </header>

      <div className='grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-6 xl:grid-cols-3'>
        <section className='min-w-0 rounded-2xl border border-slate-200 p-4 sm:p-5'>
          <h3 className='mb-4 flex items-center gap-2 text-sm font-bold text-slate-900'>
            <FaBatteryFull aria-hidden='true' className='text-blue-600' />
            Product
          </h3>
          <dl className='space-y-2.5'>
            <DetailItem label='Product' value={warranty.productName} />
            <DetailItem label='Brand' value={warranty.brandName} />
            <DetailItem label='Series' value={warranty.series} />
            <DetailItem
              label='Warranty code'
              value={<span className='font-mono'>{warranty.warrentyCode}</span>}
            />
          </dl>
        </section>

        <section className='min-w-0 rounded-2xl border border-slate-200 p-4 sm:p-5'>
          <h3 className='mb-4 flex items-center gap-2 text-sm font-bold text-slate-900'>
            <FaCalendarAlt aria-hidden='true' className='text-blue-600' />
            Warranty period
          </h3>
          <dl className='space-y-2.5'>
            <DetailItem
              label='Start date'
              value={formatDate(warranty.warrentyStartDate)}
            />
            <DetailItem
              label='End date'
              value={isValid(endDate) ? formatDate(endDate.toISOString()) : '—'}
            />
            <DetailItem
              label='Duration'
              value={
                warranty.warrentyDuration
                  ? `${warranty.warrentyDuration} months`
                  : '—'
              }
            />
          </dl>
        </section>

        <section className='min-w-0 rounded-2xl border border-slate-200 p-4 sm:p-5'>
          <h3 className='mb-4 flex items-center gap-2 text-sm font-bold text-slate-900'>
            <FaUser aria-hidden='true' className='text-blue-600' />
            Purchase details
          </h3>
          <dl className='space-y-2.5'>
            <DetailItem label='Customer' value={warranty.customerName} />
            <DetailItem label='Contact' value={warranty.customerContactNumber} />
            <DetailItem label='Invoice' value={warranty.invoiceNumber} />
            <DetailItem
              label='Purchase date'
              value={formatDate(warranty.saleDate)}
            />
          </dl>
        </section>
      </div>
    </article>
  );
};

export default WarrantyDetails;
