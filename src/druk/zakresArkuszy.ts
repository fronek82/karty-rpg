/** Zakres arkuszy do wydruku próbnego (numeracja od 1, włącznie). */
export interface ZakresArkuszy {
  od: number;
  do: number;
}

/**
 * Przycina zakres arkuszy `[od, do]` (numeracja od 1) do przedziału `[1, liczbaArkuszy]`.
 * Zwraca `undefined`, gdy zakres jest pusty (`od > liczbaArkuszy`, `do < 1`, `od > do` lub brak arkuszy).
 */
export function normalizujZakresArkuszy(
  zakres: ZakresArkuszy,
  liczbaArkuszy: number,
): ZakresArkuszy | undefined {
  if (liczbaArkuszy <= 0 || !Number.isFinite(zakres.od) || !Number.isFinite(zakres.do)) {
    return undefined;
  }
  const odSurowe = Math.floor(zakres.od);
  const doSurowe = Math.floor(zakres.do);
  if (odSurowe > liczbaArkuszy || doSurowe < 1) return undefined;
  const od = Math.max(1, odSurowe);
  const do_ = Math.min(liczbaArkuszy, doSurowe);
  return od <= do_ ? { od, do: do_ } : undefined;
}

/**
 * Wybiera podzbiór stron należących do podanego zakresu arkuszy (numeracja arkuszy od 1).
 * Przy druku dwustronnym (`stronNaArkusz = 2`) arkusz N obejmuje strony `2N-1` i `2N`
 * (przód + tył przeplecione przez `przeplecStronyDwustronne`).
 * Brak zakresu (`undefined`) zwraca wszystkie strony.
 */
export function stronyZZakresu<T>(
  strony: readonly T[],
  zakres: ZakresArkuszy | undefined,
  stronNaArkusz: 1 | 2,
): T[] {
  if (!zakres) return [...strony];
  const liczbaArkuszy = Math.ceil(strony.length / stronNaArkusz);
  const norm = normalizujZakresArkuszy(zakres, liczbaArkuszy);
  if (!norm) return [];
  return strony.slice((norm.od - 1) * stronNaArkusz, norm.do * stronNaArkusz);
}

/**
 * Zwraca indeksy kartek (z `liczbyStronKartek`), których strony przodu (= fizyczne arkusze
 * przy ciągłej numeracji od 1) przecinają się z podanym zakresem arkuszy.
 * Brak zakresu (`undefined`) zwraca wszystkie indeksy `0..liczbyStronKartek.length - 1`.
 */
export function indeksyKartekWZakresie(
  liczbyStronKartek: readonly number[],
  zakres: ZakresArkuszy | undefined,
): number[] {
  if (!zakres) return liczbyStronKartek.map((_, i) => i);
  const lacznaLiczbaArkuszy = liczbyStronKartek.reduce((s, n) => s + Math.max(0, Math.floor(n)), 0);
  const norm = normalizujZakresArkuszy(zakres, lacznaLiczbaArkuszy);
  if (!norm) return [];
  const indeksy: number[] = [];
  let poczatek = 1;
  for (let i = 0; i < liczbyStronKartek.length; i++) {
    const ile = Math.max(0, Math.floor(liczbyStronKartek[i]!));
    const koniec = poczatek + ile - 1;
    if (ile > 0 && koniec >= norm.od && poczatek <= norm.do) {
      indeksy.push(i);
    }
    poczatek += ile;
  }
  return indeksy;
}
