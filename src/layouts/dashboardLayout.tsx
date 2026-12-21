'use client';
import { useRouter } from 'next/navigation';
import React, {
  useEffect,
  useState,
  useRef,
  useCallback,
  useTransition,
} from 'react';
import { usePathname } from 'next/navigation';
import LoadingSpinner from '@/components/LoadingSpinner';
import { ErrorMessage } from '@/components/ErrorMessage';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { AlertsBanner } from '@/components/AlertsBanner';
import { DateRangeControls } from '@/components/dashboard/DateRangeControls';
import { StatsGrid } from '@/components/dashboard/StatsGrid';
import Link from 'next/link';
import { MdElectricalServices, MdDashboard } from 'react-icons/md';

import { TopSellingProducts } from '@/components/dashboard/TopSellingProducts';
import { SalesTrendChart } from '@/components/dashboard/SalesTrendChart';
import { InventoryByBrandChart } from '@/components/dashboard/InventoryByBrandChart';
import { lockDashboard } from '@/actions/dashboardActions';

interface DateRange {
  start: Date;
  end: Date;
  isAllTime?: boolean;
}

interface StreamlinedDashboardStats {
  totalProducts: number;
  totalInventoryValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalSales: number;
  totalRevenue: number;
  totalProfit?: number;
  averageOrderValue: number;
  totalPending: number;
  totalCustomers: number;
  topSellingProducts: Array<{
    brandName: string;
    series: string;
    soldCount: number;
    inStock: number;
  }>;
  alerts: {
    lowStock: number;
    outOfStock: number;
    pendingPayments: number;
  };
  salesTrend?: Array<{
    date: string;
    sales: number;
    revenue: number;
  }>;
  inventoryByBrand?: Array<{
    brand: string;
    value: number;
    products: number;
  }>;
}

interface DashboardLayoutProps {
  initialStats: any;
  sales: any[];
  serverTimestamp?: number;
}

