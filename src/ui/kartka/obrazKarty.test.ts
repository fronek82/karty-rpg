import { describe, expect, it } from 'vitest';
import type { OpisZasobu } from '../../model/projekt';
import { obrazOTychSamychBajtach, skalaZKolka, uprosc } from './obrazKarty';

const obraz = (id: string): OpisZasobu =>
  ({ id, rodzaj: 'obraz', nazwa: `${id}.png`, szerokosc: 2, wysokosc: 2 }) as OpisZasobu;

describe('obrazOTychSamychBajtach', () => {
  const zasoby = [obraz('a'), obraz('b')];
  const dane = new Map([
    ['a', new Uint8Array([1, 2, 3])],
    ['b', new Uint8Array([4, 5, 6])],
  ]);

  it('zwraca id obrazu o identycznych bajtach', () => {
    expect(obrazOTychSamychBajtach(zasoby, dane, new Uint8Array([4, 5, 6]))).toBe('b');
  });

  it('inna treść, inna długość albo brak bajtów – brak dopasowania', () => {
    expect(obrazOTychSamychBajtach(zasoby, dane, new Uint8Array([4, 5, 7]))).toBeUndefined();
    expect(obrazOTychSamychBajtach(zasoby, dane, new Uint8Array([4, 5]))).toBeUndefined();
    expect(obrazOTychSamychBajtach([obraz('c')], dane, new Uint8Array([1, 2, 3]))).toBeUndefined();
  });

  it('pomija zasoby niebędące obrazami', () => {
    const czcionka = { id: 'a', rodzaj: 'czcionka' } as OpisZasobu;
    expect(obrazOTychSamychBajtach([czcionka], dane, new Uint8Array([1, 2, 3]))).toBeUndefined();
  });
});

describe('uprosc i skalaZKolka', () => {
  it('uprosc usuwa wartości domyślne', () => {
    expect(uprosc({ skala: 1, przesuniecie: { x: 0, y: 0 }, obrot: 0 })).toEqual({});
    expect(uprosc({ skala: 2, obrot: 15 })).toEqual({ skala: 2, obrot: 15 });
  });

  it('skalaZKolka zmniejsza przy obrocie w dół i trzyma granice', () => {
    expect(skalaZKolka(1, 100)).toBeLessThan(1);
    expect(skalaZKolka(1, -100)).toBeGreaterThan(1);
    expect(skalaZKolka(0.05, 10000)).toBe(0.05);
  });
});
