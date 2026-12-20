import { NextRequest, NextResponse } from 'next/server';
import { calculateProfitForDateRange } from '@/actions/dashboardActions';
import {
  DASHBOARD_UNLOCK_COOKIE,
  requireApiAdmin,
  verifyDashboardUnlockToken,
} from '@/lib/auth';

export async function POST(request: NextRequest) {
  const auth = await requireApiAdmin(request);
  if (!auth.authorized) return auth.response;

  const unlockToken = request.cookies.get(DASHBOARD_UNLOCK_COOKIE)?.value;
  if (!verifyDashboardUnlockToken(unlockToken)) {
    return NextResponse.json(
      { error: 'Dashboard is locked. Password verification required.' },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const { startDate, endDate } = body;

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: 'Start date and end date are required' },
        { status: 400 }
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return NextResponse.json(
        { error: 'Invalid date format' },
        { status: 400 }
      );
    }

    if (start > end) {
      return NextResponse.json(
        { error: 'Start date must be before end date' },
        { status: 400 }
      );
    }

    const result = await calculateProfitForDateRange(start, end);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }

    return NextResponse.json(result.data);
  } catch (error: any) {
    console.error('Profit calculation API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const auth = await requireApiAdmin(request);
  if (!auth.authorized) return auth.response;

  const unlockToken = request.cookies.get(DASHBOARD_UNLOCK_COOKIE)?.value;
  if (!verifyDashboardUnlockToken(unlockToken)) {
    return NextResponse.json(
      { error: 'Dashboard is locked. Password verification required.' },
      { status: 403 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: 'Start date and end date are required' },
        { status: 400 }
      );
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return NextResponse.json(
        { error: 'Invalid date format' },
        { status: 400 }
      );
    }

    if (start > end) {
      return NextResponse.json(
        { error: 'Start date must be before end date' },
        { status: 400 }
      );
    }

    const result = await calculateProfitForDateRange(start, end);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }

    return NextResponse.json(result.data);
  } catch (error: any) {
    console.error('Profit calculation API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
