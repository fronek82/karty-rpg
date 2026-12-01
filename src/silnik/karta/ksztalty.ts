import type { Mm } from '../../model/jednostki';
import {
  czyKontener,
  type Obramowanie,
  type PoleWartosc,
  type RamkaKarty,
  type Wezel,
} from '../../model/szablon';
import { znajdzElement } from '../../ozdobniki/katalog';
import { konturWlasnegoKsztaltu, wnetrzeWlasnegoKsztaltu } from '../../ozdobniki/ksztalt';
import {
  FIGURY,
  type Figura,
  konturFigury,
  proporcjeFigury,
  wnetrzeFigury,
} from '../ksztaltyWartosci';
import type { ElementOzdobny } from '../../ozdobniki/typy';
import { szkicujElementy } from '../../ozdobniki/dekoracje';
import { type ElementSceny, type Kontur, type Obrys } from '../scena';
import { type KontekstRenderowania, type Ramka } from './typy';
import { obrys, osieLinii } from './pomocnicze';

/** Kształty: ramka karty, figury wartości, obramowania, kontury rombu i ściętego prostokąta. */

/** Ramka całej karty: linia w odległości `odsuniecie` od krawędzi, rogi zgodne z kartą. */
export function rysujRamkeKarty(
  r: RamkaKarty,
  szer: Mm,
  wys: Mm,
  promienRogow: Mm | undefined,
): ElementSceny[] {
  const s = obrys({ grubosc: r.grubosc, kolor: r.kolor, styl: r.styl });
  if (!s) return [];
  const wynik: ElementSceny[] = [];
  for (const os of osieLinii(r)) {
    const o = (r.odsuniecie ?? 0) + os;
    if (szer - 2 * o <= 0 || wys - 2 * o <= 0) continue;
    const promien =
      r.promien !== undefined
        ? Math.max(0, r.promien - (os - r.grubosc / 2))
        : Math.max(0, (promienRogow ?? 0) - o);
    wynik.push({
      typ: 'prostokat',
      x: o,
      y: o,
      szer: szer - 2 * o,
      wys: wys - 2 * o,
      ...(promien > 0 ? { promien } : {}),
      obrys: s,
    });
  }
  return szkicujElementy(wynik, r.szkic);
}

/**
 * Romb wpisany w prostokąt; `wciecie` przesuwa boki do środka (prostopadle) – np. o pół grubości
 * linii, żeby zewnętrzna krawędź obrysu pokrywała się z tłem.
 */
export type KsztaltSciezki = 'sciety' | 'romb' | 'tarcza' | 'szesciokat' | 'wlasny' | Figura;
export const KSZTALTY_SCIEZKI = new Set<string>([
  'sciety',
  'romb',
  'tarcza',
  'szesciokat',
  ...FIGURY,
]);
export const czyFigura = (k: string): k is Figura => (FIGURY as readonly string[]).includes(k);

/** Naturalne proporcje (szerokość / wysokość) kształtów sprzed schematu 28. */
export const PROPORCJE: Partial<Record<PoleWartosc['ksztalt'], number>> = {
  romb: 1,
  tarcza: 0.85,
  // Sześciokąt foremny (płaska góra): szerokość 2R, wysokość √3·R.
  szesciokat: 2 / Math.sqrt(3),
};

/**
 * Proporcje kształtu wartości (szerokość / wysokość), gdy ma je zachować; `undefined` – kształt
 * wypełnia całe dostępne miejsce. Kwadrat i koło są zawsze równoboczne.
 */
export function proporcjeWartosci(
  pole: PoleWartosc,
  ctx: KontekstRenderowania,
): number | undefined {
  if (pole.ksztalt === 'kwadrat' || pole.ksztalt === 'kolo') return 1;
  if (pole.zachowajProporcje === false) return undefined;
  if (czyFigura(pole.ksztalt)) return proporcjeFigury(pole.ksztalt, pole.ramiona);
  if (pole.ksztalt === 'wlasny') {
    const e = ksztaltWlasny(pole, ctx);
    return e && e.szer > 0 && e.wys > 0 ? e.szer / e.wys : undefined;
  }
  return PROPORCJE[pole.ksztalt];
}

