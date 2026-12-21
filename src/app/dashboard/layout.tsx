'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { ToastContainer } from 'react-toastify';
import Sidebar from '@/components/sidebar';
import AuthStatus from '@/components/AuthStatus';
import { ROUTES } from '@/constants/routes';
import 'react-toastify/dist/ReactToastify.css';

// Base path for the dashboard
const DASHBOARD_PREFIX = '/dashboard';

interface AppLayoutProps {
  children: React.ReactNode;
}

interface AuthStatusData {
  isSignedIn: boolean;
  isDashboardUnlocked: boolean;
}

export default function AppLayout({ children }: AppLayoutProps) {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [isDashboardUnlocked, setIsDashboardUnlocked] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const pathname = usePathname();
  // Remove the /dashboard prefix for the active link check
  const cleanPathname = pathname?.startsWith(DASHBOARD_PREFIX)
    ? pathname.slice(DASHBOARD_PREFIX.length) || '/'
    : pathname;
  const normalizedPathname = (cleanPathname || '').toLowerCase();

  // Explicitly list pages where the sidebar/main layout should NOT appear
  const excludedPaths = [ROUTES.SIGNIN.slice(1)]; // Remove leading slash for comparison
  const isExcludedPage = excludedPaths.includes(normalizedPathname);

  // Handler for updates coming from the AuthStatus component
  const handleAuthStatusChange = ({
    isSignedIn: signedIn,
    isDashboardUnlocked: unlocked,
  }: AuthStatusData) => {
    setIsSignedIn(signedIn);
    setIsDashboardUnlocked(unlocked);
  };

  // 1. Render simple layout for Login/Password pages
  if (isExcludedPage) {
    return (
      <div className='min-h-screen w-full bg-slate-50'>
        <ToastContainer />
        {children}
      </div>
    );
  }

  // 2. Check if we should show the sidebar
  const shouldShowSidebar = isSignedIn; // Show sidebar for any authenticated user

  // Prevent hydration mismatch by waiting for client mount
  if (!mounted) {
    return (
      <div className='min-h-screen w-full bg-slate-50'>
        <ToastContainer />
        {children}
      </div>
    );
  }

  return (
    <div className='min-h-screen w-full bg-slate-50'>
      {/* AuthStatus checks the session/cookies and updates parent state */}
      <AuthStatus onStatusChange={handleAuthStatusChange} />

      {shouldShowSidebar ? (
        // Layout: Sidebar + Main Content
        <div className='flex min-h-screen w-full bg-slate-50'>
          <a
            href='#dashboard-main-content'
            className='sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-primary-600 focus:px-4 focus:py-2 focus:text-white focus:shadow-lg'
          >
            Skip to main content
          </a>
          <Sidebar
            onCollapseChange={(collapsed: boolean) =>
              setIsSidebarCollapsed(collapsed)
            }
            basePath={DASHBOARD_PREFIX}
          />
          <main
            id='dashboard-main-content'
            className={`min-w-0 flex-1 overflow-x-hidden bg-slate-50 px-3 pb-8 pt-16 transition-all duration-300 sm:px-5 sm:pt-20 md:px-8 md:py-8 ${
              isSidebarCollapsed ? 'md:ml-20' : 'md:ml-64'
            }`}
          >
            <ToastContainer />
            {children}
          </main>
        </div>
      ) : (
        // Layout: Full width (e.g., if not unlocked or not signed in yet)
        <div className='min-h-screen w-full bg-slate-50'>
          <ToastContainer />
          {children}
        </div>
      )}
    </div>
  );
}
