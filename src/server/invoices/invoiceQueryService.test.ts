/** @jest-environment node */
import { connectToMongoDB } from '@/app/libs/connectToMongoDB';
import { requireAdminSession } from '@/lib/auth';
import { queryInvoicesPaginated } from './invoiceQueryService';

jest.mock('@/app/libs/connectToMongoDB', () => ({
  connectToMongoDB: jest.fn(),
}));
jest.mock('@/lib/auth', () => ({
  requireAdminSession: jest.fn(),
}));

const mockConnect = connectToMongoDB as jest.Mock;
const mockRequireAdminSession = requireAdminSession as jest.Mock;

function createDatabase(docs: any[], total = docs.length) {
  const cursor = {
    sort: jest.fn(),
    skip: jest.fn(),
    limit: jest.fn(),
    toArray: jest.fn().mockResolvedValue(docs),
  };
  cursor.sort.mockReturnValue(cursor);
  cursor.skip.mockReturnValue(cursor);
  cursor.limit.mockReturnValue(cursor);

  const collection = {
    countDocuments: jest.fn().mockResolvedValue(total),
    find: jest.fn().mockReturnValue(cursor),
  };
  mockConnect.mockResolvedValue({
    collection: jest.fn().mockReturnValue(collection),
  });

  return { collection, cursor };
}

describe('queryInvoicesPaginated', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequireAdminSession.mockResolvedValue({});
  });

  it('authenticates, filters, sorts, and applies Mongo pagination', async () => {
    const { collection, cursor } = createDatabase(
      [{ _id: 'invoice-3', invoiceNo: '00000003' }],
      5
    );

    const result = await queryInvoicesPaginated({
      page: 2,
      limit: 2,
      customer: 'Ali.*',
      status: 'active',
      search: 'N70',
      sortBy: 'invoiceNo',
      sortDir: 'asc',
    });

    expect(mockRequireAdminSession).toHaveBeenCalledTimes(1);
    expect(collection.find).toHaveBeenCalledWith({
      $and: expect.arrayContaining([
        { customerName: { $regex: 'Ali\\.\\*', $options: 'i' } },
        { status: 'active' },
        {
          $or: expect.arrayContaining([
            { invoiceNo: { $regex: 'N70', $options: 'i' } },
          ]),
        },
      ]),
    });
    expect(cursor.sort).toHaveBeenCalledWith({ invoiceNo: 1, createdDate: -1 });
    expect(cursor.skip).toHaveBeenCalledWith(2);
    expect(cursor.limit).toHaveBeenCalledWith(2);
    expect(result.pagination).toMatchObject({
      page: 2,
      limit: 2,
      total: 5,
      totalPages: 3,
      hasNext: true,
      hasPrev: true,
    });
    expect(result.data[0].id).toBe('invoice-3');
  });

  it('clamps computed-filter pages and totals matching pending balances', async () => {
    const docs = [1, 2, 3].map((number) => ({
      _id: `invoice-${number}`,
      invoiceNo: `0000000${number}`,
      totalAmount: number * 1000,
      receivedAmount: 0,
      status: 'active',
    }));
    const { cursor } = createDatabase(docs);

    const result = await queryInvoicesPaginated({
      page: 99,
      limit: 1,
      paymentStatus: 'pending',
    });

    expect(cursor.limit).toHaveBeenCalledWith(50_001);
    expect(result.data.map((invoice) => invoice.invoiceNo)).toEqual([
      '00000003',
    ]);
    expect(result.pendingPartialTotal).toBe(6000);
    expect(result.pagination).toMatchObject({
      page: 3,
      total: 3,
      totalPages: 3,
      hasNext: false,
      hasPrev: true,
    });
  });

  it('sorts computed payment statuses in ascending order', async () => {
    const { cursor } = createDatabase([
      {
        _id: 'paid',
        invoiceNo: '00000003',
        totalAmount: 100,
        receivedAmount: 100,
      },
      {
        _id: 'partial',
        invoiceNo: '00000002',
        totalAmount: 100,
        receivedAmount: 50,
      },
      {
        _id: 'pending',
        invoiceNo: '00000001',
        totalAmount: 100,
        receivedAmount: 0,
      },
    ]);

    const result = await queryInvoicesPaginated({
      sortBy: 'paymentStatus',
      sortDir: 'asc',
    });

    expect(cursor.skip).not.toHaveBeenCalled();
    expect(result.data.map((invoice) => invoice.id)).toEqual([
      'pending',
      'partial',
      'paid',
    ]);
  });

  it('does not connect to MongoDB when admin authentication fails', async () => {
    mockRequireAdminSession.mockRejectedValue(new Error('Unauthorized'));

    await expect(queryInvoicesPaginated({ page: 1 })).rejects.toThrow(
      'Unauthorized'
    );
    expect(mockConnect).not.toHaveBeenCalled();
  });
});
