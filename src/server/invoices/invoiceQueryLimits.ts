export const MAX_COMPUTED_INVOICE_ROWS = 50_000;

export class InvoiceQueryLimitError extends Error {
  readonly code = 'INVOICE_QUERY_LIMIT';

  constructor() {
    super(
      `Invoice query exceeds the ${MAX_COMPUTED_INVOICE_ROWS.toLocaleString()}-record processing limit. Add filters and try again.`
    );
    this.name = 'InvoiceQueryLimitError';
  }
}

export function assertInvoiceQueryWithinLimit(rowCount: number): void {
  if (rowCount > MAX_COMPUTED_INVOICE_ROWS) {
    throw new InvoiceQueryLimitError();
  }
}
