// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Karta, Szablon } from '../../model/szablon';
import { przepelnionePoZmianie } from './RozmiaryTekstu';

const szablon: Szablon = {
  id: 's',
  nazwa: 'S',
  rozmiar: { tryb: 'mm', szerokosc: 63, wysokosc: 88 },
  korzen: {
    id: 'k',
    typ: 'kolumna',
    dzieci: [{ id: 'p', typ: 'tekst', klucz: 'opis', styl: { czcionka: 'tresc', rozmiar: 3 } }],
  },
};
const karta: Karta = { id: 'k1', szablonId: 's', dane: {}, ilosc: 1 };
const przepelnione = { opis: { rozmiar: 3, przepelnienie: true } };

describe('⚠ na kafelku – przepełnienie po zmianie rozmiaru', () => {
  it('tylko dla pól z nadpisanym rozmiarem (karta albo wszystkie karty)', () => {
    expect(przepelnionePoZmianie(szablon, karta, przepelnione)).toBe(false);
    expect(
      przepelnionePoZmianie(szablon, { ...karta, rozmiaryTekstu: { opis: 5 } }, przepelnione),
    ).toBe(true);
    expect(
      przepelnionePoZmianie({ ...szablon, rozmiaryTekstu: { opis: 5 } }, karta, przepelnione),
    ).toBe(true);
    expect(
      przepelnionePoZmianie(
        szablon,
        { ...karta, rozmiaryTekstu: { opis: 5 } },
        { opis: { rozmiar: 5, przepelnienie: false } },
      ),
    ).toBe(false);
  });
});
