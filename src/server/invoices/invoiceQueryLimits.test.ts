import {
  assertInvoiceQueryWithinLimit,
  InvoiceQueryLimitError,
  MAX_COMPUTED_INVOICE_ROWS,
} from './invoiceQueryLimits';

describe('invoice query processing limit', () => {
  it('allows results at the limit', () => {
    expect(() =>
      assertInvoiceQueryWithinLimit(MAX_COMPUTED_INVOICE_ROWS)
    ).not.toThrow();
  });

  it('rejects results above the limit instead of silently truncating', () => {
    expect(() =>
      assertInvoiceQueryWithinLimit(MAX_COMPUTED_INVOICE_ROWS + 1)
    ).toThrow(InvoiceQueryLimitError);
  });
});
