export interface CsvColumn<T> {
  header: string;
  accessor: (row: T) => string | number | boolean | null | undefined;
}

const FORMULA_TRIGGER_RE = /^[=+\-@\t\r]/;
const PLAIN_NUMBER_RE = /^-?\d+(\.\d+)?$/;

export function escapeCsvCell(
  raw: string | number | boolean | null | undefined
): string {
  if (raw === null || raw === undefined) return '';

  let str = String(raw);

  // Neutralize spreadsheet formula injection while keeping ordinary negative numbers intact
  if (FORMULA_TRIGGER_RE.test(str) && !PLAIN_NUMBER_RE.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

export function buildCsvContent<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const headerLine = columns.map((col) => escapeCsvCell(col.header)).join(',');

  const dataLines = rows.map((row) =>
    columns.map((col) => escapeCsvCell(col.accessor(row))).join(',')
  );

  // UTF-8 BOM ensures Excel preserves UTF-8 characters cleanly
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
}

export function formatCsvDate(value: string | Date | null | undefined): string {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function downloadCsv<T>(
  filename: string,
  rows: T[],
  columns: CsvColumn<T>[]
): void {
  if (typeof window === 'undefined') return;

  const csv = buildCsvContent(rows, columns);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const safeName = filename.toLowerCase().endsWith('.csv')
    ? filename
    : `${filename}.csv`;

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', safeName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
