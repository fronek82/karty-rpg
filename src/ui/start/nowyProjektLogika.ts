/**
 * Czysta logika okna „Nowy projekt” (UI2 R3): formaty, orientacja Pionowo/Poziomo (D4),
 * niezależny wybór stron z walidacją „co najmniej jedna strona” (D5) oraz podpowiedzi dolne (D6).
 */

export type OrientacjaKarty = 'pion' | 'poziom';
export type IdFormatuKarty =
  'poker' | 'bridge' | 'mini-euro' | 'mini-us' | 'tarot' | 'kwadrat' | 'wlasny';

export interface FormatKartyDef {
  id: IdFormatuKarty;
  szer: number;
  wys: number;
  /** Wymiary ikonki zarysu w px (dla pionu). */
  ikonaSzer: number;
  ikonaWys: number;
}

export const FORMATY_NOWEGO_PROJEKTU: readonly FormatKartyDef[] = [
  { id: 'poker', szer: 63, wys: 88, ikonaSzer: 24, ikonaWys: 34 },
  { id: 'bridge', szer: 57, wys: 89, ikonaSzer: 22, ikonaWys: 34 },
  // Mini Euro 44×68 mm – jak w `FORMATY_KART` (dane/szablon.ts).
  { id: 'mini-euro', szer: 44, wys: 68, ikonaSzer: 17, ikonaWys: 26 },
  { id: 'mini-us', szer: 41, wys: 63, ikonaSzer: 16, ikonaWys: 25 },
  { id: 'tarot', szer: 70, wys: 120, ikonaSzer: 20, ikonaWys: 34 },
  { id: 'kwadrat', szer: 70, wys: 70, ikonaSzer: 26, ikonaWys: 26 },
  { id: 'wlasny', szer: 63, wys: 88, ikonaSzer: 22, ikonaWys: 30 },
];

export const MIN_WYMIAR_MM = 15;
export const MAKS_WYMIAR_MM = 300;

/** Zwraca wymiary po zastosowaniu orientacji Pionowo/Poziomo (D4). */
export function wymiaryDlaOrientacji(
  szer: number,
  wys: number,
  orientacja: OrientacjaKarty,
): { szer: number; wys: number } {
  const mniejszy = Math.min(szer, wys);
  const wiekszy = Math.max(szer, wys);
  return orientacja === 'poziom'
    ? { szer: wiekszy, wys: mniejszy }
    : { szer: mniejszy, wys: wiekszy };
}

/** Wymiary ikonki zarysu formatu po obróceniu do wybranej orientacji. */
export function ikonaDlaOrientacji(
  f: FormatKartyDef,
  orientacja: OrientacjaKarty,
): { szer: number; wys: number } {
  return orientacja === 'poziom'
    ? { szer: f.ikonaWys, wys: f.ikonaSzer }
    : { szer: f.ikonaSzer, wys: f.ikonaWys };
}
