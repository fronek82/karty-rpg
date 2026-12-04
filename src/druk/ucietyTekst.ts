import type { WynikArkusza } from './arkuszTypy';

const KOD_UCIETY_TEKST = 'tekst-nie-miesci-sie';

/** Karta z ostrzeżeniem o uciętym tekście wraz z informacją, czy dotyczy tyłu (rewersu). */
export interface KartaZUcietymTekstem {
  kartaId: string;
  tyl: boolean;
}

/**
 * Zwraca unikalne pary `{ kartaId, tyl }` kart z ostrzeżeniem o uciętym tekście
 * (`tekst-nie-miesci-sie`) w kolejności pierwszego wystąpienia. Uwzględnia wyłącznie przekazane
 * wyniki arkuszy (na ekranie Druk pominięte karty oraz kartki spoza zakresu nie trafiają do wyników).
 */
export function kartyZUcietymTekstem(
  wyniki: readonly (Pick<WynikArkusza, 'ostrzezenia'> | undefined)[],
): KartaZUcietymTekstem[] {
  const widziane = new Set<string>();
  const lista: KartaZUcietymTekstem[] = [];
  for (const wynik of wyniki) {
    if (!wynik) continue;
    for (const o of wynik.ostrzezenia) {
      if (!o.kartaId) continue;
      if (o.komunikat === KOD_UCIETY_TEKST || o.komunikat.startsWith(`${KOD_UCIETY_TEKST}:`)) {
        const tyl = o.tyl === true;
        const klucz = `${o.kartaId}|${tyl ? '1' : '0'}`;
        if (widziane.has(klucz)) continue;
        widziane.add(klucz);
        lista.push({ kartaId: o.kartaId, tyl });
      }
    }
  }
  return lista;
}
