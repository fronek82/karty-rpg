import type { Karta, Szablon } from '../model/szablon';
import { renderujKarte, type KontekstRenderowania } from '../silnik/karta';

/** Najwięcej kart powstających z jednego pola (jak limit kontynuacji w silniku). */
const MAKS_CZESCI = 64;

type KartaDoPodzialu = Pick<Karta, 'dane' | 'rozmiar' | 'obrazy' | 'rozmiaryTekstu'>;

/**
 * „Ciąg dalszy” w kroku Karty: dzieli tekst pola `klucz` na części, z których każda mieści się
 * na karcie (pozostałe dane karty bez zmian). Dzieli tylko na granicach słów (białe znaki).
 * Zwraca `undefined`, gdy tekst już się mieści albo nawet pierwsze słowo się nie mieści.
 * `resztaNieMiesci` – ostatnia część nadal się nie mieści (za długie słowo albo limit kart).
 * Wyszukiwanie binarne zakłada, że krótszy tekst mieści się łatwiej; przy auto-rozmiarze podział
 * może nie być najdłuższy możliwy, ale wybrany punkt jest zawsze sprawdzony.
 */
export function podzielNaCiagDalszy(
  szablon: Szablon,
  karta: KartaDoPodzialu,
  klucz: string,
  ctx: KontekstRenderowania,
): { czesci: string[]; resztaNieMiesci: boolean } | undefined {
  const tekst = karta.dane[klucz] ?? '';
  const miesci = (fragment: string) =>
    !renderujKarte(szablon, { ...karta, dane: { ...karta.dane, [klucz]: fragment } }, ctx)
      .polaTekstu?.[klucz]?.przepelnienie;
  if (!tekst.trim() || miesci(tekst)) return undefined;

  const czesci: string[] = [];
  let reszta = tekst;
  while (czesci.length < MAKS_CZESCI - 1) {
    if (miesci(reszta)) return { czesci: [...czesci, reszta], resztaNieMiesci: false };
    // Końce słów w reszcie: indeksy białych znaków poprzedzonych treścią.
    const konce = [...reszta.matchAll(/\s+/g)]
      .map((m) => m.index)
      .filter((i) => reszta.slice(0, i).trim() !== '');
    let lewo = 0;
    let prawo = konce.length - 1;
    let najlepszy = -1;
    while (lewo <= prawo) {
      const i = Math.floor((lewo + prawo) / 2);
      if (miesci(reszta.slice(0, konce[i]))) {
        najlepszy = i;
        lewo = i + 1;
      } else prawo = i - 1;
    }
    if (najlepszy < 0)
      return czesci.length ? { czesci: [...czesci, reszta], resztaNieMiesci: true } : undefined;
    czesci.push(reszta.slice(0, konce[najlepszy]).trimEnd());
    reszta = reszta.slice(konce[najlepszy]).replace(/^\s+/, '');
  }
  return { czesci: [...czesci, reszta], resztaNieMiesci: !miesci(reszta) };
}
