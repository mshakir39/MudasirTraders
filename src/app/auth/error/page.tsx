'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

const ERROR_MESSAGES: Record<string, string> = {
  AccessDenied:
    'Access denied. Only authorized @mudasirtraders.com accounts can sign in to the dashboard.',
  Configuration:
    'Authentication configuration error. Please contact the store administrator.',
  Verification:
    'The sign-in verification link has expired or was already used.',
  Default: 'An unexpected error occurred during sign-in. Please try again.',
};

function AuthErrorContent() {
  const searchParams = useSearchParams();
  const errorCode = searchParams.get('error') || 'Default';
  const customMessage = searchParams.get('message');
  const message =
    customMessage || ERROR_MESSAGES[errorCode] || ERROR_MESSAGES.Default;

  return (
    <div className='flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 to-blue-50 px-4'>
      <div className='w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-xl'>
        <div className='mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-red-600'>
          <svg
            className='h-8 w-8'
            fill='none'
            viewBox='0 0 24 24'
            stroke='currentColor'
            aria-hidden='true'
          >
            <path
              strokeLinecap='round'
              strokeLinejoin='round'
              strokeWidth={2}
              d='M12 9v2m0 4h.01M5.07 19h13.86c1.54 0 2.5-1.67 1.73-3L13.73 4c-.77-1.33-2.69-1.33-3.46 0L3.34 16c-.77 1.33.19 3 1.73 3z'
            />
          </svg>
        </div>

        <h1 className='mb-2 text-2xl font-bold text-slate-900'>
          Authentication Failed
        </h1>
        <p className='mb-6 text-sm text-slate-600'>{message}</p>

        <div className='flex flex-col gap-3 sm:flex-row sm:justify-center'>
          <Link
            href='/signin'
            className='rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700'
          >
            Try Another Account
          </Link>
          <Link
            href='/'
            className='rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50'
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AuthErrorPage() {
  return (
    <Suspense
      fallback={
        <div className='flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600'>
          Loading...
        </div>
      }
    >
      <AuthErrorContent />
    </Suspense>
  );
}
