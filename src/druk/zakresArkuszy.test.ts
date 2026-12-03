import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Arkusz } from '../model/arkusz';
import type { Rewers, Szablon, Talia } from '../model/szablon';
import { scenyZadaniaPdf } from './budowaPdf';
import { indeksyKartekWZakresie, normalizujZakresArkuszy, stronyZZakresu } from './zakresArkuszy';

describe('stronyZZakresu', () => {
  const jedno = ['S1', 'S2', 'S3', 'S4'];
  const dwu = ['P1', 'T1', 'P2', 'T2', 'P3', 'T3', 'P4', 'T4'];

  it('bez zakresu (undefined) zwraca wszystkie strony', () => {
    expect(stronyZZakresu(jedno, undefined, 1)).toEqual(jedno);
    expect(stronyZZakresu(dwu, undefined, 2)).toEqual(dwu);
  });

  it('obsługuje zakres 1–1 i ostatni arkusz (jednostronny i dwustronny)', () => {
    expect(stronyZZakresu(jedno, { od: 1, do: 1 }, 1)).toEqual(['S1']);
    expect(stronyZZakresu(jedno, { od: 4, do: 4 }, 1)).toEqual(['S4']);
    expect(stronyZZakresu(dwu, { od: 1, do: 1 }, 2)).toEqual(['P1', 'T1']);
    expect(stronyZZakresu(dwu, { od: 2, do: 3 }, 2)).toEqual(['P2', 'T2', 'P3', 'T3']);
    expect(stronyZZakresu(dwu, { od: 4, do: 4 }, 2)).toEqual(['P4', 'T4']);
  });

  it('przycina zakres częściowo poza liczbą arkuszy (np. 3–99 oraz 0–2 przy 4)', () => {
    expect(stronyZZakresu(jedno, { od: 3, do: 99 }, 1)).toEqual(['S3', 'S4']);
    expect(stronyZZakresu(jedno, { od: 0, do: 2 }, 1)).toEqual(['S1', 'S2']);
    expect(stronyZZakresu(dwu, { od: 3, do: 99 }, 2)).toEqual(['P3', 'T3', 'P4', 'T4']);
    expect(normalizujZakresArkuszy({ od: 3, do: 99 }, 4)).toEqual({ od: 3, do: 4 });
  });

  it('zwraca pustą listę dla zakresu całkowicie poza (10–12 przy 4, -2–0) oraz dla od > do', () => {
    expect(stronyZZakresu(jedno, { od: 10, do: 12 }, 1)).toEqual([]);
    expect(stronyZZakresu(dwu, { od: 10, do: 12 }, 2)).toEqual([]);
    expect(stronyZZakresu(jedno, { od: -2, do: 0 }, 1)).toEqual([]);
    expect(stronyZZakresu(jedno, { od: 3, do: 2 }, 1)).toEqual([]);
    expect(stronyZZakresu(dwu, { od: 4, do: 1 }, 2)).toEqual([]);
    expect(stronyZZakresu([], { od: 1, do: 1 }, 1)).toEqual([]);
  });
});

describe('indeksyKartekWZakresie', () => {
  it('bez zakresu zwraca wszystkie indeksy kartek', () => {
    expect(indeksyKartekWZakresie([3, 1, 2], undefined)).toEqual([0, 1, 2]);
    expect(indeksyKartekWZakresie([], undefined)).toEqual([]);
  });

  it('wybiera wyłącznie kartki przecinające zakres przy ciągłej numeracji arkuszy', () => {
    // Kartka 0: arkusze 1–3, kartka 1: arkusz 4, kartka 2: arkusze 5–6.
    const strony = [3, 1, 2];
    expect(indeksyKartekWZakresie(strony, { od: 1, do: 1 })).toEqual([0]);
    expect(indeksyKartekWZakresie(strony, { od: 1, do: 3 })).toEqual([0]);
    expect(indeksyKartekWZakresie(strony, { od: 3, do: 4 })).toEqual([0, 1]);
    expect(indeksyKartekWZakresie(strony, { od: 4, do: 4 })).toEqual([1]);
    expect(indeksyKartekWZakresie(strony, { od: 4, do: 5 })).toEqual([1, 2]);
    expect(indeksyKartekWZakresie(strony, { od: 5, do: 6 })).toEqual([2]);
    expect(indeksyKartekWZakresie(strony, { od: 6, do: 99 })).toEqual([2]);
    expect(indeksyKartekWZakresie(strony, { od: 0, do: 2 })).toEqual([0]);
  });

  it('pomija kartki z zerową liczbą stron i obsługuje zakresy puste / poza zakresem', () => {
    expect(indeksyKartekWZakresie([2, 0, 2], { od: 2, do: 3 })).toEqual([0, 2]);
    expect(indeksyKartekWZakresie([2, 0, 2], { od: 3, do: 3 })).toEqual([2]);
    expect(indeksyKartekWZakresie([3, 1, 2], { od: 7, do: 9 })).toEqual([]);
    expect(indeksyKartekWZakresie([3, 1, 2], { od: 4, do: 2 })).toEqual([]);
    expect(indeksyKartekWZakresie([3, 1, 2], { od: -2, do: 0 })).toEqual([]);
    expect(indeksyKartekWZakresie([], { od: 1, do: 1 })).toEqual([]);
  });
});

