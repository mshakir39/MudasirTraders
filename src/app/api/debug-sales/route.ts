import { NextRequest, NextResponse } from 'next/server';
import { executeOperation } from '@/app/libs/executeOperation';
import { requireApiAdmin } from '@/lib/auth';

export async function GET(request: NextRequest) {
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.ENABLE_DEBUG_ENDPOINTS !== 'true'
  ) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const auth = await requireApiAdmin(request);
  if (!auth.authorized) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const brand = searchParams.get('brand');
    const series = searchParams.get('series');

    if (!brand || !series) {
      return NextResponse.json(
        { error: 'Brand and series are required' },
        { status: 400 }
      );
    }

    const salesQuery = {
      'products.brandName': brand,
      'products.series': series,
    };

    const invoicesQuery = {
      'products.brandName': brand,
      'products.series': series,
    };

    const warrantyQuery = {
      'productDetails.brandName': brand,
      'productDetails.series': series,
    };

    const [sales, invoices, warrantyHistory] = await Promise.all([
      executeOperation('sales', 'find', salesQuery),
      executeOperation('invoices', 'find', invoicesQuery),
      executeOperation('warrantyHistory', 'find', warrantyQuery),
    ]);

    const salesArray = Array.isArray(sales) ? sales : [];
    const invoicesArray = Array.isArray(invoices) ? invoices : [];
    const warrantyArray = Array.isArray(warrantyHistory) ? warrantyHistory : [];

    return NextResponse.json({
      brand,
      series,
      sales: salesArray,
      invoices: invoicesArray,
      warrantyHistory: warrantyArray,
      totalSales: salesArray.length,
      totalInvoices: invoicesArray.length,
      totalWarrantyHistory: warrantyArray.length,
    });
  } catch (error: any) {
    console.error('Error debugging sales:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
