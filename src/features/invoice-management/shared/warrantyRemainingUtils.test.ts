import {
  addCalendarMonths,
  formatRemainingDuration,
  getInvoiceWarrantySummary,
  parseCalendarDate,
} from './warrantyRemainingUtils';
import { Invoice, InvoiceProduct } from '@/entities/invoice';

const makeProduct = (
  overrides: Partial<InvoiceProduct> = {}
): InvoiceProduct => ({
  brandName: 'OSAKA',
  series: 'P-150',
  quantity: 1,
  productPrice: 12000,
  totalPrice: 12000,
  warrentyCode: 'OSK-123456',
  warrentyStartDate: '2026-06-20',
  warrentyDuration: '6',
  warrentyEndDate: '2026-12-20',
  ...overrides,
});

const makeInvoice = (
  overrides: Partial<Invoice> = {}
): Pick<
  Invoice,
  'products' | 'status' | 'createdDate' | 'customDate' | 'useCustomDate'
> => ({
  status: 'active',
  createdDate: new Date(2026, 5, 20),
  products: [makeProduct()],
  ...overrides,
});

describe('warrantyRemainingUtils', () => {
  const fixedNow = new Date(2026, 11, 20); // 20 Dec 2026

  it('parses YYYY-MM-DD as local calendar date without timezone shift', () => {
    const parsed = parseCalendarDate('2026-12-20');
    expect(parsed).not.toBeNull();
    expect(parsed?.getFullYear()).toBe(2026);
    expect(parsed?.getMonth()).toBe(11);
    expect(parsed?.getDate()).toBe(20);
  });

  it('clamps month-end dates when adding calendar months', () => {
    const jan31 = new Date(2026, 0, 31);
    const result = addCalendarMonths(jan31, 1);
    expect(result.getFullYear()).toBe(2026);
    expect(result.getMonth()).toBe(1);
    expect(result.getDate()).toBe(28);
  });

  it('shows active remaining months and days for a valid warranty', () => {
    const summary = getInvoiceWarrantySummary(
      makeInvoice({
        products: [
          makeProduct({
            warrentyStartDate: '2026-12-19',
            warrentyDuration: '6',
            warrentyEndDate: '2027-06-19',
          }),
        ],
      }),
      fixedNow
    );

    expect(summary.status).toBe('active');
    expect(summary.primaryLabel).toBe('5m 30d left');
    expect(summary.secondaryLabel).toBe('Ends 19 Jun 2027');
    expect(summary.sortDays).toBe(181);
  });

  it('shows exact months without trailing 0d when landing on exact month boundary', () => {
    const summary = getInvoiceWarrantySummary(
      makeInvoice({
        products: [
          makeProduct({
            warrentyStartDate: '2026-12-20',
            warrentyDuration: '6',
            warrentyEndDate: '2027-06-20',
          }),
        ],
      }),
      fixedNow
    );

    expect(summary.status).toBe('active');
    expect(summary.primaryLabel).toBe('6m left');
    expect(summary.secondaryLabel).toBe('Ends 20 Jun 2027');
  });

  it('marks warranties expiring within 30 days as expiring_soon', () => {
    const summary = getInvoiceWarrantySummary(
      makeInvoice({
        products: [
          makeProduct({
            warrentyEndDate: '2027-01-03',
          }),
        ],
      }),
      fixedNow
    );

    expect(summary.status).toBe('expiring_soon');
    expect(summary.primaryLabel).toBe('14d left');
    expect(summary.sortDays).toBe(14);
  });

  it('marks warranty ending today as Expires today and expiring_soon', () => {
    const summary = getInvoiceWarrantySummary(
      makeInvoice({
        products: [
          makeProduct({
            warrentyEndDate: '2026-12-20',
          }),
        ],
      }),
      fixedNow
    );

    expect(summary.status).toBe('expiring_soon');
    expect(summary.primaryLabel).toBe('Expires today');
    expect(summary.sortDays).toBe(0);
  });

  it('marks past warranties as expired with negative sortDays', () => {
    const summary = getInvoiceWarrantySummary(
      makeInvoice({
        products: [
          makeProduct({
            warrentyEndDate: '2026-12-10',
          }),
        ],
      }),
      fixedNow
    );

    expect(summary.status).toBe('expired');
    expect(summary.primaryLabel).toBe('Expired');
    expect(summary.secondaryLabel).toBe('Ended 10 Dec 2026');
    expect(summary.sortDays).toBe(-10);
  });

  it('falls back to warrentyStartDate + warrentyDuration when warrentyEndDate is missing', () => {
    const summary = getInvoiceWarrantySummary(
      makeInvoice({
        products: [
          makeProduct({
            warrentyStartDate: '2026-12-20',
            warrentyDuration: '12',
            warrentyEndDate: '',
          }),
        ],
      }),
      fixedNow
    );

    expect(summary.status).toBe('active');
    expect(summary.primaryLabel).toBe('12m left');
    expect(summary.secondaryLabel).toBe('Ends 20 Dec 2027');
  });

  it('returns No Warranty for charging services, scrap batteries, and noWarranty items', () => {
    const summary = getInvoiceWarrantySummary(
      makeInvoice({
        products: [
          makeProduct({ isChargingService: true }),
          makeProduct({ isScrapBattery: true }),
          makeProduct({ noWarranty: true, warrentyCode: 'No Warranty' }),
        ],
      }),
      fixedNow
    );

    expect(summary.status).toBe('none');
    expect(summary.primaryLabel).toBe('No Warranty');
    expect(summary.sortDays).toBeUndefined();
  });

  it('returns voided summary for voided invoices', () => {
    const summary = getInvoiceWarrantySummary(
      makeInvoice({ status: 'voided' }),
      fixedNow
    );

    expect(summary.status).toBe('voided');
    expect(summary.primaryLabel).toBe('—');
    expect(summary.sortDays).toBeUndefined();
  });

  it('summarizes multi-product invoices with mixed active and expired warranties', () => {
    const summary = getInvoiceWarrantySummary(
      makeInvoice({
        products: [
          makeProduct({
            brandName: 'OSAKA',
            warrentyEndDate: '2026-11-01',
          }),
          makeProduct({
            brandName: 'FUJIKA',
            warrentyEndDate: '2027-06-20',
          }),
        ],
      }),
      fixedNow
    );

    expect(summary.status).toBe('active');
    expect(summary.primaryLabel).toBe('6m left');
    expect(summary.secondaryLabel).toBe('1/2 active');
    expect(summary.items).toHaveLength(2);
    expect(summary.tooltip).toContain('OSAKA P-150');
    expect(summary.tooltip).toContain('FUJIKA P-150');
  });

  it('summarizes multi-product invoices with differing active warranties', () => {
    const summary = getInvoiceWarrantySummary(
      makeInvoice({
        products: [
          makeProduct({
            brandName: 'OSAKA',
            warrentyEndDate: '2027-01-05',
          }),
          makeProduct({
            brandName: 'FUJIKA',
            warrentyEndDate: '2027-06-20',
          }),
        ],
      }),
      fixedNow
    );

    expect(summary.status).toBe('expiring_soon');
    expect(summary.primaryLabel).toBe('16d left');
    expect(summary.secondaryLabel).toBe('Up to 6m left');
    expect(summary.sortDays).toBe(16);
  });

  it('formats 30+ day durations cleanly in formatRemainingDuration', () => {
    expect(
      formatRemainingDuration(
        new Date(2026, 0, 1),
        new Date(2026, 1, 5),
        35
      )
    ).toBe('1m 4d left');
  });
});
