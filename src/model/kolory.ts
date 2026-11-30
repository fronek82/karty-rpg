// Wspólne operacje na kolorach `#rrggbb` (audyt C4: wcześniej 4 kopie parsowania i jasności).

/** Składowe RGB (0–255) koloru `#rrggbb` (wielkość liter dowolna); inny zapis → `undefined`. */
export function skladoweRgb(hex: string): [number, number, number] | undefined {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return undefined;
  const n = parseInt(m[1]!, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Luminancja składowych RGB (0–255), wagi 0,299 / 0,587 / 0,114. */
export const luminancja = ([r, g, b]: readonly [number, number, number]): number =>
  0.299 * r + 0.587 * g + 0.114 * b;