/** Kontur kształtu ścieżkowego (bez ściętego) w ramce `r`, przesunięty do środka o `wciecie`. */
export function konturSciezki(
  k: Exclude<KsztaltSciezki, 'sciety'>,
  r: Ramka,
  wciecie: Mm,
  ramiona?: number,
  wlasny?: ElementOzdobny,
): Kontur {
  if (k === 'wlasny') return wlasny ? konturWlasnegoKsztaltu(wlasny, r, wciecie) : [];
  if (czyFigura(k)) return konturFigury(k, r, wciecie, ramiona);
  return konturKsztaltu(k, r, wciecie);
}

/** Prostokąt treści wpisany w kształt – ułamki wymiarów kształtu (x, y, szerokość, wysokość). */
export const WNETRZA: Partial<
  Record<PoleWartosc['ksztalt'], { x: number; y: number; szer: number; wys: number }>
> = {
  romb: { x: 0.25, y: 0.25, szer: 0.5, wys: 0.5 },
  // Kwadrat wpisany w okrąg: bok = średnica / √2.
  kolo: {
    x: (1 - Math.SQRT1_2) / 2,
    y: (1 - Math.SQRT1_2) / 2,
    szer: Math.SQRT1_2,
    wys: Math.SQRT1_2,
  },
  szesciokat: { x: 0.25, y: 0, szer: 0.5, wys: 1 },
  tarcza: { x: 0.15, y: 0.08, szer: 0.7, wys: 0.55 },
};

/** Własny kształt wartości z biblioteki (rodzaj „kształt”) albo `undefined`. */
export function ksztaltWlasny(
  pole: PoleWartosc,
  ctx: KontekstRenderowania,
): ElementOzdobny | undefined {
  const e = pole.ksztaltElement ? znajdzElement(pole.ksztaltElement, ctx.elementy) : undefined;
  return e && e.rodzaj === 'ksztalt' ? e : undefined;
}

/** Prostokąt treści wpisany w kształt wartości (ułamki wymiarów) albo `undefined` (cała ramka). */
export function wnetrzeKsztaltu(pole: PoleWartosc, ctx: KontekstRenderowania) {
  if (czyFigura(pole.ksztalt)) return wnetrzeFigury(pole.ksztalt, pole.ramiona);
  if (pole.ksztalt !== 'wlasny') return WNETRZA[pole.ksztalt];
  const e = ksztaltWlasny(pole, ctx);
  return e ? wnetrzeWlasnegoKsztaltu(e) : undefined;
}

/** Kontur kształtu wartości (romb, tarcza, sześciokąt) przesunięty do środka o `wciecie`. */
export function konturKsztaltu(
  k: 'romb' | 'tarcza' | 'szesciokat',
  r: Ramka,
  wciecie: Mm = 0,
): Kontur {
  if (k === 'romb') return konturRombu(r, wciecie);
  const x = r.x + wciecie;
  const y = r.y + wciecie;
  const w = Math.max(0, r.szer - 2 * wciecie);
  const h = Math.max(0, r.wys - 2 * wciecie);
  if (k === 'szesciokat') {
    // Płaska góra i dół, ścięte boki (ścięcie = ćwierć szerokości).
    const c = w / 4;
    return [
      ['M', x + c, y],
      ['L', x + w - c, y],
      ['L', x + w, y + h / 2],
      ['L', x + w - c, y + h],
      ['L', x + c, y + h],
      ['L', x, y + h / 2],
      ['Z'],
    ];
  }
  // Tarcza: prosta góra, boki do 55% wysokości, łuki do szpica na dole.
  const bok = y + h * 0.55;
  return [
    ['M', x, y],
    ['L', x + w, y],
    ['L', x + w, bok],
    ['C', x + w, y + h * 0.8, x + w * 0.75, y + h * 0.92, x + w / 2, y + h],
    ['C', x + w * 0.25, y + h * 0.92, x, y + h * 0.8, x, bok],
    ['Z'],
  ];
}

export function konturRombu(r: Ramka, wciecie: Mm = 0): Kontur {
  const a = r.szer / 2;
  const b = r.wys / 2;
  const cx = r.x + a;
  const cy = r.y + b;
  const przek = Math.hypot(a, b);
  const a2 = b > 0 ? Math.max(0, a - (wciecie * przek) / b) : 0;
  const b2 = a > 0 ? Math.max(0, b - (wciecie * przek) / a) : 0;
  return [['M', cx, cy - b2], ['L', cx + a2, cy], ['L', cx, cy + b2], ['L', cx - a2, cy], ['Z']];
}

