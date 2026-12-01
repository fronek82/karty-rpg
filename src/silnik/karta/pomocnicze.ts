import type { Mm } from '../../model/jednostki';
import { type Obramowanie, type StylLinii } from '../../model/szablon';
import { type Obrys } from '../scena';
import { type Fragment } from '../tekst';
import { type KontekstRenderowania, type Ostrzezenie } from './typy';

/** Pomocnicze: obrys i wzór kreski, skala auto-dopasowania, ostrzeżenia o brakujących znakach. */

export function wzorKreski(styl: StylLinii | undefined, grubosc: Mm): Mm[] | undefined {
  if (styl === 'przerywana') return [Math.max(1, grubosc * 4), Math.max(0.6, grubosc * 2.5)];
  if (styl === 'kropkowana') return [grubosc, grubosc * 1.5];
  return undefined;
}

export function obrys(o: Obramowanie): Obrys | undefined {
  if (!(o.grubosc > 0)) return undefined;
  const kreska = wzorKreski(o.styl, o.grubosc);
  return kreska
    ? { kolor: o.kolor, grubosc: o.grubosc, kreska }
    : { kolor: o.kolor, grubosc: o.grubosc };
}

/**
 * Odsunięcia osi kolejnych linii od krawędzi (mm): jedna linia – pół grubości; `podwojna` – dwie
 * linie o grubości `grubosc` rozdzielone przerwą (domyślnie 2× grubość).
 */
export function osieLinii(o: { grubosc: Mm; styl?: StylLinii; przerwa?: Mm }): Mm[] {
  const g = o.grubosc;
  if (o.styl !== 'podwojna') return [g / 2];
  return [g / 2, g / 2 + g + (o.przerwa ?? 2 * g)];
}

/** Całkowita grubość obramowania: dla `podwojna` obie linie z przerwą. */
export function pelnaGrubosc(o: { grubosc: Mm; styl?: StylLinii; przerwa?: Mm }): Mm {
  return o.styl === 'podwojna' ? 2 * o.grubosc + (o.przerwa ?? 2 * o.grubosc) : o.grubosc;
}

/** Najmniejsza skala auto-dopasowania – nigdy poniżej 25% (tekst nieczytelny = przepełnienie). */
export function minimalnaSkala(styl: { rozmiar: Mm; minRozmiar?: Mm }): number {
  if (styl.minRozmiar === undefined || !(styl.rozmiar > 0)) return 1;
  return Math.min(1, Math.max(0.25, styl.minRozmiar / styl.rozmiar));
}

export function dodajOstrzezenieZnakow(
  id: string,
  fr: Fragment[],
  ctx: KontekstRenderowania,
  ostrzezenia: Ostrzezenie[],
) {
  const braki = new Set<string>();
  for (const f of fr) {
    const tekst = f.styl.wielkieLitery ? f.tekst.toLocaleUpperCase('pl') : f.tekst;
    for (const z of ctx.czcionki.pobierz(f.styl.czcionka, f.styl.wariant).brakujaceZnaki(tekst))
      braki.add(z);
  }
  if (braki.size > 0)
    ostrzezenia.push({ pole: id, komunikat: 'brak-znakow', szczegoly: [...braki].join('') });
}
