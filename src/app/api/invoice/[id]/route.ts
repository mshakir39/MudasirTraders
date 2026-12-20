import { NextRequest, NextResponse } from 'next/server';
import { executeOperation } from '@/app/libs/executeOperation';
import { getAdminSession } from '@/lib/auth';
import { ObjectId } from 'mongodb';

function sanitizeInvoiceForPublicView(invoice: Record<string, any>) {
  const {
    totalCost: _totalCost,
    totalProfit: _totalProfit,
    profit: _profit,
    cost: _cost,
    ...rest
  } = invoice;

  if (Array.isArray(rest.products)) {
    rest.products = rest.products.map((product: Record<string, any>) => {
      const {
        productCost: _productCost,
        cost: _itemCost,
        costPrice: _costPrice,
        profit: _itemProfit,
        totalCost: _itemTotalCost,
        totalProfit: _itemTotalProfit,
        ...safeProduct
      } = product;
      return safeProduct;
    });
  }

  return rest;
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    let query;
    try {
      query = { _id: new ObjectId(id) };
    } catch {
      query = { id: id };
    }

    const result = (await executeOperation(
      'invoices',
      'findOne',
      query
    )) as Record<string, any> | null;

    if (!result) {
      return NextResponse.json(
        { success: false, error: 'Invoice not found' },
        { status: 404 }
      );
    }

    const adminSession = await getAdminSession();
    const responseData = adminSession
      ? result
      : sanitizeInvoiceForPublicView(result);

    return NextResponse.json({
      success: true,
      data: responseData,
    });
  } catch (error: any) {
    console.error('Error fetching invoice:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch invoice' },
      { status: 500 }
    );
  }
}
