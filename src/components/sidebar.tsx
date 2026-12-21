'use client';
import Link from 'next/link';
import React, { useCallback, useEffect, useState, useMemo, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ROUTES, NAVIGATION_ITEMS } from '@/constants/routes';
import {
  FaCarBattery,
  FaFileInvoice,
  FaFileInvoiceDollar,
  FaChartLine,
  FaBolt,
  FaTags,
  FaShieldAlt,
  FaExchangeAlt,
} from 'react-icons/fa';
import { FaHandshake, FaUserFriends, FaRobot } from 'react-icons/fa';
import { FaCalendarAlt, FaStar } from 'react-icons/fa';
import { TbCategoryPlus } from 'react-icons/tb';
import { IoMdSettings } from 'react-icons/io';
import { IoLogOut } from 'react-icons/io5';
import { RiMenuFoldLine, RiMenuUnfoldLine } from 'react-icons/ri';
import { MdDashboard } from 'react-icons/md';
import { HiX } from 'react-icons/hi';
import Modal from '@/components/modal';
import Button from '@/components/button';
import Input from '@/components/customInput';
import { POST } from '@/utils/api';
import { toast } from 'react-toastify';
import { signOut } from 'next-auth/react';
import Cookies from 'js-cookie';

interface SidebarProps {
  className?: string;
  onCollapseChange?: (collapsed: boolean) => void;
  basePath?: string;
}

interface NavigationItem {
  href: string;
  label: string;
  icon: React.ComponentType<any>;
  active: boolean;
}

const ACTIVE_STYLE: React.CSSProperties = {
  background: 'rgba(255, 255, 255, 0.14)',
  borderLeft: '3px solid #93c5fd',
  color: 'white',
  boxShadow: '0 8px 18px rgba(2, 6, 23, 0.16)',
};

const INACTIVE_STYLE: React.CSSProperties = {
  color: 'white',
};

