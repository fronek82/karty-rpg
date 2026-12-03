import { afterEach, describe, expect, it } from 'vitest';
import { ustawJezyk } from '../../../i18n';
import { formatujPodsumowanieDruku } from './useDaneDruku';

afterEach(() => {
  ustawJezyk('pl');
});

describe('formatujPodsumowanieDruku', () => {
  it('używa poprawnych polskich form liczby mnogiej dla 1, 3 i 5 kart oraz arkuszy', () => {
    expect(
      formatujPodsumowanieDruku({
        liczbaKart: 1,
        liczbaArkuszy: 1,
        liczbaStronPdf: 1,
        dwustronny: false,
        formaty: ['A4'],
      }),
    ).toBe('1 karta (z kopiami) = 1 arkusz A4');

    expect(
      formatujPodsumowanieDruku({
        liczbaKart: 3,
        liczbaArkuszy: 2,
        liczbaStronPdf: 2,
        dwustronny: false,
        formaty: ['A4'],
      }),
    ).toBe('3 karty (z kopiami) = 2 arkusze A4');

    expect(
      formatujPodsumowanieDruku({
        liczbaKart: 5,
        liczbaArkuszy: 5,
        liczbaStronPdf: 5,
        dwustronny: false,
        formaty: ['A4'],
      }),
    ).toBe('5 kart (z kopiami) = 5 arkuszy A4');
  });

  it('formatuje formy mnogie stron PDF przy druku dwustronnym oraz wersję angielską', () => {
    expect(
      formatujPodsumowanieDruku({
        liczbaKart: 3,
        liczbaArkuszy: 1,
        liczbaStronPdf: 2,
        dwustronny: true,
        formaty: ['A4'],
        naStrone: 9,
      }),
    ).toBe('3 karty (z kopiami) = 1 arkusz A4 · 2 strony · 9 na stronę');

    expect(
      formatujPodsumowanieDruku({
        liczbaKart: 20,
        liczbaArkuszy: 3,
        liczbaStronPdf: 6,
        dwustronny: true,
        formaty: ['A4'],
      }),
    ).toBe('20 kart (z kopiami) = 3 arkusze A4 · 6 stron');

    ustawJezyk('en');
    expect(
      formatujPodsumowanieDruku({
        liczbaKart: 1,
        liczbaArkuszy: 1,
        liczbaStronPdf: 2,
        dwustronny: true,
        formaty: ['A4'],
      }),
    ).toBe('1 card (with copies) = 1 A4 sheet · 2 pages');
  });

  it('pokazuje dopisek zakresu albo ostrzeżenie, gdy zakres jest poza liczbą arkuszy', () => {
    const dwaArkusze = {
      liczbaKart: 10,
      liczbaArkuszy: 2,
      liczbaStronPdf: 2,
      dwustronny: false,
      formaty: ['A4'],
    };

    expect(formatujPodsumowanieDruku(dwaArkusze, { od: 1, do: 2 })).toBe(
      '10 kart (z kopiami) = 2 arkusze A4 (drukujesz: arkusze 1–2)',
    );
    expect(formatujPodsumowanieDruku(dwaArkusze, { od: 5, do: 8 })).toBe(
      '10 kart (z kopiami) = 2 arkusze A4 · zakres poza liczbą arkuszy (2)',
    );
    expect(formatujPodsumowanieDruku(dwaArkusze, { od: 2, do: 1 })).toBe(
      '10 kart (z kopiami) = 2 arkusze A4 · zakres poza liczbą arkuszy (2)',
    );
  });
});
