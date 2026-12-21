import { getScannedCodes } from './scannedCodes';

describe('scanned warranty codes', () => {
  it('extracts codes without searching the entire card and deduplicates them', () => {
    expect(
      getScannedCodes([
        { text: 'Warranty Code: osk-123456' },
        { text: 'OSK-123456' },
        { text: 'Serial 00880421' },
      ])
    ).toEqual(['OSK-123456', '00880421']);
  });

  it('preserves ambiguous characters and separators rather than inventing a match', () => {
    expect(getScannedCodes([{ text: 'Serial: O01I-23/45' }])).toEqual([
      'O01I-23/45',
    ]);
    expect(getScannedCodes([{ text: 'WARRANTY CARD' }])).toEqual([]);
  });

  it('checks common joined and separated forms of split OCR fragments', () => {
    const codes = getScannedCodes([
      { text: 'Warranty No: Abjasbkjb 987' },
    ]);

    expect(codes.slice(0, 5)).toEqual([
      'ABJASBKJB987',
      'ABJASBKJB 987',
      'ABJASBKJB-987',
      'ABJASBKJB_987',
      'ABJASBKJB/987',
    ]);
    expect(codes).toEqual(
      expect.arrayContaining([
        'ABJASBKJB987',
        'ABJASBKJB 987',
        'ABJASBKJB-987',
        'ABJASBKJB_987',
        'ABJASBKJB/987',
        '987',
      ])
    );
    expect(codes).not.toContain('CODEABJASBKJB987');
  });

  it('does not rewrite codes that already contain explicit separators', () => {
    expect(getScannedCodes([{ text: 'OSK-123456' }])).toEqual(['OSK-123456']);
  });
});
