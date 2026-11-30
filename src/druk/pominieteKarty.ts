import type { Talia } from '../model/szablon';

/**
 * Talie bez kart odznaczonych w kroku Druk (dane kart się nie zmieniają). Jedno źródło dla
 * podglądu arkuszy i dla PDF – bez pominiętych zwraca te same talie.
 */
export function talieBezPominietych(
  talie: readonly Talia[],
  pominiete: ReadonlySet<string>,
): Talia[] {
  if (pominiete.size === 0) return talie as Talia[];
  return talie.map((tl) => ({ ...tl, karty: tl.karty.filter((k) => !pominiete.has(k.id)) }));
}

/** Łączna liczba kopii kart w taliach (do sprawdzenia, czy jest co drukować). */
export const liczbaKopii = (talie: readonly Talia[]): number =>
  talie.reduce((n, tl) => n + tl.karty.reduce((m, k) => m + Math.max(0, k.ilosc), 0), 0);
