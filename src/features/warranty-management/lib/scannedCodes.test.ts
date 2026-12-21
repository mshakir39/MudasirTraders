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
});
