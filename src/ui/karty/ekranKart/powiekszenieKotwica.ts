/**
 * Parametry obliczenia nowego położenia paska przewijania po zmianie skali,
 * tak aby wybrany punkt treści (kotwica) pozostał w tym samym miejscu widoku.
 */
export interface ParametryKotwicy {
  skalaStara: number;
  skalaNowa: number;
  /** Bieżące przewinięcie obszaru (scrollLeft lub scrollTop) w px. */
  przewiniecie: number;
  /** Położenie kotwicy (kursora lub środka) względem krawędzi widoku obszaru w px. */
  kotwica: number;
  /** Odstęp krawędzi treści od początku obszaru przewijania przed zmianą skali w px. */
  odstep: number;
  /**
   * Odstęp krawędzi treści od początku obszaru przewijania po zmianie skali w px.
   * Domyślnie równy `odstep` (gdy treść przed i po zmianie ma ten sam odstęp od krawędzi).
   */
  odstepNowy?: number;
}

/**
 * Oblicza nowe przewinięcie (scrollLeft lub scrollTop) po zmianie skali tak,
 * aby punkt treści znajdujący się pod kotwicą pozostał pod tą samą kotwicą.
 * Wynik jest ograniczony od dołu do 0.
 */
export function przewiniecieZKotwica(p: ParametryKotwicy): number {
  const { skalaStara, skalaNowa, przewiniecie, kotwica, odstep, odstepNowy = odstep } = p;
  if (skalaStara <= 0 || skalaNowa <= 0) return Math.max(0, przewiniecie);
  if (skalaStara === skalaNowa && odstepNowy === odstep) return Math.max(0, przewiniecie);
  const punktTresci = (przewiniecie + kotwica - odstep) / skalaStara;
  const nowe = punktTresci * skalaNowa + odstepNowy - kotwica;
  return Math.max(0, nowe);
}
