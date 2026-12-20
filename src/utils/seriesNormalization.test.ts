import { describe, expect, it } from '@jest/globals';
import { normalizeSeriesForMatching } from './seriesNormalization';

describe('normalizeSeriesForMatching', () => {
  it('normalizes symbol and pole-label variations identically', () => {
    expect(normalizeSeriesForMatching('MF 70 R/L (Thin/Thick Pole)')).toBe(
      normalizeSeriesForMatching('MF 70 R/L (ThinThick Pole)')
    );
  });

  it('separates letters and digits consistently', () => {
    expect(normalizeSeriesForMatching('NS60')).toBe(
      normalizeSeriesForMatching('NS 60')
    );
    expect(normalizeSeriesForMatching('GL-65+')).toBe(
      normalizeSeriesForMatching('gl 65')
    );
  });

  it('handles empty or whitespace-only values safely', () => {
    expect(normalizeSeriesForMatching('')).toBe('');
    expect(normalizeSeriesForMatching('   ')).toBe('');
  });
});
