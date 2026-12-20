import {
  getInvoices,
  getInvoicesPaginated,
  createInvoice,
  updateInvoice,
  deleteInvoice,
  getInvoiceById,
  getInvoicesByCustomer,
  getInvoicesByDateRange,
  updateInvoicePaymentStatus,
  getCustomerPendingInvoices,
  createConsolidatedInvoice,
  getInvoiceTransferChain,
  generateInvoiceNumber,
} from '@/actions/invoiceActions';
import {
  getInvoiceFilterMetadata,
  InvoiceQueryLimitError,
  InvoiceWarrantyFilter,
  queryInvoicesPaginated,
} from '@/server/invoices/invoiceQueryService';
import { UnauthorizedError } from '@/lib/auth';

const VALID_WARRANTY_FILTERS = new Set<InvoiceWarrantyFilter>([
  'all',
  'active',
  'expiring_soon',
  'expired',
  'none',
]);

export async function GET(req: any) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const customerName = searchParams.get('customerName');
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    const page = searchParams.get('page');
    const limit = searchParams.get('limit');
    const pendingOnly = searchParams.get('pendingOnly');
    const transferChain = searchParams.get('transferChain');
    const meta = searchParams.get('meta');
    const exportParam = searchParams.get('export');
    const search = searchParams.get('search') || undefined;
    const customer = searchParams.get('customer') || undefined;
    const status = searchParams.get('status') || undefined;
    const paymentStatus = searchParams.get('paymentStatus') || undefined;
    const paymentMethod = searchParams.get('paymentMethod') || undefined;
    const rawWarrantyStatus = searchParams.get('warrantyStatus') || 'all';
    const warrantyStatus: InvoiceWarrantyFilter = VALID_WARRANTY_FILTERS.has(
      rawWarrantyStatus as InvoiceWarrantyFilter
    )
      ? (rawWarrantyStatus as InvoiceWarrantyFilter)
      : 'all';
    const sortBy = searchParams.get('sortBy') || undefined;
    const sortDir = searchParams.get('sortDir') === 'asc' ? 'asc' : 'desc';

    if (meta === 'true') {
      const result = await getInvoiceFilterMetadata();
      return Response.json(result);
    } else if (id) {
      // Get single invoice by ID
      const result = await getInvoiceById(id);
      return Response.json(result);
    } else if (transferChain) {
      // Get invoice transfer chain (audit trail)
      const result = await getInvoiceTransferChain(transferChain);
      return Response.json(result);
    } else if (customerName && pendingOnly === 'true') {
      // Get customer pending invoices for consolidation
      const result = await getCustomerPendingInvoices(customerName);
      return Response.json(result);
    } else if (customerName) {
      // Get invoices by customer
      const result = await getInvoicesByCustomer(customerName);
      return Response.json(result);
    } else if (startDate && endDate) {
      // Get invoices by date range
      const start = new Date(startDate);
      const end = new Date(endDate);
      const result = await getInvoicesByDateRange(start, end);
      return Response.json(result);
    } else if (
      exportParam === 'true' ||
      page ||
      limit ||
      search ||
      customer ||
      status ||
      paymentStatus ||
      paymentMethod ||
      rawWarrantyStatus !== 'all' ||
      sortBy
    ) {
      // Server-side filtered, sorted, paginated (or full filtered export) query
      const pageNum = page ? parseInt(page, 10) : 1;
      const limitNum = limit ? parseInt(limit, 10) : 10;
      const result = await queryInvoicesPaginated({
        page: Number.isNaN(pageNum) ? 1 : pageNum,
        limit: Number.isNaN(limitNum) ? 10 : limitNum,
        search,
        customer,
        status,
        paymentStatus,
        paymentMethod,
        warrantyStatus,
        sortBy,
        sortDir,
        exportAll: exportParam === 'true',
      });
      return Response.json(result);
    } else {
      // Get all invoices (legacy callers)
      const result = await getInvoices();
      return Response.json(result);
    }
  } catch (err: any) {
    const status =
      err instanceof UnauthorizedError
        ? 401
        : err instanceof InvoiceQueryLimitError
          ? 422
          : 500;
    return Response.json(
      {
        error: err.message,
        ...(err instanceof InvoiceQueryLimitError ? { code: err.code } : {}),
      },
      { status }
    );
  }
}

export async function POST(req: any) {
  try {
    const body = await req.json();
    const { action, ...data } = body;

    if (action === 'consolidate') {
      // Create consolidated invoice
      const result = await createConsolidatedInvoice(
        data.customerName,
        data.customerPhone,
        data.customerAddress,
        data.pendingInvoices,
        data.paymentMethod,
        data.notes
      );
      return Response.json(result);
    } else if (action === 'generateNumber') {
      // Generate next invoice number
      const invoiceNumber = await generateInvoiceNumber();
      return Response.json({
        success: true,
        data: { invoiceNumber },
      });
    } else {
      // Create regular invoice
      const result = await createInvoice(data);
      return Response.json(result);
    }
  } catch (err: any) {
    return Response.json(
      {
        success: false,
        error: err.message,
      },
      { status: 500 }
    );
  }
}

export async function PUT(req: any) {
  try {
    const { id, action, ...updateData } = await req.json();

    if (!id) {
      return Response.json(
        {
          success: false,
          error: 'Invoice ID is required',
        },
        { status: 400 }
      );
    }

    if (action === 'paymentStatus') {
      // Update payment status only
      const result = await updateInvoicePaymentStatus(
        id,
        updateData.paymentStatus
      );
      return Response.json(result);
    } else {
      // Update invoice using the existing invoice action
      const result = await updateInvoice(id, updateData);
      return Response.json(result);
    }
  } catch (err: any) {
    return Response.json(
      {
        success: false,
        error: err.message,
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: any) {
  try {
    const { id } = await req.json();

    if (!id) {
      return Response.json(
        {
          success: false,
          error: 'Invoice ID is required',
        },
        { status: 400 }
      );
    }

    // Delete invoice using the existing invoice action
    const result = await deleteInvoice(id);

    return Response.json(result);
  } catch (err: any) {
    return Response.json(
      {
        success: false,
        error: err.message,
      },
      { status: 500 }
    );
  }
}
