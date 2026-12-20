import { buildCsvContent, escapeCsvCell, formatCsvDate } from './csvExport';

describe('csvExport', () => {
  it('escapes commas, quotes, and newlines per RFC 4180', () => {
    expect(escapeCsvCell('Ali, Khan')).toBe('"Ali, Khan"');
    expect(escapeCsvCell('Battery "Pro"')).toBe('"Battery ""Pro"""');
    expect(escapeCsvCell('Line 1\nLine 2')).toBe('"Line 1\nLine 2"');
  });

  it('neutralizes spreadsheet formula injection while allowing negative numbers', () => {
    expect(escapeCsvCell('=SUM(A1:A10)')).toBe("'=SUM(A1:A10)");
    expect(escapeCsvCell('+cmd|calc')).toBe("'+cmd|calc");
    expect(escapeCsvCell('@evil()')).toBe("'@evil()");
    expect(escapeCsvCell('-2+3')).toBe("'-2+3");
    expect(escapeCsvCell(-250)).toBe('-250');
    expect(escapeCsvCell('-42.5')).toBe('-42.5');
  });

  it('handles null and undefined cleanly', () => {
    expect(escapeCsvCell(null)).toBe('');
    expect(escapeCsvCell(undefined)).toBe('');
  });

  it('prepends UTF-8 BOM and builds CRLF-delimited CSV rows', () => {
    const csv = buildCsvContent(
      [
        { name: 'Farhan', amount: 13000 },
        { name: 'Ali, Jr.', amount: 7500 },
      ],
      [
        { header: 'Customer', accessor: (r) => r.name },
        { header: 'Amount', accessor: (r) => r.amount },
      ]
    );

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toBe(
      '\uFEFFCustomer,Amount\r\nFarhan,13000\r\n"Ali, Jr.",7500'
    );
  });

  it('formats dates as YYYY-MM-DD', () => {
    expect(formatCsvDate(new Date(2026, 11, 20))).toBe('2026-12-20');
    expect(formatCsvDate('')).toBe('');
    expect(formatCsvDate('not-a-date')).toBe('');
  });
});
