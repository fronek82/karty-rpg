import { describe, expect, it } from 'vitest';
import type { Talia } from '../model/szablon';
import { liczbaKopii, talieBezPominietych } from './pominieteKarty';

const talia = (id: string, karty: [string, number][]): Talia =>
  ({
    id,
    nazwa: id,
    karty: karty.map(([kid, ilosc]) => ({ id: kid, szablonId: 's', dane: {}, ilosc })),
  }) as unknown as Talia;

describe('talieBezPominietych', () => {
  const talie = [
    talia('a', [
      ['k1', 2],
      ['k2', 1],
    ]),
    talia('b', [['k3', 3]]),
  ];

  it('bez odznaczonych zwraca te same talie', () => {
    expect(talieBezPominietych(talie, new Set())).toBe(talie);
  });

  it('usuwa odznaczone karty ze wszystkich talii, bez zmiany oryginału', () => {
    const wynik = talieBezPominietych(talie, new Set(['k2', 'k3']));
    expect(wynik.map((tl) => tl.karty.map((k) => k.id))).toEqual([['k1'], []]);
    expect(talie[0]!.karty).toHaveLength(2);
    expect(liczbaKopii(wynik)).toBe(2);
  });

  it('wszystkie odznaczone – zero kopii do druku', () => {
    expect(liczbaKopii(talieBezPominietych(talie, new Set(['k1', 'k2', 'k3'])))).toBe(0);
  });
});
