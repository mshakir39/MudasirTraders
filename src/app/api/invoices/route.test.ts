/** @jest-environment node */
import { GET } from './route';
import {
  InvoiceQueryLimitError,
  queryInvoicesPaginated,
} from '@/server/invoices/invoiceQueryService';
import { UnauthorizedError } from '@/lib/auth';

jest.mock('@/actions/invoiceActions', () => ({
  getInvoices: jest.fn(),
  getInvoicesPaginated: jest.fn(),
  createInvoice: jest.fn(),
  updateInvoice: jest.fn(),
  deleteInvoice: jest.fn(),
  getInvoiceById: jest.fn(),
  getInvoicesByCustomer: jest.fn(),
  getInvoicesByDateRange: jest.fn(),
  updateInvoicePaymentStatus: jest.fn(),
  getCustomerPendingInvoices: jest.fn(),
  createConsolidatedInvoice: jest.fn(),
  getInvoiceTransferChain: jest.fn(),
  generateInvoiceNumber: jest.fn(),
}));
jest.mock('@/server/invoices/invoiceQueryService', () => ({
  getInvoiceFilterMetadata: jest.fn(),
  InvoiceQueryLimitError: class InvoiceQueryLimitError extends Error {
    code = 'INVOICE_QUERY_LIMIT';

    constructor() {
      super(
        'Invoice query exceeds the 50,000-record processing limit. Add filters and try again.'
      );
      this.name = 'InvoiceQueryLimitError';
    }
  },
  queryInvoicesPaginated: jest.fn(),
}));
jest.mock('@/lib/auth', () => ({
  UnauthorizedError: class UnauthorizedError extends Error {
    constructor() {
      super('Unauthorized');
      this.name = 'UnauthorizedError';
    }
  },
}));

const mockQueryInvoicesPaginated = queryInvoicesPaginated as jest.Mock;

describe('GET /api/invoices', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns 401 when the invoice query requires an admin session', async () => {
    mockQueryInvoicesPaginated.mockRejectedValue(new UnauthorizedError());

    const response = await GET(
      new Request('http://localhost/api/invoices?page=1')
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'Unauthorized' });
  });

  it('returns 422 when a computed invoice query exceeds its processing limit', async () => {
    mockQueryInvoicesPaginated.mockRejectedValue(new InvoiceQueryLimitError());

    const response = await GET(
      new Request('http://localhost/api/invoices?export=true')
    );

    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      code: 'INVOICE_QUERY_LIMIT',
      error: expect.stringContaining('Add filters and try again.'),
    });
  });

  it('passes validated pagination and warranty filters to the query service', async () => {
    mockQueryInvoicesPaginated.mockResolvedValue({
      success: true,
      data: [],
      pagination: { page: 2, limit: 20, total: 0, totalPages: 1 },
      pendingPartialTotal: 0,
    });

    const response = await GET(
      new Request(
        'http://localhost/api/invoices?page=2&limit=20&warrantyStatus=unknown&sortDir=asc&search=N70'
      )
    );

    expect(response.status).toBe(200);
    expect(mockQueryInvoicesPaginated).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 2,
        limit: 20,
        warrantyStatus: 'all',
        sortDir: 'asc',
        search: 'N70',
        exportAll: false,
      })
    );
  });
});
