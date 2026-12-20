import { NextRequest, NextResponse } from 'next/server';
import {
  constantTimeEqual,
  createDashboardUnlockToken,
  DASHBOARD_UNLOCK_COOKIE,
  DASHBOARD_UNLOCK_TTL_SECONDS,
  requireApiAdmin,
  verifyDashboardUnlockToken,
} from '@/lib/auth';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const failedAttempts = new Map<string, { count: number; resetAt: number }>();

function getAttemptState(key: string) {
  const now = Date.now();
  const entry = failedAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    return { count: 0, resetAt: now + LOCKOUT_WINDOW_MS };
  }
  return entry;
}

export async function GET(request: NextRequest) {
  const auth = await requireApiAdmin(request);
  if (!auth.authorized) return auth.response;

  const cookieVal = request.cookies.get(DASHBOARD_UNLOCK_COOKIE)?.value;
  const unlocked = verifyDashboardUnlockToken(cookieVal);

  return NextResponse.json({ success: true, unlocked });
}

export async function POST(request: NextRequest) {
  const auth = await requireApiAdmin(request);
  if (!auth.authorized) return auth.response;

  try {
    const attemptState = getAttemptState(auth.email);
    if (attemptState.count >= MAX_FAILED_ATTEMPTS) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((attemptState.resetAt - Date.now()) / 1000)
      );
      return NextResponse.json(
        {
          success: false,
          error: `Too many failed attempts. Please try again in ${Math.ceil(retryAfterSec / 60)} minute(s).`,
        },
        { status: 429 }
      );
    }

    const configuredPassword =
      process.env.DASHBOARD_PASSWORD ||
      process.env.NEXT_PUBLIC_DASHBOARD_PASSWORD;
    if (!configuredPassword) {
      console.error('DASHBOARD_PASSWORD environment variable is not configured');
      return NextResponse.json(
        {
          success: false,
          error: 'Dashboard password is not configured on the server.',
        },
        { status: 503 }
      );
    }
    if (!process.env.DASHBOARD_PASSWORD && process.env.NEXT_PUBLIC_DASHBOARD_PASSWORD) {
      console.warn(
        'Using legacy NEXT_PUBLIC_DASHBOARD_PASSWORD; rename it to DASHBOARD_PASSWORD in your environment variables.'
      );
    }

    const { password } = await request.json();

    if (!password || typeof password !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Password is required' },
        { status: 400 }
      );
    }

    if (constantTimeEqual(password, configuredPassword)) {
      failedAttempts.delete(auth.email);
      const token = createDashboardUnlockToken(DASHBOARD_UNLOCK_TTL_SECONDS);

      const response = NextResponse.json({
        success: true,
        unlocked: true,
        message: 'Dashboard access granted',
      });

      response.cookies.set(DASHBOARD_UNLOCK_COOKIE, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: DASHBOARD_UNLOCK_TTL_SECONDS,
      });

      return response;
    }

    failedAttempts.set(auth.email, {
      count: attemptState.count + 1,
      resetAt: attemptState.resetAt,
    });

    return NextResponse.json(
      { success: false, error: 'Invalid password' },
      { status: 401 }
    );
  } catch (error) {
    console.error('Dashboard auth error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireApiAdmin(request);
  if (!auth.authorized) return auth.response;

  const response = NextResponse.json({
    success: true,
    unlocked: false,
    message: 'Dashboard locked',
  });
  response.cookies.delete(DASHBOARD_UNLOCK_COOKIE);
  return response;
}
