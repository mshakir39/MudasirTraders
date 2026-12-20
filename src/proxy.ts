import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';

const ALLOWED_ADMIN_DOMAIN = '@mudasirtraders.com';

const RESERVED_INVOICE_SUBPATHS = new Set([
  'edit',
  'fix-status',
  'revert-payment',
]);

function isAllowedAdminEmail(email: unknown): boolean {
  return (
    typeof email === 'string' &&
    email.trim().toLowerCase().endsWith(ALLOWED_ADMIN_DOMAIN)
  );
}

/**
 * Determines whether an /api/* request is intentionally public (landing page,
 * NextAuth callbacks, health check, or public single-invoice receipt view).
 * Dual-mode endpoints (e.g. POST /api/reviews for approve/reject) perform
 * finer-grained admin checks inside their route handlers as well.
 */
function isPublicApiRequest(request: NextRequest): boolean {
  const { pathname, searchParams } = request.nextUrl;
  const method = request.method.toUpperCase();

  // NextAuth routes
  if (pathname.startsWith('/api/auth/')) {
    return true;
  }

  // Health & sitemap endpoints
  if (method === 'GET' && (pathname === '/api/health' || pathname === '/api/sitemap-images')) {
    return true;
  }

  // Public customer reviews: GET (non-admin) & POST (submission; admin approve/reject guarded inside route)
  if (pathname === '/api/reviews') {
    if (method === 'GET' && searchParams.get('admin') !== 'true') {
      return true;
    }
    if (method === 'POST') {
      return true;
    }
    return false;
  }

  // Public landing-page meetup gallery reads
  if (
    method === 'GET' &&
    (pathname === '/api/meetups' || pathname === '/api/meetups/upload')
  ) {
    return true;
  }

  // Public customer receipt view: GET /api/invoice/<id> (excluding reserved admin subpaths)
  if (method === 'GET' && pathname.startsWith('/api/invoice/')) {
    const rest = pathname.slice('/api/invoice/'.length);
    if (rest && !rest.includes('/') && !RESERVED_INVOICE_SUBPATHS.has(rest)) {
      return true;
    }
  }

  return false;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const url = request.url;

  if (pathname === '/signIn') {
    return NextResponse.redirect(new URL('/signin', url));
  }

  // Clean up duplicate /dashboard segments (e.g. /dashboard/dashboard/meetups)
  const cleanPathname = pathname.replace(
    /\/dashboard\/dashboard\//g,
    '/dashboard/'
  );
  if (cleanPathname !== pathname) {
    return NextResponse.redirect(new URL(cleanPathname, url));
  }

  const isDashboard = pathname.startsWith('/dashboard');
  const isApi = pathname.startsWith('/api/');
  const isSignIn = pathname === '/signin';

  // Skip JWT decoding on public pages (landing page, public invoice page, etc.)
  if (!isDashboard && !isApi && !isSignIn) {
    return NextResponse.next();
  }

  // Allow explicitly public API routes through without requiring a session
  if (isApi && isPublicApiRequest(request)) {
    return NextResponse.next();
  }

  const token = await getToken({
    req: request,
    secret: process.env.NEXTAUTH_SECRET,
  });
  const isAuthenticated = !!token && isAllowedAdminEmail(token.email);

  // Protect all non-public API routes with 401 JSON response
  if (isApi && !isAuthenticated) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized: Admin authentication required' },
      { status: 401 }
    );
  }

  // Protect dashboard routes with redirect to /signin
  if (isDashboard && !isAuthenticated) {
    return NextResponse.redirect(new URL('/signin', url));
  }

  if (isAuthenticated && isSignIn) {
    return NextResponse.redirect(new URL('/dashboard', url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/api/:path*',
    '/signin',
    '/signIn',
  ],
};
