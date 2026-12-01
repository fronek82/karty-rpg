import { describe, expect, it } from 'vitest';
import { pt } from '../model/jednostki';
import type { Szablon } from '../model/szablon';
import { renderujKarte } from '../silnik/karta';
import { rejestrTestowy } from '../silnik/__testy__/pomoc';
import { podzielNaCiagDalszy } from './ciagDalszy';

const ctx = { czcionki: rejestrTestowy() };

const s: Szablon = {
  id: 's',
  nazwa: 'S',
  rozmiar: { tryb: 'mm', szerokosc: 40, wysokosc: 20 },
  korzen: {
    id: 'k',
    typ: 'kolumna',
    dzieci: [
      {
        id: 't',
        typ: 'tekst',
        klucz: 'nazwa',
        wysokosc: { mm: 5 },
        styl: { czcionka: 'tresc', rozmiar: pt(8) },
      },
      {
        id: 'p',
        typ: 'tekst',
        klucz: 'opis',
        wysokosc: { mm: 8 },
        styl: { czcionka: 'tresc', rozmiar: pt(10), minRozmiar: pt(10) },
      },
    ],
  },
};

const miesci = (opis: string) =>
  !renderujKarte(s, { dane: { nazwa: 'A', opis } }, ctx).polaTekstu?.opis?.przepelnienie;

describe('podzielNaCiagDalszy', () => {
  it('tekst, który się mieści: brak podziału', () => {
    expect(podzielNaCiagDalszy(s, { dane: { opis: 'Krótki' } }, 'opis', ctx)).toBeUndefined();
  });

  it('długi tekst: części mieszczą się, razem dają cały tekst, podział na granicach słów', () => {
    const opis = 'Przeczytaj kolejne wskazówki i znajdź drogę. '.repeat(6).trim();
    const wynik = podzielNaCiagDalszy(s, { dane: { nazwa: 'A', opis } }, 'opis', ctx)!;
    expect(wynik.resztaNieMiesci).toBe(false);
    const czesci = wynik.czesci;
    expect(czesci.length).toBeGreaterThan(1);
    for (const c of czesci) expect(miesci(c)).toBe(true);
    expect(czesci.join(' ').replace(/\s+/g, ' ')).toBe(opis.replace(/\s+/g, ' '));
    for (const c of czesci) expect(c).toBe(c.trim());
  });

  it('za długie słowo w dalszej części: podział z flagą resztaNieMiesci', () => {
    const opis = `Krótki początek tekstu ${'x'.repeat(400)}`;
    const wynik = podzielNaCiagDalszy(s, { dane: { opis } }, 'opis', ctx)!;
    expect(wynik.czesci).toEqual(['Krótki początek tekstu', 'x'.repeat(400)]);
    expect(wynik.resztaNieMiesci).toBe(true);
  });

  it('jedno słowo za długie na kartę: brak podziału', () => {
    const opis = 'x'.repeat(400);
    expect(podzielNaCiagDalszy(s, { dane: { opis } }, 'opis', ctx)).toBeUndefined();
  });
});
