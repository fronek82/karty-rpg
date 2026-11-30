import { describe, expect, it } from 'vitest';
import { liczba } from './liczby';

describe('liczba', () => {
  it('zaokrągla bez zbędnych zer, bez „-0”', () => {
    expect(liczba(1.23456)).toBe('1.235');
    expect(liczba(2.5, 0)).toBe('3');
    expect(liczba(-0.0001)).toBe('0');
  });
  it('NaN i nieskończoność → „0” (audyt C3)', () => {
    expect(liczba(NaN)).toBe('0');
    expect(liczba(Infinity)).toBe('0');
  });
});