export function promienWezla(w: Wezel, u: { szer: Mm; wys: Mm }): Mm | undefined {
  if (!czyKontener(w) && w.typ === 'wartosc' && w.ksztalt === 'kolo')
    return Math.min(u.szer, u.wys) / 2;
  return w.promien;
}

export function rysujObramowanie(
  o: Obramowanie,
  u: Ramka,
  promien: Mm | undefined,
  ksztalt?: KsztaltSciezki,
  wlasny?: ElementOzdobny,
  ramiona?: number,
): ElementSceny[] {
  const s = obrys(o);
  if (!s) return [];
  return szkicujElementy(
    osieLinii(o).flatMap((d) =>
      jednaLiniaObramowania(o, s, d, u, promien, ksztalt, wlasny, ramiona),
    ),
    o.szkic,
  );
}

/** Jedna linia obramowania, której oś leży `d` mm od krawędzi węzła. */
export function jednaLiniaObramowania(
  o: Obramowanie,
  s: Obrys,
  d: Mm,
  u: Ramka,
  promien: Mm | undefined,
  ksztalt?: KsztaltSciezki,
  wlasny?: ElementOzdobny,
  ramiona?: number,
): ElementSceny[] {
  // Romb, tarcza, gwiazda, własny… – zawsze pełny obrys (wybór krawędzi dotyczy prostokątów).
  if (ksztalt && ksztalt !== 'sciety' && (ksztalt !== 'wlasny' || wlasny))
    return [{ typ: 'sciezka', kontur: konturSciezki(ksztalt, u, d, ramiona, wlasny), obrys: s }];
  const k = o.krawedzie;
  if (!k && ksztalt === 'sciety') {
    const wew = {
      x: u.x + d,
      y: u.y + d,
      szer: Math.max(0, u.szer - 2 * d),
      wys: Math.max(0, u.wys - 2 * d),
    };
    // Ścięcie mierzone na zewnętrznej krawędzi (jak tło). Ośmiokąt przesunięty do środka o d
    // ma ścięcie mniejsze o (2 − √2)·d – wtedy zewnętrzna krawędź linii pokrywa się z tłem.
    return [
      {
        typ: 'sciezka',
        kontur: konturScietego(wew, Math.max(0, (promien ?? 0) - (2 - Math.SQRT2) * d)),
        obrys: s,
      },
    ];
  }
  if (!k) {
    // Linia w całości wewnątrz węzła: przesunięta o `d` od krawędzi.
    return [
      {
        typ: 'prostokat',
        x: u.x + d,
        y: u.y + d,
        szer: Math.max(0, u.szer - 2 * d),
        wys: Math.max(0, u.wys - 2 * d),
        promien: promien === undefined ? undefined : Math.max(0, promien - d),
        obrys: s,
      },
    ];
  }
  const l = u.x;
  const p = u.x + u.szer;
  const gr = u.y;
  const dn = u.y + u.wys;
  const linie: ElementSceny[] = [];
  if (k.gora) linie.push({ typ: 'linia', x1: l, y1: gr + d, x2: p, y2: gr + d, obrys: s });
  if (k.dol) linie.push({ typ: 'linia', x1: l, y1: dn - d, x2: p, y2: dn - d, obrys: s });
  if (k.lewo) linie.push({ typ: 'linia', x1: l + d, y1: gr, x2: l + d, y2: dn, obrys: s });
  if (k.prawo) linie.push({ typ: 'linia', x1: p - d, y1: gr, x2: p - d, y2: dn, obrys: s });
  return linie;
}

/** Prostokąt ze ściętymi rogami (ośmiokąt) – ramka wartości, np. „-1 obr” na zbroi. */
export function konturScietego(r: { x: Mm; y: Mm; szer: Mm; wys: Mm }, sciecie: Mm): Kontur {
  const c = Math.max(0, Math.min(sciecie, r.szer / 2, r.wys / 2));
  const { x, y, szer: w, wys: h } = r;
  return [
    ['M', x + c, y],
    ['L', x + w - c, y],
    ['L', x + w, y + c],
    ['L', x + w, y + h - c],
    ['L', x + w - c, y + h],
    ['L', x + c, y + h],
    ['L', x, y + h - c],
    ['L', x, y + c],
    ['Z'],
  ];
}
