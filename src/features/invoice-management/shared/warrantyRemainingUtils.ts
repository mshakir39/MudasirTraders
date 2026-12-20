import { Invoice, InvoiceProduct } from '@/entities/invoice';

export type WarrantyStatus =
  | 'active'
  | 'expiring_soon'
  | 'expired'
  | 'none'
  | 'voided';

export interface ProductWarrantyInfo {
  productName: string;
  warrantyCode?: string;
  endDate: Date;
  endDateLabel: string;
  daysRemaining: number;
  remainingLabel: string;
  status: 'active' | 'expiring_soon' | 'expired';
}

export interface InvoiceWarrantySummary {
  status: WarrantyStatus;
  primaryLabel: string;
  secondaryLabel?: string;
  tooltip: string;
  /** Numeric days remaining for sorting; undefined for no-warranty/voided so they sort last. */
  sortDays: number | undefined;
  items: ProductWarrantyInfo[];
}

const MS_PER_DAY = 1000 * 60 * 60 * 24;
export const EXPIRING_SOON_DAYS = 30;

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const NO_WARRANTY_CODES = new Set(['no warranty', 'none', 'n/a', 'na', '-']);

export function parseCalendarDate(
  value: string | Date | null | undefined
): Date | null {
  if (!value) return null;

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }

  const trimmed = String(value).trim();
  if (!trimmed) return null;

  const isoDateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoDateOnly) {
    const year = Number(isoDateOnly[1]);
    const month = Number(isoDateOnly[2]) - 1;
    const day = Number(isoDateOnly[3]);
    const candidate = new Date(year, month, day);
    if (
      candidate.getFullYear() === year &&
      candidate.getMonth() === month &&
      candidate.getDate() === day
    ) {
      return candidate;
    }
    return null;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

export function addCalendarMonths(startDate: Date, months: number): Date {
  const targetYear = startDate.getFullYear();
  const targetMonth = startDate.getMonth() + months;
  const day = startDate.getDate();
  const lastDayOfTargetMonth = new Date(
    targetYear,
    targetMonth + 1,
    0
  ).getDate();
  return new Date(
    targetYear,
    targetMonth,
    Math.min(day, lastDayOfTargetMonth)
  );
}

export function formatShortDate(date: Date): string {
  return `${date.getDate()} ${MONTH_SHORT_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatRemainingDuration(
  today: Date,
  endDate: Date,
  daysRemaining: number
): string {
  if (daysRemaining < 0) return 'Expired';
  if (daysRemaining === 0) return 'Expires today';
  if (daysRemaining < 30) return `${daysRemaining}d left`;

  let months =
    (endDate.getFullYear() - today.getFullYear()) * 12 +
    (endDate.getMonth() - today.getMonth());
  let anchor = addCalendarMonths(today, months);

  if (anchor.getTime() > endDate.getTime()) {
    months -= 1;
    anchor = addCalendarMonths(today, months);
  }

  const remainingDays = Math.round(
    (endDate.getTime() - anchor.getTime()) / MS_PER_DAY
  );

  if (months <= 0) {
    return `${daysRemaining}d left`;
  }
  if (remainingDays <= 0) {
    return `${months}m left`;
  }
  return `${months}m ${remainingDays}d left`;
}

export function getProductWarrantyEndDate(
  product: Partial<InvoiceProduct> & { warrantyEndDate?: string },
  fallbackStartDate?: string | Date
): Date | null {
  if (
    product.noWarranty ||
    product.isChargingService ||
    product.isScrapBattery
  ) {
    return null;
  }

  const normalizedCode = (product.warrentyCode || '').trim().toLowerCase();
  if (normalizedCode && NO_WARRANTY_CODES.has(normalizedCode)) {
    return null;
  }

  // Prefer explicit end date (supporting both historical spelling variants)
  const explicitEndDate = parseCalendarDate(
    product.warrentyEndDate || product.warrantyEndDate
  );
  if (explicitEndDate) {
    return explicitEndDate;
  }

  const durationMonths = parseInt(String(product.warrentyDuration ?? ''), 10);
  if (Number.isNaN(durationMonths) || durationMonths <= 0) {
    return null;
  }

  const startDate =
    parseCalendarDate(product.warrentyStartDate) ||
    parseCalendarDate(fallbackStartDate);
  if (!startDate) {
    return null;
  }

  return addCalendarMonths(startDate, durationMonths);
}

export function getInvoiceWarrantySummary(
  invoice: Pick<
    Invoice,
    'products' | 'status' | 'createdDate' | 'customDate' | 'useCustomDate'
  >,
  now: Date = new Date()
): InvoiceWarrantySummary {
  if (invoice.status === 'voided' || invoice.status === 'deleted') {
    return {
      status: 'voided',
      primaryLabel: '—',
      tooltip: `Invoice is ${invoice.status}`,
      sortDays: undefined,
      items: [],
    };
  }

  const products = Array.isArray(invoice.products) ? invoice.products : [];
  if (products.length === 0) {
    return {
      status: 'none',
      primaryLabel: 'No Warranty',
      tooltip: 'No products on this invoice',
      sortDays: undefined,
      items: [],
    };
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const fallbackStartDate =
    invoice.useCustomDate && invoice.customDate
      ? invoice.customDate
      : invoice.createdDate;

  const items: ProductWarrantyInfo[] = [];

  for (const product of products) {
    const endDate = getProductWarrantyEndDate(product, fallbackStartDate);
    if (!endDate) continue;

    const daysRemaining = Math.round(
      (endDate.getTime() - today.getTime()) / MS_PER_DAY
    );
    const status: ProductWarrantyInfo['status'] =
      daysRemaining < 0
        ? 'expired'
        : daysRemaining <= EXPIRING_SOON_DAYS
          ? 'expiring_soon'
          : 'active';

    const labelParts = [product.brandName, product.series]
      .map((part) => part?.trim())
      .filter(Boolean);
    const productName = labelParts.join(' ') || 'Product';
    const warrantyCode = product.warrentyCode?.trim() || undefined;

    items.push({
      productName,
      warrantyCode,
      endDate,
      endDateLabel: formatShortDate(endDate),
      daysRemaining,
      remainingLabel: formatRemainingDuration(today, endDate, daysRemaining),
      status,
    });
  }

  if (items.length === 0) {
    return {
      status: 'none',
      primaryLabel: 'No Warranty',
      tooltip: 'No warranty on this invoice',
      sortDays: undefined,
      items: [],
    };
  }

  const tooltip = items
    .map((item) => {
      const codePart = item.warrantyCode ? ` (${item.warrantyCode})` : '';
      const endVerb = item.status === 'expired' ? 'Ended' : 'Ends';
      return `${item.productName}${codePart}: ${item.remainingLabel} • ${endVerb} ${item.endDateLabel}`;
    })
    .join('\n');

  const allSameDay = items.every(
    (item) => item.daysRemaining === items[0].daysRemaining
  );

  if (allSameDay) {
    const primary = items[0];
    return {
      status: primary.status,
      primaryLabel: primary.remainingLabel,
      secondaryLabel: `${primary.status === 'expired' ? 'Ended' : 'Ends'} ${primary.endDateLabel}`,
      tooltip,
      sortDays: primary.daysRemaining,
      items,
    };
  }

  const activeItems = items
    .filter((item) => item.daysRemaining >= 0)
    .sort((a, b) => a.daysRemaining - b.daysRemaining);

  if (activeItems.length > 0) {
    const soonest = activeItems[0];
    const longest = activeItems[activeItems.length - 1];
    const secondaryLabel =
      activeItems.length < items.length
        ? `${activeItems.length}/${items.length} active`
        : `Up to ${longest.remainingLabel}`;

    return {
      status: soonest.status,
      primaryLabel: soonest.remainingLabel,
      secondaryLabel,
      tooltip,
      sortDays: soonest.daysRemaining,
      items,
    };
  }

  const mostRecentlyExpired = [...items].sort(
    (a, b) => b.daysRemaining - a.daysRemaining
  )[0];

  return {
    status: 'expired',
    primaryLabel: 'Expired',
    secondaryLabel: `Ended ${mostRecentlyExpired.endDateLabel}`,
    tooltip,
    sortDays: mostRecentlyExpired.daysRemaining,
    items,
  };
}
