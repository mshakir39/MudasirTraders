'use client';

import React, { useState, useEffect } from 'react';
import { FaShoppingCart } from 'react-icons/fa';
// Import directly from subpaths to avoid Turbopack barrel re-export issue
// (recharts/es6/index.js re-exports ALL charts incl. LineChart, causing
// "module factory not available" errors in dynamically loaded chunks)
import { ComposedChart } from 'recharts/es6/chart/ComposedChart';
import { Line } from 'recharts/es6/cartesian/Line';
import { Bar } from 'recharts/es6/cartesian/Bar';
import { XAxis } from 'recharts/es6/cartesian/XAxis';
import { YAxis } from 'recharts/es6/cartesian/YAxis';
import { CartesianGrid } from 'recharts/es6/cartesian/CartesianGrid';
import { Tooltip } from 'recharts/es6/component/Tooltip';
import { ResponsiveContainer } from 'recharts/es6/component/ResponsiveContainer';
import { Legend } from 'recharts/es6/component/Legend';

interface DateRange {
  start: Date;
  end: Date;
  isAllTime?: boolean;
}

interface SalesTrendChartProps {
  data: Array<{
    date: string;
    fullDate?: string;
    sales: number;
    revenue: number;
  }>;
  dateRange: DateRange;
  isLoading?: boolean;
}

// Hook that tracks whether the date picker dropdown is open
// by watching the body class that DateRangePicker toggles
function useDatePickerOpen() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsOpen(document.body.classList.contains('date-picker-open'));
    });

    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['class'],
    });

    return () => observer.disconnect();
  }, []);

  return isOpen;
}

export const SalesTrendChart: React.FC<SalesTrendChartProps> = ({
  data,
  dateRange,
  isLoading = false,
}) => {
  const datePickerOpen = useDatePickerOpen();

  const formatDateRange = (range: DateRange) => {
    if (range.isAllTime || range.start.getFullYear() <= 1970) {
      return 'All Time';
    }
    const start = range.start.toLocaleDateString('en-PK', {
      month: 'short',
      day: 'numeric',
    });
    const end = range.end.toLocaleDateString('en-PK', {
      month: 'short',
      day: 'numeric',
    });
    const diffTime = Math.abs(range.end.getTime() - range.start.getTime());
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
    return `${Math.max(1, diffDays)}d (${start} - ${end})`;
  };

  // Group data by month if date range is large (> 31 days)
  const groupedData = React.useMemo(() => {
    const diffTime = Math.abs(
      dateRange.end.getTime() - dateRange.start.getTime()
    );
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    // If date range is more than 31 days (approximately 1 month), group by month
    if (diffDays > 31) {
      const monthGroups: Record<
        string,
        { sales: number; revenue: number; order: number }
      > = {};

      data.forEach((item) => {
        let monthKey = '';
        let sortOrder = 0;

        if (item.fullDate) {
          const parts = item.fullDate.split('-');
          if (parts.length >= 2) {
            const year = parseInt(parts[0], 10);
            const month = parseInt(parts[1], 10);
            sortOrder = year * 100 + month;
            const d = new Date(year, month - 1, 1);
            monthKey = d.toLocaleDateString('en-US', {
              month: 'short',
              year: 'numeric',
            });
          }
        }

        if (!monthKey) {
          const d = new Date(item.date);
          if (!isNaN(d.getTime())) {
            sortOrder = d.getFullYear() * 100 + (d.getMonth() + 1);
            monthKey = d.toLocaleDateString('en-US', {
              month: 'short',
              year: 'numeric',
            });
          } else {
            monthKey = item.date;
          }
        }

        if (!monthGroups[monthKey]) {
          monthGroups[monthKey] = { sales: 0, revenue: 0, order: sortOrder };
        }

        monthGroups[monthKey].sales += item.sales;
        monthGroups[monthKey].revenue += item.revenue;
      });

      return Object.entries(monthGroups)
        .sort(([, a], [, b]) => a.order - b.order)
        .map(([date, values]) => ({
          date,
          sales: values.sales,
          revenue: values.revenue,
        }));
    }

    return data;
  }, [data, dateRange]);

  return (
    <div
      className={`flex h-full min-w-0 flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition-opacity duration-150 sm:p-5 ${
        isLoading ? 'opacity-60' : 'opacity-100'
      }`}
    >
      <div className='mb-4 flex flex-wrap items-center justify-between gap-2'>
        <h2 className='flex items-center text-base font-bold tracking-tight text-slate-900 sm:text-lg'>
          <span>Sales trend</span>
          {isLoading && (
            <span
              role='status'
              aria-label='Updating sales trend'
              className='ml-2 inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-primary-600 border-t-transparent'
            />
          )}
        </h2>
        <div className='text-xs font-medium text-slate-500 sm:text-sm'>
          {formatDateRange(dateRange)}
        </div>
      </div>
      {groupedData.length > 0 ? (
        // Disable all pointer events on the chart when date picker is open
        <div
          style={{
            flex: 1,
            pointerEvents: datePickerOpen ? 'none' : 'auto',
            minHeight: 280,
          }}
        >
          <ResponsiveContainer width='100%' height='100%'>
            <ComposedChart data={groupedData}>
              <CartesianGrid strokeDasharray='3 3' stroke='#e2e8f0' />
              <XAxis
                dataKey='date'
                tick={{ fill: '#64748b', fontSize: 12 }}
                interval={groupedData.length > 20 ? 'preserveStartEnd' : 0}
              />
              <YAxis
                yAxisId='left'
                tick={{ fill: '#64748b', fontSize: 12 }}
                allowDecimals={false}
              />
              <YAxis
                yAxisId='right'
                orientation='right'
                tick={{ fill: '#64748b', fontSize: 12 }}
                tickFormatter={(v) =>
                  `Rs ${
                    Number(v) >= 1000
                      ? `${(Number(v) / 1000).toFixed(0)}k`
                      : Number(v).toLocaleString()
                  }`
                }
              />
              <Tooltip
                formatter={(value: any, name: any) => [
                  name === 'revenue' || name === 'Revenue'
                    ? `Rs ${Number(value).toLocaleString()}`
                    : `${value} sales`,
                  name === 'revenue' || name === 'Revenue'
                    ? 'Revenue'
                    : 'Sales Count',
                ]}
              />
              <Legend />
              <Bar
                yAxisId='left'
                dataKey='sales'
                fill='#0284c7'
                name='Sales Count'
                barSize={groupedData.length > 15 ? 12 : 24}
                radius={[4, 4, 0, 0]}
              />
              <Line
                yAxisId='right'
                type='monotone'
                dataKey='revenue'
                stroke='#4287f5'
                strokeWidth={2}
                name='Revenue'
                dot={groupedData.length <= 31}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className='flex flex-1 items-center justify-center text-slate-500'>
          <div className='text-center'>
            <FaShoppingCart className='mx-auto mb-2 h-12 w-12 text-primary-300' />
            <p>No sales data available for selected period</p>
            <p className='mt-1 text-sm'>Try selecting a different date range</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default SalesTrendChart;