const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  initialStats,
  sales,
  serverTimestamp,
}) => {
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const handleLockDashboard = () => {
    startTransition(() => {
      lockDashboard();
    });
  };

  const [stats, setStats] = useState<StreamlinedDashboardStats>(() => {
    if (initialStats) {
      return {
        totalProducts:
          (initialStats as any).totalProducts ||
          initialStats.totalStockItems ||
          0,
        totalInventoryValue: (initialStats as any).totalInventoryValue || 0,
        lowStockCount: initialStats.lowStockCount || 0,
        outOfStockCount: initialStats.outOfStockCount || 0,
        totalSales: initialStats.totalSales || 0,
        totalRevenue:
          (initialStats as any).totalRevenue ?? initialStats.totalSales ?? 0,
        totalProfit: (initialStats as any).totalProfit || 0,
        averageOrderValue: (initialStats as any).averageOrderValue || 0,
        totalPending: initialStats.totalPending || 0,
        totalCustomers: initialStats.totalCustomers || 0,
        topSellingProducts: initialStats.topSellingProducts || [],
        alerts: initialStats.alerts || {
          lowStock: initialStats.lowStockCount || 0,
          outOfStock: initialStats.outOfStockCount || 0,
          pendingPayments: initialStats.totalPending || 0,
        },
      };
    }
    return {
      totalProducts: 0,
      totalInventoryValue: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
      totalSales: 0,
      totalRevenue: 0,
      totalProfit: 0,
      averageOrderValue: 0,
      totalPending: 0,
      totalCustomers: 0,
      topSellingProducts: [],
      alerts: {
        lowStock: 0,
        outOfStock: 0,
        pendingPayments: 0,
      },
    };
  });
  const [loading, setLoading] = useState(!initialStats);
  const [error, setError] = useState<string | null>(null);

  // Date Ranges
  const [revenueDateRange, setRevenueDateRange] = useState<DateRange>(() => {
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 29);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  });

  const [topProductsDateRange, setTopProductsDateRange] = useState<DateRange>(
    () => {
      const end = new Date();
      const start = new Date();
      start.setDate(end.getDate() - 29);
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      return { start, end };
    }
  );

  const [salesTrendDateRange, setSalesTrendDateRange] = useState<DateRange>(
    () => {
      const end = new Date();
      const start = new Date();
      start.setDate(end.getDate() - 13);
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      return { start, end };
    }
  );

  const initialLoadRef = useRef(false);
  const fetchAbortRef = useRef<AbortController | null>(null);

  // Fetch data with date ranges
  const fetchData = useCallback(
    async (
      revenueRange: DateRange,
      topProductsRange: DateRange,
      salesTrendRange: DateRange,
      shouldBlock: boolean = true
    ) => {
      if (fetchAbortRef.current) {
        fetchAbortRef.current.abort();
      }
      const controller = new AbortController();
      fetchAbortRef.current = controller;

      try {
        if (shouldBlock) setLoading(true);
        setError(null);

        const params = new URLSearchParams();
        params.append('revenueStart', revenueRange.start.toISOString());
        params.append('revenueEnd', revenueRange.end.toISOString());
        if (revenueRange.isAllTime || revenueRange.start.getFullYear() <= 1970) {
          params.append('revenueAllTime', 'true');
        }
        params.append('topProductsStart', topProductsRange.start.toISOString());
        params.append('topProductsEnd', topProductsRange.end.toISOString());
        if (
          topProductsRange.isAllTime ||
          topProductsRange.start.getFullYear() <= 1970
        ) {
          params.append('topProductsAllTime', 'true');
        }
        params.append('salesTrendStart', salesTrendRange.start.toISOString());
        params.append('salesTrendEnd', salesTrendRange.end.toISOString());
        if (
          salesTrendRange.isAllTime ||
          salesTrendRange.start.getFullYear() <= 1970
        ) {
          params.append('salesTrendAllTime', 'true');
        }

        const url = `/api/dashboard?${params.toString()}`;
        const response = await fetch(url, { signal: controller.signal });
        const data = await response.json();
        if (data.error) throw new Error(data.error);

        setStats(data);
      } catch (error: any) {
        if (error.name !== 'AbortError') {
          setError(
            error instanceof Error
              ? error.message
              : 'Failed to fetch dashboard data'
          );
        }
      } finally {
        if (fetchAbortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (initialLoadRef.current) return;
    initialLoadRef.current = true;
    // Background fetch on first mount; do not block UI if initialStats exist
    fetchData(
      revenueDateRange,
      topProductsDateRange,
      salesTrendDateRange,
      false
    );
  }, [revenueDateRange, topProductsDateRange, salesTrendDateRange, fetchData]);

  const [revenueLoading, setRevenueLoading] = useState(false);
  const [allTimeLoading, setAllTimeLoading] = useState(false);
  const revenueAbortRef = useRef<AbortController | null>(null);

  const handleRevenueDateChange = useCallback(
    async (range: DateRange) => {
      setRevenueDateRange(range);

      if (revenueAbortRef.current) {
        revenueAbortRef.current.abort();
      }
      const controller = new AbortController();
      revenueAbortRef.current = controller;

      try {
        setRevenueLoading(true);
        const params = new URLSearchParams();
        params.append('revenueStart', range.start.toISOString());
        params.append('revenueEnd', range.end.toISOString());
        if (range.isAllTime || range.start.getFullYear() <= 1970) {
          params.append('revenueAllTime', 'true');
        }
        params.append('topProductsStart', topProductsDateRange.start.toISOString());
        params.append('topProductsEnd', topProductsDateRange.end.toISOString());
        if (
          topProductsDateRange.isAllTime ||
          topProductsDateRange.start.getFullYear() <= 1970
        ) {
          params.append('topProductsAllTime', 'true');
        }
        params.append('salesTrendStart', salesTrendDateRange.start.toISOString());
        params.append('salesTrendEnd', salesTrendDateRange.end.toISOString());
        if (
          salesTrendDateRange.isAllTime ||
          salesTrendDateRange.start.getFullYear() <= 1970
        ) {
          params.append('salesTrendAllTime', 'true');
        }

        const url = `/api/dashboard?${params.toString()}`;
        const response = await fetch(url, { signal: controller.signal });
        const data = await response.json();
        if (data.error) throw new Error(data.error);

        setStats(data);
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.error('Error updating revenue data:', err);
        }
      } finally {
        if (revenueAbortRef.current === controller) {
          setRevenueLoading(false);
        }
      }
    },
    [topProductsDateRange, salesTrendDateRange]
  );

  const [topProductsLoading, setTopProductsLoading] = useState(false);
  const topProductsAbortRef = useRef<AbortController | null>(null);

  const handleTopProductsDateChange = useCallback(
    async (range: DateRange) => {
      setTopProductsDateRange(range);

      if (topProductsAbortRef.current) {
        topProductsAbortRef.current.abort();
      }
      const controller = new AbortController();
      topProductsAbortRef.current = controller;

      try {
        setTopProductsLoading(true);
        const params = new URLSearchParams();
        params.append('start', range.start.toISOString());
        params.append('end', range.end.toISOString());
        if (range.isAllTime || range.start.getFullYear() <= 1970) {
          params.append('allTime', 'true');
        }

        const res = await fetch(
          `/api/dashboard/top-products?${params.toString()}`,
          { signal: controller.signal }
        );
        const data = await res.json();
        if (data.success && Array.isArray(data.topSellingProducts)) {
          setStats((prev) => ({
            ...prev,
            topSellingProducts: data.topSellingProducts,
          }));
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.error('Error updating top products:', err);
        }
      } finally {
        if (topProductsAbortRef.current === controller) {
          setTopProductsLoading(false);
        }
      }
    },
    []
  );

  const [salesTrendLoading, setSalesTrendLoading] = useState(false);
  const salesTrendAbortRef = useRef<AbortController | null>(null);

  const handleSalesTrendDateChange = useCallback(
    async (range: DateRange) => {
      setSalesTrendDateRange(range);

      if (salesTrendAbortRef.current) {
        salesTrendAbortRef.current.abort();
      }
      const controller = new AbortController();
      salesTrendAbortRef.current = controller;

      try {
        setSalesTrendLoading(true);
        const params = new URLSearchParams();
        params.append('start', range.start.toISOString());
        params.append('end', range.end.toISOString());
        if (range.isAllTime || range.start.getFullYear() <= 1970) {
          params.append('allTime', 'true');
        }

        const res = await fetch(
          `/api/dashboard/sales-trend?${params.toString()}`,
          { signal: controller.signal }
        );
        const data = await res.json();
        if (data.success && Array.isArray(data.salesTrend)) {
          setStats((prev) => ({
            ...prev,
            salesTrend: data.salesTrend,
          }));
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.error('Error updating sales trend:', err);
        }
      } finally {
        if (salesTrendAbortRef.current === controller) {
          setSalesTrendLoading(false);
        }
      }
    },
    []
  );

  const handleSetAllTime = useCallback(async () => {
    const start = new Date(0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    const allTimeRange = { start, end, isAllTime: true };
    setRevenueDateRange(allTimeRange);
    setTopProductsDateRange(allTimeRange);
    setSalesTrendDateRange(allTimeRange);

    setRevenueLoading(true);
    setTopProductsLoading(true);
    setSalesTrendLoading(true);
    setAllTimeLoading(true);

    try {
      await fetchData(allTimeRange, allTimeRange, allTimeRange, false);
    } finally {
      setRevenueLoading(false);
      setTopProductsLoading(false);
      setSalesTrendLoading(false);
      setAllTimeLoading(false);
    }
  }, [fetchData]);

  if (loading && !initialStats) return <LoadingSpinner />;

  if (error) {
    return <ErrorMessage error={error} />;
  }

  const chartData = {
    salesTrend: stats.salesTrend || [],
    inventoryByBrand: stats.inventoryByBrand || [],
  };

  return (
    <div className='mx-auto min-h-screen w-full max-w-[1600px] space-y-6 p-0'>
      <DashboardHeader onLock={handleLockDashboard} />

      <AlertsBanner alerts={stats.alerts} />

      {/* Quick Analytics Section */}
      <section className='rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5'>
        <div className='mb-4'>
          <h2 className='text-base font-bold tracking-tight text-slate-900'>
            Explore analytics
          </h2>
          <p className='mt-1 text-xs text-slate-500'>
            Open a focused view of your store performance.
          </p>
        </div>
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
          <Link
            href='/dashboard/charging-analytics'
            className={`flex items-center gap-2 rounded-lg border border-secondary-300 px-4 py-3 transition-colors ${
              pathname === '/dashboard/charging-analytics'
                ? 'bg-accent-100 text-accent-800'
                : 'bg-accent-50 text-accent-700 hover:bg-accent-100'
            } group min-h-[76px] rounded-2xl border-slate-200 p-4 shadow-sm hover:-translate-y-0.5 hover:border-cyan-200 hover:shadow-md`}
          >
            <span className='flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-100 text-cyan-700'>
              <MdElectricalServices className='h-6 w-6' aria-hidden='true' />
            </span>
            <span className='min-w-0'>
              <span className='block font-semibold text-slate-900'>
                Charging analytics
              </span>
              <span className='mt-1 block text-xs text-slate-500'>
                Review charging activity and trends
              </span>
            </span>
          </Link>
          <Link
            href='/dashboard'
            className={`flex items-center gap-2 rounded-lg border border-secondary-300 px-4 py-3 transition-colors ${
              pathname === '/dashboard'
                ? 'bg-primary-100 text-primary-800'
                : 'bg-primary-50 text-primary-700 hover:bg-primary-100'
            } group min-h-[76px] rounded-2xl border-slate-200 p-4 shadow-sm hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md`}
          >
            <span className='flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700'>
              <MdDashboard className='h-6 w-6' aria-hidden='true' />
            </span>
            <span className='min-w-0'>
              <span className='block font-semibold text-slate-900'>
                Main dashboard
              </span>
              <span className='mt-1 block text-xs text-slate-500'>
                Return to your business overview
              </span>
            </span>
          </Link>
        </div>
      </section>

      <DateRangeControls
        revenueDateRange={revenueDateRange}
        topProductsDateRange={topProductsDateRange}
        salesTrendDateRange={salesTrendDateRange}
        onRevenueDateChange={handleRevenueDateChange}
        onTopProductsDateChange={handleTopProductsDateChange}
        onSalesTrendDateChange={handleSalesTrendDateChange}
        onSetAllTime={handleSetAllTime}
        revenueLoading={revenueLoading}
        topProductsLoading={topProductsLoading}
        salesTrendLoading={salesTrendLoading}
        isAllTimeLoading={allTimeLoading}
      />

      <StatsGrid
        stats={stats}
        revenueDateRange={revenueDateRange}
        isLoading={revenueLoading}
      />

      {/* Charts Section */}
      <div className='grid grid-cols-1 gap-4 lg:min-h-[500px] lg:grid-cols-2 lg:gap-5'>
        <TopSellingProducts
          products={stats.topSellingProducts}
          dateRange={topProductsDateRange}
          isLoading={topProductsLoading}
        />

        <SalesTrendChart
          data={chartData.salesTrend}
          dateRange={salesTrendDateRange}
          isLoading={salesTrendLoading}
        />
      </div>

      {/* Inventory by Brand Chart */}
      <div>
        <InventoryByBrandChart data={chartData.inventoryByBrand} />
      </div>
    </div>
  );
};

export default DashboardLayout;
