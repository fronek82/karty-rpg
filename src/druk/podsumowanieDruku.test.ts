import { describe, expect, it } from 'vitest';
import { nazwaFormatuPapieru, obliczPodsumowanieDruku } from './podsumowanieDruku';

describe('nazwaFormatuPapieru', () => {
  it('zwraca krótką nazwę standardowych formatów i wymiary mm dla własnego', () => {
    expect(nazwaFormatuPapieru({ papier: 'A4' })).toBe('A4');
    expect(nazwaFormatuPapieru({ papier: 'Letter' })).toBe('Letter');
    expect(nazwaFormatuPapieru({ papier: 'A5' })).toBe('A5');
    expect(nazwaFormatuPapieru({ papier: 'foto-10x15' })).toBe('10×15');
    expect(nazwaFormatuPapieru({ papier: 'foto-13x18' })).toBe('13×18');
    expect(nazwaFormatuPapieru({ papier: 'foto-15x21' })).toBe('15×21');
    expect(nazwaFormatuPapieru({ papier: 'wlasny', wymiaryPapieru: { szer: 150, wys: 200 } })).toBe(
      '150×200 mm',
    );
    expect(
      nazwaFormatuPapieru({ papier: 'wlasny', wymiaryPapieru: { szer: 105.5, wys: 148 } }),
    ).toBe('105.5×148 mm');
  });
});

describe('obliczPodsumowanieDruku', () => {
  it('liczy karty, fizyczne arkusze i strony PDF dla druku jednostronnego', () => {
    const wynik = obliczPodsumowanieDruku([
      {
        ustawienia: { papier: 'A4' },
        liczbaKopii: 12,
        liczbaStronPrzodu: 2,
        dwustronny: false,
        naStrone: 9,
      },
    ]);

    expect(wynik).toEqual({
      liczbaKart: 12,
      liczbaArkuszy: 2,
      liczbaStronPdf: 2,
      dwustronny: false,
      formaty: ['A4'],
      naStrone: 9,
    });
  });

  it('przy druku dwustronnym liczy arkusze z przodów, a strony PDF jako 2× arkusze', () => {
    const wynik = obliczPodsumowanieDruku([
      {
        ustawienia: { papier: 'A4' },
        liczbaKopii: 12,
        liczbaStronPrzodu: 2,
        dwustronny: true,
        naStrone: 9,
      },
    ]);

    expect(wynik).toEqual({
      liczbaKart: 12,
      liczbaArkuszy: 2,
      liczbaStronPdf: 4,
      dwustronny: true,
      formaty: ['A4'],
      naStrone: 9,
    });
  });

  it('sumuje wiele arkuszy, zbiera unikalne formaty (w tym własny) i pomija naStrone przy różnych siatkach lub mieszanych', () => {
    const wynik = obliczPodsumowanieDruku([
      {
        ustawienia: { papier: 'A4' },
        liczbaKopii: 10,
        liczbaStronPrzodu: 2,
        dwustronny: true,
        naStrone: 9,
      },
      {
        ustawienia: { papier: 'wlasny', wymiaryPapieru: { szer: 160, wys: 240 } },
        liczbaKopii: 4,
        liczbaStronPrzodu: 1,
        dwustronny: false,
        naStrone: 4,
      },
      {
        ustawienia: { papier: 'A4', rozmiary: 'mieszane' },
        liczbaKopii: 3,
        liczbaStronPrzodu: 1,
        dwustronny: false,
      },
    ]);

    expect(wynik).toEqual({
      liczbaKart: 17,
      liczbaArkuszy: 4,
      liczbaStronPdf: 8,
      dwustronny: true,
      formaty: ['A4', '160×240 mm'],
    });
  });

  it('obsługuje pustą listę arkuszy', () => {
    expect(obliczPodsumowanieDruku([])).toEqual({
      liczbaKart: 0,
      liczbaArkuszy: 0,
      liczbaStronPdf: 0,
      dwustronny: false,
      formaty: [],
    });
  });
});
