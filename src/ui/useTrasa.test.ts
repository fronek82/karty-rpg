import { describe, expect, it } from 'vitest';
import { dekodujCzescTrasy } from './useTrasa';

describe('dekodujCzescTrasy', () => {
  it('dekoduje poprawny zapis %XX', () => {
    expect(dekodujCzescTrasy('Moja%20karta%20%C5%81')).toBe('Moja karta Ł');
  });

  it('błędny zapis (np. ręcznie wpisany adres) zostawia bez zmian zamiast rzucać', () => {
    expect(dekodujCzescTrasy('%E0')).toBe('%E0');
    expect(dekodujCzescTrasy('abc%')).toBe('abc%');
  });
});
