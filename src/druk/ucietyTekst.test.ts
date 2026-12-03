import { describe, expect, it } from 'vitest';
import { kartyZUcietymTekstem } from './ucietyTekst';

describe('kartyZUcietymTekstem', () => {
  it('zwraca pustą listę dla braku wyników, undefined i braku ostrzeżeń o uciętym tekście', () => {
    expect(kartyZUcietymTekstem([])).toEqual([]);
    expect(kartyZUcietymTekstem([undefined, { ostrzezenia: [] }])).toEqual([]);
    expect(
      kartyZUcietymTekstem([
        {
          ostrzezenia: [
            { kartaId: 'k1', komunikat: 'brak-obrazu:ilustracja:img1' },
            { kartaId: 'k2', komunikat: 'karta-w-strefie-przyciecia' },
            { komunikat: 'tytul-nie-miesci-sie' },
            // Ostrzeżenie bez kartaId nie dotyczy konkretnej karty
            { komunikat: 'tekst-nie-miesci-sie:opis' },
          ],
        },
      ]),
    ).toEqual([]);
  });

  it('zbiera unikalne pary { kartaId, tyl } dla kodu tekst-nie-miesci-sie w kolejności wystąpienia', () => {
    const wynik = kartyZUcietymTekstem([
      {
        ostrzezenia: [
          { kartaId: 'k2', komunikat: 'tekst-nie-miesci-sie:opis' },
          { kartaId: 'k1', komunikat: 'brak-obrazu:art' },
          { kartaId: 'k2', komunikat: 'tekst-nie-miesci-sie:tytul:szczegol' },
          { kartaId: 'k3', komunikat: 'tekst-nie-miesci-sie' },
        ],
      },
      undefined,
      {
        ostrzezenia: [
          { kartaId: 'k3', komunikat: 'tekst-nie-miesci-sie:uwagi' },
          { kartaId: 'k4', komunikat: 'tekst-nie-miesci-sie:efekt' },
        ],
      },
    ]);

    expect(wynik).toEqual([
      { kartaId: 'k2', tyl: false },
      { kartaId: 'k3', tyl: false },
      { kartaId: 'k4', tyl: false },
    ]);
  });

  it('odróżnia ostrzeżenia z przodu i z tyłu (tyl: true) oraz deduplikuje każdą stronę osobno', () => {
    const wynik = kartyZUcietymTekstem([
      {
        ostrzezenia: [
          { kartaId: 'k1', komunikat: 'tekst-nie-miesci-sie:opis' },
          { kartaId: 'k1', komunikat: 'tekst-nie-miesci-sie:stopka', tyl: true },
          { kartaId: 'k1', komunikat: 'tekst-nie-miesci-sie:inny', tyl: true },
          { kartaId: 'k2', komunikat: 'tekst-nie-miesci-sie:tytul', tyl: true },
        ],
      },
    ]);

    expect(wynik).toEqual([
      { kartaId: 'k1', tyl: false },
      { kartaId: 'k1', tyl: true },
      { kartaId: 'k2', tyl: true },
    ]);
  });

  it('nie rozpoznaje innych kodów zaczynających się podobnie bez dwukropka', () => {
    expect(
      kartyZUcietymTekstem([
        {
          ostrzezenia: [{ kartaId: 'k1', komunikat: 'tekst-nie-miesci-sie-inne:pole' }],
        },
      ]),
    ).toEqual([]);
  });
});