const Sidebar = ({
  className,
  onCollapseChange,
  basePath = '',
}: SidebarProps) => {
  const path = usePathname();
  const cleanPath =
    basePath && path?.startsWith(basePath) ? path.slice(basePath.length) : path;
  const router = useRouter();

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [storeData, setStoreData] = useState<any>({});
  const [storeDetail, setStoreDetail] = useState<any>();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [pendingReviewsCount, setPendingReviewsCount] = useState<number>(0);
  const mobileSidebarRef = useRef<HTMLElement>(null);

  const handleMobileLinkClick = useCallback(() => {
    setIsMobileMenuOpen(false);
  }, []);

  // Map imported navigation items to include active state based on current path
  const iconMap = {
    MdDashboard,
    FaTags,
    TbCategoryPlus,
    FaCarBattery,
    FaFileInvoice,
    FaFileInvoiceDollar,
    FaChartLine,
    FaBolt,
    FaUserFriends,
    FaStar,
    FaShieldAlt,
    FaExchangeAlt,
    FaHandshake,
    FaCalendarAlt,
    FaRobot,
  } as const;

  const navigationItems = NAVIGATION_ITEMS.map((item) => {
    const IconComponent = iconMap[item.icon as keyof typeof iconMap];
    const itemCleanHref =
      basePath && item.href.startsWith(basePath)
        ? item.href.slice(basePath.length) || '/'
        : item.href;
    const active =
      path === item.href ||
      path === `${item.href}/` ||
      cleanPath === itemCleanHref ||
      cleanPath === `${itemCleanHref}/` ||
      (item.href === ROUTES.DASHBOARD && (cleanPath === '/' || cleanPath === ''));
    return { ...item, icon: IconComponent, active };
  });

  const storeInitials = useMemo(() => {
    const getInitials = (name: string) => {
      if (!name) return '';
      return name
        .split(' ')
        .map((word) => word[0])
        .join('')
        .toUpperCase();
    };
    return getInitials(storeDetail?.storeName || '');
  }, [storeDetail?.storeName]);

  useEffect(() => {
    const fetchStoreDetail = async () => {
      try {
        const response = await fetch('/api/storeDetail');
        const result = await response.json();
        if (
          result.success &&
          Array.isArray(result.data) &&
          result.data.length > 0
        ) {
          setStoreDetail(result.data[0]);
          setStoreData(result.data[0]);
        } else {
          setStoreDetail({ storeName: 'Store' });
          setStoreData({ storeName: '' });
        }
      } catch (error) {
        console.error('Error fetching store details:', error);
        setStoreDetail({ storeName: 'Store' });
        setStoreData({ storeName: '' });
      }
    };

    const fetchPendingReviewsCount = async () => {
      try {
        const response = await fetch('/api/reviews?admin=true');
        if (response.ok) {
          const data = await response.json();
          const pendingCount = data.reviews.filter(
            (review: any) => review.approved !== true
          ).length;
          setPendingReviewsCount(pendingCount);
        }
      } catch (error) {
        console.error('Error fetching pending reviews count:', error);
      }
    };

    fetchStoreDetail();
    fetchPendingReviewsCount();

    const handleReviewsUpdate = () => {
      fetchPendingReviewsCount();
    };

    window.addEventListener('reviewsUpdated', handleReviewsUpdate);
    return () => {
      window.removeEventListener('reviewsUpdated', handleReviewsUpdate);
    };
  }, []);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [path]);

  useEffect(() => {
    const routesToPrefetch = [
      ROUTES.DASHBOARD,
      ROUTES.CATEGORY,
      ROUTES.SALES,
      ROUTES.STOCK,
      ROUTES.CUSTOMERS,
      ROUTES.BRANDS,
      ROUTES.INVOICES,
      ROUTES.WARRANTY_CHECK,
    ];

    const prefetchAll = () => {
      routesToPrefetch.forEach((r) => {
        try {
          router.prefetch(r);
        } catch {}
      });
    };

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      (window as any).requestIdleCallback(prefetchAll, { timeout: 2000 });
    } else {
      setTimeout(prefetchAll, 200);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        isMobileMenuOpen &&
        mobileSidebarRef.current &&
        !mobileSidebarRef.current.contains(target)
      ) {
        setIsMobileMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isMobileMenuOpen) {
        setIsMobileMenuOpen(false);
      }
    };

    if (isMobileMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isMobileMenuOpen]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    e.stopPropagation();

    try {
      setIsLoading(true);
      const isCreating = !storeDetail || !storeDetail._id;
      let data = { ...storeData };
      data.storeName = storeData.storeName;

      if (isCreating) {
        const response: any = await POST('api/storeDetail', data);
        if (response?.message) {
          toast.success('Store detail created successfully');
          const updatedResponse = await fetch('/api/storeDetail');
          const updatedStore = await updatedResponse.json();
          if (
            updatedStore.success &&
            Array.isArray(updatedStore.data) &&
            updatedStore.data.length > 0
          ) {
            setStoreDetail(updatedStore.data[0]);
            setStoreData(updatedStore.data[0]);
          }
        }
        if (response?.error) toast.error(response?.error);
      } else {
        data._id = storeDetail._id;
        const response: any = await POST('api/storeDetail', data);
        if (response?.message) {
          toast.success(response?.message);
          const updatedResponse = await fetch('/api/storeDetail');
          const updatedStore = await updatedResponse.json();
          if (
            updatedStore.success &&
            Array.isArray(updatedStore.data) &&
            updatedStore.data.length > 0
          ) {
            setStoreDetail(updatedStore.data[0]);
            setStoreData(updatedStore.data[0]);
          }
        }
        if (response?.error) toast.error(response?.error);
      }

      setIsLoading(false);
      setIsModalOpen(false);
    } catch (error) {
      setIsLoading(false);
      toast.error('Failed to save store detail');
    }
  };

  const handleChange = React.useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const { name, value } = e.target;
      setStoreData((prevStore: any) => ({ ...prevStore, [name]: value }));
    },
    []
  );

  const sidebarContent = (
    <>
      {/* Mobile Header with Close Button */}
      <div className='flex items-center justify-between border-b border-white/10 px-4 py-4 md:hidden'>
        <span className='truncate text-base font-semibold tracking-wide text-white'>
          {storeDetail?.storeName || 'Store'}
        </span>
        <button
          type='button'
          onClick={() => setIsMobileMenuOpen(false)}
          aria-label='Close navigation menu'
          className='rounded-full p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white'
          style={{ background: 'rgba(255,255,255,0.1)' }}
        >
          <HiX className='h-5 w-5' aria-hidden='true' style={{ color: 'white' }} />
        </button>
      </div>

      <div
        className='flex min-h-0 flex-1 flex-col p-4'
        style={{ justifyContent: 'space-between' }}
      >
        {/* Top section */}
        <div className='flex min-h-0 flex-1 flex-col'>
          {/* Store Name - Desktop Only */}
          <span
            className='mb-6 hidden text-center font-semibold md:block'
            style={{
              color: 'white',
              fontSize: isCollapsed ? '14px' : '20px',
              overflow: 'hidden',
              whiteSpace: 'nowrap',
              transition: 'font-size 300ms ease',
            }}
          >
            {isCollapsed ? storeInitials : storeDetail?.storeName || ''}
          </span>

          {/* Navigation Links */}
          <nav
            aria-label='Dashboard navigation'
            className='flex flex-1 flex-col gap-1.5 overflow-y-auto pr-1'
          >
            {navigationItems.map((item: NavigationItem) => {
              const Icon = item.icon;
              const isReviewsItem = item.href === ROUTES.REVIEWS;
              const hasPendingReviews =
                isReviewsItem && pendingReviewsCount > 0;

              return (
                <Link
                  key={item.href || item.label}
                  href={item.href || '#'}
                  onClick={handleMobileLinkClick}
                  aria-current={item.active ? 'page' : undefined}
                  title={isCollapsed ? item.label : undefined}
                  className='sidebarItem relative flex min-h-11 touch-manipulation items-center rounded-xl p-3 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80'
                  style={item.active ? ACTIVE_STYLE : INACTIVE_STYLE}
                >
                  <Icon
                    className='h-6 w-6 flex-shrink-0'
                    aria-hidden='true'
                    style={{ color: 'white' }}
                  />
                  <span
                    style={{
                      color: 'white',
                      fontWeight: item.active ? 600 : 400,
                      maxWidth: isCollapsed ? '0px' : '200px',
                      opacity: isCollapsed ? 0 : 1,
                      overflow: 'hidden',
                      whiteSpace: 'nowrap',
                      marginLeft: isCollapsed ? '0px' : '12px',
                      transition:
                        'max-width 300ms ease, opacity 250ms ease, margin-left 300ms ease',
                    }}
                  >
                    {item.label}
                  </span>

                  {hasPendingReviews && (
                    <span
                      aria-label={`${pendingReviewsCount} pending reviews`}
                      className='absolute -right-1 -top-1 h-3 w-3 animate-pulse rounded-full border-2 border-white bg-blue-500'
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom section */}
        <div className='mt-2 flex flex-shrink-0 flex-col gap-1 border-t border-white/15 pt-2'>
          {/* Settings */}
          <button
            type='button'
            onClick={() => {
              setIsModalOpen(true);
              setIsMobileMenuOpen(false);
            }}
            title={
              storeDetail?._id
                ? 'Update Store Details'
                : 'Configure Store Details'
            }
            aria-label='Store settings'
            className='sidebarItem flex min-h-11 touch-manipulation items-center rounded-xl p-3 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80'
            style={INACTIVE_STYLE}
          >
            <IoMdSettings
              className='h-6 w-6 flex-shrink-0'
              aria-hidden='true'
              style={{ color: 'white' }}
            />
            <span
              style={{
                color: 'white',
                fontWeight: 500,
                maxWidth: isCollapsed ? '0px' : '200px',
                opacity: isCollapsed ? 0 : 1,
                overflow: 'hidden',
                whiteSpace: 'nowrap',
                marginLeft: isCollapsed ? '0px' : '12px',
                transition:
                  'max-width 300ms ease, opacity 250ms ease, margin-left 300ms ease',
              }}
            >
              Settings
            </span>
          </button>

          {/* Logout */}
          <button
            type='button'
            onClick={() => {
              Cookies.remove('userId');
              Cookies.remove('dashboard-unlocked');
              void fetch('/api/dashboard-auth', {
                method: 'DELETE',
                keepalive: true,
              }).catch(() => {});
              signOut({ callbackUrl: ROUTES.SIGNIN });
            }}
            aria-label='Log out'
            className='sidebarItem flex min-h-11 touch-manipulation items-center rounded-xl p-3 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80'
            style={INACTIVE_STYLE}
          >
            <IoLogOut
              className='h-6 w-6 flex-shrink-0'
              aria-hidden='true'
              style={{ color: 'white' }}
            />
            <span
              style={{
                color: 'white',
                fontWeight: 500,
                maxWidth: isCollapsed ? '0px' : '200px',
                opacity: isCollapsed ? 0 : 1,
                overflow: 'hidden',
                whiteSpace: 'nowrap',
                marginLeft: isCollapsed ? '0px' : '12px',
                transition:
                  'max-width 300ms ease, opacity 250ms ease, margin-left 300ms ease',
              }}
            >
              Logout
            </span>
          </button>
        </div>
      </div>
    </>
  );

  if (path === ROUTES.SIGNIN) {
    return null;
  }

  return (
    <>
      {/* Mobile Menu Button */}
      <button
        type='button'
        onClick={() => setIsMobileMenuOpen(true)}
        aria-label='Open navigation menu'
        aria-expanded={isMobileMenuOpen}
        aria-controls='mobile-sidebar'
        className='fixed left-3 top-3 z-50 rounded-xl bg-sidebar-gradient p-3 shadow-lg shadow-slate-950/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 md:hidden'
      >
        <RiMenuUnfoldLine
          className='h-6 w-6'
          aria-hidden='true'
          style={{ color: 'white' }}
        />
      </button>

      {/* Mobile Overlay */}
      {isMobileMenuOpen && (
        <div
          aria-hidden='true'
          onClick={() => setIsMobileMenuOpen(false)}
          className='fixed inset-0 z-40 bg-black bg-opacity-50 md:hidden'
        />
      )}

      {/* Desktop Sidebar */}
      <aside
        id='desktop-sidebar'
        aria-label='Sidebar navigation'
        className={`
          ${className || ''}
          hidden h-svh border-r border-white/10 bg-sidebar-gradient shadow-xl shadow-slate-950/20
          transition-all duration-300 ease-in-out md:fixed md:left-0 md:top-0 md:z-30 md:flex md:flex-col
          ${isCollapsed ? 'w-20' : 'w-64'}
          scrollbar-thin scrollbar-thumb-gray-300 scrollbar-track-transparent
        `}
      >
        {/* Desktop Toggle Button */}
        <button
          type='button'
          onClick={() => {
            const newCollapsedState = !isCollapsed;
            setIsCollapsed(newCollapsedState);
            onCollapseChange?.(newCollapsedState);
          }}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-expanded={!isCollapsed}
          className='absolute -right-3 top-9 z-50 hidden rounded-full bg-sidebar-gradient p-1.5 shadow-md hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white md:block'
        >
          {isCollapsed ? (
            <RiMenuUnfoldLine
              className='h-4 w-4'
              aria-hidden='true'
              style={{ color: 'white' }}
            />
          ) : (
            <RiMenuFoldLine
              className='h-4 w-4'
              aria-hidden='true'
              style={{ color: 'white' }}
            />
          )}
        </button>

        {sidebarContent}
      </aside>

      {/* Mobile Sidebar */}
      <aside
        id='mobile-sidebar'
        ref={mobileSidebarRef}
        aria-label='Mobile navigation'
        aria-hidden={!isMobileMenuOpen}
        className={`
          fixed left-0 top-0 z-50 flex h-full w-80 max-w-[85vw] flex-col bg-sidebar-gradient shadow-2xl shadow-slate-950/30 transition-transform duration-300 ease-in-out md:hidden
          ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        {sidebarContent}
      </aside>

      {/* Settings Modal */}
      {isModalOpen && (
        <Modal
          dialogPanelClass='!w-[95%] sm:!w-[90%] md:!w-[60%] lg:!w-[40%] max-w-md mx-auto'
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title='Store Detail'
        >
          <form onSubmit={handleSubmit}>
            <div className='mt-4 flex w-full flex-col gap-4'>
              <Input
                type='text'
                label='Store Name'
                name='storeName'
                value={storeData?.storeName || ''}
                onChange={handleChange}
                required
                placeholder='Enter your store name'
              />
              <Button
                className='w-full sm:w-fit'
                variant='fill'
                text='Save'
                type='submit'
                isPending={isLoading}
              />
            </div>
          </form>
        </Modal>
      )}
    </>
  );
};

export default Sidebar;
