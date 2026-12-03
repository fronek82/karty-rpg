import type { WynikArkusza } from './arkuszTypy';

const KOD_UCIETY_TEKST = 'tekst-nie-miesci-sie';

/**
 * Zwraca unikalne identyfikatory kart z ostrzeżeniem o uciętym tekście (`tekst-nie-miesci-sie`)
 * w kolejności pierwszego wystąpienia. Uwzględnia wyłącznie przekazane wyniki arkuszy (na ekranie
 * Druk pominięte karty nie trafiają do wyników).
 */
export function kartyZUcietymTekstem(
  wyniki: readonly (Pick<WynikArkusza, 'ostrzezenia'> | undefined)[],
): string[] {
  const widziane = new Set<string>();
  const lista: string[] = [];
  for (const wynik of wyniki) {
    if (!wynik) continue;
    for (const o of wynik.ostrzezenia) {
      if (!o.kartaId || widziane.has(o.kartaId)) continue;
      if (o.komunikat === KOD_UCIETY_TEKST || o.komunikat.startsWith(`${KOD_UCIETY_TEKST}:`)) {
        widziane.add(o.kartaId);
        lista.push(o.kartaId);
      }
    }
  }
  return lista;
}
