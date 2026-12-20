import { connectToMongoDB } from '@/app/libs/connectToMongoDB';
import { requireAdminSession } from '@/lib/auth';
import { Invoice } from '@/entities/invoice';
import {
  getInvoiceWarrantySummary,
  WarrantyStatus,
} from '@/features/invoice-management/shared/warrantyRemainingUtils';
import {
  assertInvoiceQueryWithinLimit,
  InvoiceQueryLimitError,
  MAX_COMPUTED_INVOICE_ROWS,
} from './invoiceQueryLimits';

export { InvoiceQueryLimitError } from './invoiceQueryLimits';

export type InvoiceWarrantyFilter =
  'all' | 'active' | 'expiring_soon' | 'expired' | 'none';

export interface InvoiceQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  customer?: string;
  status?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  warrantyStatus?: InvoiceWarrantyFilter;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
  exportAll?: boolean;
}

export interface InvoiceQueryResult {
  success: boolean;
  data: any[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
  pendingPartialTotal: number;
}

export interface InvoiceFilterMetadata {
  success: boolean;
  customers: string[];
  paymentMethods: string[];
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function normalizeInvoiceRecord(invoice: any): Invoice & {
  consolidatedInvoiceNumbers?: string[];
} {
  const products = Array.isArray(invoice.products)
    ? invoice.products
    : Array.isArray(invoice.productDetail)
      ? invoice.productDetail
      : [];

  let totalAmount: number;
  if (
    typeof invoice.totalAmount === 'number' &&
    !Number.isNaN(invoice.totalAmount)
  ) {
    totalAmount = invoice.totalAmount;
  } else if (products.length > 0) {
    totalAmount = products.reduce(
      (sum: number, p: any) =>
        sum + (typeof p.totalPrice === 'number' ? p.totalPrice : 0),
      0
    );
  } else {
    const remaining =
      typeof invoice.remainingAmount === 'number' ? invoice.remainingAmount : 0;
    const received =
      typeof invoice.receivedAmount === 'number' ? invoice.receivedAmount : 0;
    totalAmount = remaining + received;
  }

  const receivedAmount =
    typeof invoice.receivedAmount === 'number' ? invoice.receivedAmount : 0;
  const remainingAmount =
    typeof invoice.remainingAmount === 'number'
      ? invoice.remainingAmount
      : totalAmount - receivedAmount;

  const paymentMethod = Array.isArray(invoice.paymentMethod)
    ? invoice.paymentMethod
    : invoice.paymentMethod
      ? [String(invoice.paymentMethod)]
      : [];

  return {
    id: invoice._id ? invoice._id.toString() : invoice.id || '',
    invoiceNo: invoice.invoiceNo || '',
    customerName: invoice.customerName || '',
    customerAddress: invoice.customerAddress || '',
    customerContactNumber:
      invoice.customerContactNumber || invoice.customerPhone || '',
    customerType: invoice.customerType || 'WalkIn Customer',
    clientId: invoice.clientId ? String(invoice.clientId) : undefined,
    products,
    subtotal: invoice.subtotal || 0,
    taxAmount: invoice.taxAmount || 0,
    totalAmount,
    receivedAmount,
    remainingAmount,
    paymentMethod,
    paymentStatus: invoice.paymentStatus || 'pending',
    status: invoice.status || 'active',
    useCustomDate: Boolean(invoice.useCustomDate),
    customDate: invoice.customDate || '',
    createdDate: new Date(
      invoice.createdDate || invoice.createdAt || Date.now()
    ),
    dueDate: invoice.dueDate ? new Date(invoice.dueDate) : undefined,
    additionalPayment: Array.isArray(invoice.additionalPayment)
      ? invoice.additionalPayment
      : [],
    notes: invoice.notes || '',
    updatedAt: invoice.updatedAt ? new Date(invoice.updatedAt) : undefined,
    batteriesRate: invoice.batteriesRate || 0,
    batteriesCountAndWeight: invoice.batteriesCountAndWeight || '',
    consolidatedFrom: invoice.consolidatedFrom || undefined,
    previousAmounts: invoice.previousAmounts || undefined,
    consolidatedInvoiceNumbers: invoice.consolidatedInvoiceNumbers || undefined,
    replacesInvoice: invoice.replacesInvoice || undefined,
    replacedBy: invoice.replacedBy || undefined,
    voidedAt: invoice.voidedAt ? new Date(invoice.voidedAt) : undefined,
    voidReason: invoice.voidReason || undefined,
  };
}

export function computeDynamicPaymentInfo(invoice: Invoice): {
  actualStatus: 'pending' | 'partial' | 'paid';
  actualRemaining: number;
} {
  let total = invoice.totalAmount || 0;
  if (invoice.consolidatedFrom && invoice.consolidatedFrom.length > 0) {
    const consolidatedAmount =
      invoice.previousAmounts?.reduce(
        (sum: number, amount: number) => sum + amount,
        0
      ) || 0;
    const newItemsAmount =
      invoice.products?.reduce(
        (sum: number, product: any) => sum + (product.totalPrice || 0),
        0
      ) || 0;
    total = consolidatedAmount + newItemsAmount;
  }

  const received = invoice.receivedAmount || 0;
  const batteryRate = invoice.batteriesRate || 0;
  const additionalPayments = (invoice.additionalPayment || []).reduce(
    (sum: number, payment: any) => sum + Number(payment.amount || 0),
    0
  );
  const actualPaymentsReceived = received + additionalPayments;
  const totalCovered = actualPaymentsReceived + batteryRate;
  const actualRemaining = Math.max(0, total - totalCovered);

  let actualStatus: 'pending' | 'partial' | 'paid';
  if (actualRemaining <= 0) {
    actualStatus = 'paid';
  } else if (actualPaymentsReceived === 0 && batteryRate === 0) {
    actualStatus = 'pending';
  } else {
    actualStatus = 'partial';
  }

  return { actualStatus, actualRemaining };
}

function buildBaseMongoFilter(params: InvoiceQueryParams): Record<string, any> {
  const andConditions: Record<string, any>[] = [];

  if (params.customer && params.customer.trim()) {
    andConditions.push({
      customerName: {
        $regex: escapeRegex(params.customer.trim()),
        $options: 'i',
      },
    });
  }

  if (params.status && params.status !== 'all') {
    andConditions.push({ status: params.status });
  }

  if (
    params.paymentStatus === 'pending' ||
    params.paymentStatus === 'partial'
  ) {
    andConditions.push({ status: { $ne: 'voided' } });
  }

  if (params.paymentMethod && params.paymentMethod !== 'all') {
    const regex = new RegExp(
      `^${escapeRegex(params.paymentMethod.trim())}$`,
      'i'
    );
    andConditions.push({ paymentMethod: regex });
  }

  if (params.search && params.search.trim()) {
    const trimmed = params.search.trim();
    const regex = { $regex: escapeRegex(trimmed), $options: 'i' };
    const orConditions: Record<string, any>[] = [
      { invoiceNo: regex },
      { customerName: regex },
      { customerContactNumber: regex },
      { customerPhone: regex },
      { paymentStatus: regex },
      { paymentMethod: regex },
      { 'products.brandName': regex },
      { 'products.series': regex },
      { 'products.warrentyCode': regex },
      { 'productDetail.brandName': regex },
      { 'productDetail.series': regex },
      { 'productDetail.warrentyCode': regex },
    ];

    const numericSearch = Number(trimmed.replace(/,/g, ''));
    if (!Number.isNaN(numericSearch) && Number.isFinite(numericSearch)) {
      orConditions.push({ totalAmount: numericSearch });
      orConditions.push({ receivedAmount: numericSearch });
      orConditions.push({ remainingAmount: numericSearch });
      orConditions.push({ batteriesRate: numericSearch });
    }

    andConditions.push({ $or: orConditions });
  }

  if (andConditions.length === 0) return {};
  if (andConditions.length === 1) return andConditions[0];
  return { $and: andConditions };
}

function mapMongoSort(
  sortBy?: string,
  sortDir: 'asc' | 'desc' = 'desc'
): Record<string, 1 | -1> {
  const dir: 1 | -1 = sortDir === 'asc' ? 1 : -1;
  switch (sortBy) {
    case 'invoiceNo':
      return { invoiceNo: dir, createdDate: -1 };
    case 'customerName':
      return { customerName: dir, createdDate: -1 };
    case 'totalAmount':
      return { totalAmount: dir, createdDate: -1 };
    case 'status':
      return { status: dir, createdDate: -1 };
    case 'createdDate':
    default:
      return { createdDate: dir, _id: dir };
  }
}

function matchesWarrantyFilter(
  warrantyStatus: WarrantyStatus,
  filter: InvoiceWarrantyFilter
): boolean {
  if (filter === 'all') return true;
  if (filter === 'active') {
    // Active filter includes both healthy active and expiring-soon warranties
    return warrantyStatus === 'active' || warrantyStatus === 'expiring_soon';
  }
  return warrantyStatus === filter;
}

export async function getInvoiceFilterMetadata(): Promise<InvoiceFilterMetadata> {
  await requireAdminSession();
  const db = await connectToMongoDB();
  if (!db) throw new Error('Failed to connect to MongoDB');
  const collection = db.collection('invoices');

  const [rawCustomers, rawPaymentMethods] = await Promise.all([
    collection.distinct('customerName'),
    collection.distinct('paymentMethod'),
  ]);

  const customers = Array.from(
    new Set(
      rawCustomers
        .filter(
          (v): v is string => typeof v === 'string' && v.trim().length > 0
        )
        .map((v) => v.trim())
    )
  ).sort((a, b) => a.localeCompare(b));

  const paymentMethods = Array.from(
    new Set(
      rawPaymentMethods
        .flat()
        .filter(
          (v): v is string => typeof v === 'string' && v.trim().length > 0
        )
        .map((v) => v.trim())
    )
  ).sort((a, b) => a.localeCompare(b));

  return { success: true, customers, paymentMethods };
}

export async function queryInvoicesPaginated(
  params: InvoiceQueryParams
): Promise<InvoiceQueryResult> {
  await requireAdminSession();
  const db = await connectToMongoDB();
  if (!db) throw new Error('Failed to connect to MongoDB');
  const collection = db.collection('invoices');

  const page = Math.max(1, Math.floor(params.page || 1));
  const limit = Math.min(100, Math.max(1, Math.floor(params.limit || 10)));
  const warrantyFilter: InvoiceWarrantyFilter = params.warrantyStatus || 'all';
  const paymentFilter = params.paymentStatus || 'all';
  const sortBy = params.sortBy || 'createdDate';
  const sortDir: 'asc' | 'desc' = params.sortDir === 'asc' ? 'asc' : 'desc';

  const mongoFilter = buildBaseMongoFilter(params);

  const needsInMemoryComputation =
    params.exportAll === true ||
    warrantyFilter !== 'all' ||
    paymentFilter !== 'all' ||
    sortBy === 'warrantyRemaining' ||
    sortBy === 'paymentStatus';

  // Fast path: pure MongoDB pagination (returns only `limit` docs)
  if (!needsInMemoryComputation) {
    const mongoSort = mapMongoSort(sortBy, sortDir);
    const [total, docs] = await Promise.all([
      collection.countDocuments(mongoFilter),
      collection
        .find(mongoFilter)
        .sort(mongoSort)
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
    ]);

    const normalized = docs.map(normalizeInvoiceRecord);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    return {
      success: true,
      data: normalized,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
      pendingPartialTotal: 0,
    };
  }

  // Computed filter/sort/export path: apply DB pre-filter first, then compute warranty/payment
  const mongoSort = mapMongoSort(
    sortBy === 'warrantyRemaining' || sortBy === 'paymentStatus'
      ? 'createdDate'
      : sortBy,
    sortDir
  );
  const rawDocs = await collection
    .find(mongoFilter)
    .sort(mongoSort)
    .limit(MAX_COMPUTED_INVOICE_ROWS + 1)
    .toArray();
  assertInvoiceQueryWithinLimit(rawDocs.length);

  const now = new Date();
  let pendingPartialTotal = 0;

  type EnrichedRow = {
    invoice: Invoice;
    warrantySortDays: number | undefined;
    actualStatus: 'pending' | 'partial' | 'paid';
  };

  const matched: EnrichedRow[] = [];

  for (const doc of rawDocs) {
    const invoice = normalizeInvoiceRecord(doc);
    const paymentInfo = computeDynamicPaymentInfo(invoice);

    if (paymentFilter !== 'all' && paymentInfo.actualStatus !== paymentFilter) {
      continue;
    }

    const warrantySummary = getInvoiceWarrantySummary(invoice, now);
    if (!matchesWarrantyFilter(warrantySummary.status, warrantyFilter)) {
      continue;
    }

    if (paymentFilter === 'pending' || paymentFilter === 'partial') {
      pendingPartialTotal += paymentInfo.actualRemaining;
    }

    matched.push({
      invoice,
      warrantySortDays: warrantySummary.sortDays,
      actualStatus: paymentInfo.actualStatus,
    });
  }

  if (sortBy === 'warrantyRemaining') {
    const multiplier = sortDir === 'asc' ? 1 : -1;
    matched.sort((a, b) => {
      const aHas = a.warrantySortDays !== undefined;
      const bHas = b.warrantySortDays !== undefined;
      if (!aHas && !bHas) return 0;
      if (!aHas) return 1; // Always push no-warranty/voided last
      if (!bHas) return -1;
      return (a.warrantySortDays! - b.warrantySortDays!) * multiplier;
    });
  } else if (sortBy === 'paymentStatus') {
    const rank = { pending: 0, partial: 1, paid: 2 };
    const multiplier = sortDir === 'asc' ? 1 : -1;
    matched.sort(
      (a, b) => (rank[a.actualStatus] - rank[b.actualStatus]) * multiplier
    );
  }

  const total = matched.length;

  if (params.exportAll) {
    return {
      success: true,
      data: matched.map((row) => row.invoice),
      pagination: {
        page: 1,
        limit: total,
        total,
        totalPages: 1,
        hasNext: false,
        hasPrev: false,
      },
      pendingPartialTotal,
    };
  }

  const totalPages = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;
  const pageData = matched
    .slice(start, start + limit)
    .map((row) => row.invoice);

  return {
    success: true,
    data: pageData,
    pagination: {
      page: safePage,
      limit,
      total,
      totalPages,
      hasNext: safePage < totalPages,
      hasPrev: safePage > 1,
    },
    pendingPartialTotal,
  };
}
