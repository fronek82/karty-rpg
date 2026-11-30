import { zaokraglij } from '../model/geometria';

/**
 * Deterministyczny zapis liczby: zaokrąglenie do `miejsc` miejsc po przecinku, bez zbędnych zer.
 * Wartość nieskończona albo NaN daje `'0'` – w atrybutach SVG nie pojawia się `NaN` (audyt C3).
 */
export function liczba(v: number, miejsc = 3): string {
  if (!Number.isFinite(v)) return '0';
  const r = zaokraglij(v, miejsc);
  return Object.is(r, -0) ? '0' : String(r);
}