describe('scenyZadaniaPdf – zakresArkuszy', () => {
  const czPlik = new Uint8Array(readFileSync('public/czcionki/EBGaramond-Regular.ttf'));
  const szablon: Szablon = {
    id: 's1',
    nazwa: 'Karta',
    rozmiar: { tryb: 'mm', szerokosc: 63, wysokosc: 88 },
    korzen: {
      id: 'k',
      typ: 'kolumna',
      dzieci: [
        {
          id: 'p1',
          typ: 'tekst',
          klucz: 'nazwa',
          styl: { czcionka: 'tytul', rozmiar: 4, kolor: '#000000' },
        },
      ],
    },
  };
  const rewers: Rewers = {
    id: 'r1',
    nazwa: 'Tył',
    rozmiar: { tryb: 'mm', szerokosc: 63, wysokosc: 88 },
    tlo: '#eeeeee',
    korzen: { id: 'rk', typ: 'swobodny', dzieci: [] },
  };
  const arkusz = (id: string, taliaId: string, dwustronny: boolean): Arkusz => ({
    id,
    nazwa: id,
    taliaId,
    ustawienia: {
      papier: 'A4',
      orientacja: 'pionowa',
      marginesy: { gora: 10, prawo: 10, dol: 10, lewo: 10 },
      linie: { grubosc: 0.2, kolor: '#000000', kreska: 2, przerwa: 2 },
      slot: { szerokosc: 63, wysokosc: 88 },
      ...(dwustronny ? { dwustronny: { wlaczony: true, krawedz: 'dluga' as const } } : {}),
    },
  });
  const talia = (id: string, ile: number, zRewersem: boolean): Talia => ({
    id,
    nazwa: id,
    ...(zRewersem ? { rewersId: 'r1' } : {}),
    karty: [{ id: `k-${id}`, szablonId: 's1', dane: { nazwa: id }, ilosc: ile }],
  });

  const baza = (dwustronny: boolean) => ({
    tytul: 'Test zakresu',
    // A4 pionowo mieści 3×3 = 9 kart na arkusz: 20 kart w t1 (3 arkusze) + 2 w t2 (1 arkusz) = 4 arkusze.
    arkusze: [arkusz('a1', 't1', dwustronny), arkusz('a2', 't2', dwustronny)],
    talie: [talia('t1', 20, dwustronny), talia('t2', 2, dwustronny)],
    szablony: [szablon],
    rewersy: [rewers],
    czcionki: [{ id: 'c1', rodzina: 'EB Garamond', wariant: 'normalny' as const, dane: czPlik }],
    role: { tytul: 'EB Garamond', tresc: 'EB Garamond' },
    obrazy: [],
  });

  it('przycina strony jednostronnego i dwustronnego PDF z ciągłą numeracją przez arkusze', () => {
    const wszystkieJedno = scenyZadaniaPdf(baza(false));
    expect(wszystkieJedno).toHaveLength(4);
    expect(scenyZadaniaPdf({ ...baza(false), zakresArkuszy: { od: 1, do: 1 } })).toHaveLength(1);
    expect(scenyZadaniaPdf({ ...baza(false), zakresArkuszy: { od: 2, do: 4 } })).toHaveLength(3);
    expect(scenyZadaniaPdf({ ...baza(false), zakresArkuszy: { od: 10, do: 12 } })).toHaveLength(0);

    const wszystkieDwu = scenyZadaniaPdf(baza(true));
    expect(wszystkieDwu).toHaveLength(8);
    expect(scenyZadaniaPdf({ ...baza(true), zakresArkuszy: { od: 1, do: 1 } })).toHaveLength(2);
    expect(scenyZadaniaPdf({ ...baza(true), zakresArkuszy: { od: 3, do: 4 } })).toHaveLength(4);
  });

  it('nie stosuje zakresu do wydruków testowych (testowy i testowyDwustronny)', () => {
    expect(
      scenyZadaniaPdf({ ...baza(false), testowy: 'a1', zakresArkuszy: { od: 9, do: 10 } }),
    ).toHaveLength(1);
    expect(
      scenyZadaniaPdf({
        ...baza(true),
        testowyDwustronny: 'a1',
        zakresArkuszy: { od: 9, do: 10 },
      }),
    ).toHaveLength(2);
  });
});
