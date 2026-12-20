'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { FaEye, FaEyeSlash, FaLock } from 'react-icons/fa';
import Button from '@/components/button';

const DashboardLayout = dynamic(() => import('@/layouts/dashboardLayout'), {
  ssr: false,
});

interface DashboardStats {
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
  topSellingProducts: any[];
  alerts: {
    lowStock: number;
    outOfStock: number;
    pendingPayments: number;
  };
  salesTrend?: any[];
  inventoryByBrand?: any[];
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const initialLockPromiseRef = useRef<Promise<unknown> | null>(null);

  // Always require password on every visit, route return, or page reload:
  // revoke the server-side unlock cookie on mount, unmount, and pagehide.
  useEffect(() => {
    const revokeUnlockCookie = () =>
      fetch('/api/dashboard-auth', {
        method: 'DELETE',
        cache: 'no-store',
        keepalive: true,
      }).catch(() => {});

    initialLockPromiseRef.current = revokeUnlockCookie();

    const handlePageHide = () => {
      void revokeUnlockCookie();
    };
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      void revokeUnlockCookie();
    };
  }, []);

  useEffect(() => {
    if (!isUnlocked) {
      return;
    }

    let active = true;
    const fetchDashboardData = async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch('/api/dashboard', { cache: 'no-store' });
        const data = await response.json();

        if (!active) return;

        if (!response.ok || data.error) {
          throw new Error(data.error || 'Failed to fetch dashboard data');
        }

        setStats(data);
        setLoading(false);
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Failed to fetch dashboard data'
        );
        setLoading(false);
      }
    };

    fetchDashboardData();
    return () => {
      active = false;
    };
  }, [isUnlocked]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');

    try {
      // Ensure the initial lock request finishes before issuing a new unlock cookie
      if (initialLockPromiseRef.current) {
        await initialLockPromiseRef.current;
      }

      const response = await fetch('/api/dashboard-auth', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setIsUnlocked(true);
        setPassword('');
      } else {
        setAuthError(data.error || 'Authentication failed');
      }
    } catch {
      setAuthError('Network error. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  if (!isUnlocked) {
    return (
      <div className='flex min-h-screen items-center justify-center bg-secondary-50 px-4'>
        <div className='w-full max-w-md'>
          <div className='rounded-lg bg-white p-8 shadow-lg'>
            <div className='mb-8 text-center'>
              <div className='mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary-100'>
                <FaLock className='h-8 w-8 text-primary-600' aria-hidden='true' />
              </div>
              <h1 className='mb-2 text-2xl font-bold text-secondary-900'>
                Dashboard Access Required
              </h1>
              <p className='text-secondary-600'>
                Please enter the password to access the dashboard.
              </p>
            </div>

            <form onSubmit={handlePasswordSubmit} className='space-y-6'>
              <div>
                <label
                  htmlFor='password'
                  className='mb-2 block text-sm font-medium text-secondary-700'
                >
                  Password
                </label>
                <div className='relative'>
                  <input
                    id='password'
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className='w-full rounded-lg border border-secondary-300 px-4 py-3 pr-12 focus:border-primary-500 focus:ring-2 focus:ring-primary-500'
                    placeholder='Enter dashboard password'
                    disabled={authLoading}
                    autoComplete='current-password'
                    required
                  />
                  <button
                    type='button'
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className='absolute right-3 top-1/2 -translate-y-1/2 transform text-secondary-400 hover:text-secondary-600'
                    disabled={authLoading}
                  >
                    {showPassword ? (
                      <FaEyeSlash className='h-5 w-5' />
                    ) : (
                      <FaEye className='h-5 w-5' />
                    )}
                  </button>
                </div>
              </div>

              {authError && (
                <div
                  role='alert'
                  className='rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700'
                >
                  {authError}
                </div>
              )}

              <Button
                type='submit'
                variant='fill'
                text={authLoading ? 'Verifying...' : 'Unlock Dashboard'}
                isPending={authLoading}
                className='w-full'
              />
            </form>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className='flex min-h-screen items-center justify-center bg-secondary-50'>
        <div className='text-center'>
          <div className='mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-b-2 border-primary-600' />
          <p className='text-secondary-600'>Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className='flex min-h-screen items-center justify-center bg-secondary-50'>
        <div className='text-center'>
          <p className='mb-4 text-red-600'>Error: {error}</p>
          <button
            onClick={() => window.location.reload()}
            className='rounded bg-primary-600 px-4 py-2 text-white hover:bg-primary-700'
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return <DashboardLayout initialStats={stats} sales={[]} />;
}
