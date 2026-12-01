import type { Mm } from '../../model/jednostki';
import {
  kluczKomorki,
  type PoleTabela,
  type PoleWartosc,
  type StylTekstu,
} from '../../model/szablon';
import { type DefinicjaGlifu, type ElementSceny } from '../scena';
import { tekstNaScene, ulozTekst, type UkladTekstu } from '../tekst';
import { type KontekstRenderowania, type Ostrzezenie, type Ramka } from './typy';
import {
  obrys,
  osieLinii,
  pelnaGrubosc,
  minimalnaSkala,
  dodajOstrzezenieZnakow,
} from './pomocnicze';

/** Pole tabeli: układ wierszy i kolumn, skala i rysowanie. */

export const PADDING_KOMORKI = 0.8;

/** Odsunięcie treści rombu od narożników prostokąta wpisanego – grubość obrysu. */
export const marginesRombu = (pole: PoleWartosc): Mm =>
  pole.obramowanie ? pelnaGrubosc(pole.obramowanie) : 0;

export interface UkladTabeli {
  szer: Mm;
  wys: Mm;
  /** Szerokości kolumn (mm) – naturalne albo rozciągnięte do zadanej szerokości. */
  kolumny: Mm[];
  /** Wysokość wiersza nagłówków (0 – bez nagłówków). */
  wysNaglowka: Mm;
  /** Wysokości wierszy wartości. */
  wysWierszy: Mm[];
  naglowki: UkladTekstu[];
  /** Komórki wartości: [wiersz][kolumna]. */
  wartosci: UkladTekstu[][];
  styl: StylTekstu;
  stylNaglowka: StylTekstu;
}

/** Liczba wierszy wartości tabeli (co najmniej 1). */
export const wierszeTabeli = (pole: PoleTabela) => Math.max(1, Math.floor(pole.wiersze ?? 1));

/**
 * Układ tabeli w skali `skala`. Z `szerokosc` – kolumny rozciągnięte: wolne miejsce dostają kolumny
 * „wypełnij” (wg wag), a gdy ich nie ma – kolumny „auto” po równo.
 */
export function ukladTabeli(
  pole: PoleTabela,
  dane: Record<string, string>,
  ctx: KontekstRenderowania,
  skala: number,
  szerokosc?: Mm,
): UkladTabeli {
  const pad = pole.paddingKomorki ?? PADDING_KOMORKI;
  const styl = pole.styl;
  const stylNaglowka: StylTekstu = { ...pole.styl, wariant: 'pogrubiony', ...pole.stylNaglowka };
  const zNaglowkami = pole.naglowki !== false;
  const naglowki = pole.kolumny.map((k) =>
    ulozTekst(
      [{ tekst: zNaglowkami ? k.naglowek : '', styl: stylNaglowka }],
      undefined,
      ctx.czcionki,
      skala,
    ),
  );
  const wartosci = Array.from({ length: wierszeTabeli(pole) }, (_, r) =>
    pole.kolumny.map((k) =>
      ulozTekst([{ tekst: dane[kluczKomorki(k, r)] ?? '', styl }], undefined, ctx.czcionki, skala),
    ),
  );
  const kolumny = pole.kolumny.map((k, i) => {
    const sz = k.szerokosc;
    if (sz && sz !== 'auto' && 'mm' in sz) return sz.mm;
    return (
      Math.max(zNaglowkami ? naglowki[i]!.szerokosc : 0, ...wartosci.map((w) => w[i]!.szerokosc)) +
      2 * pad
    );
  });
  const naturalna = kolumny.reduce((a, b) => a + b, 0);
  if (szerokosc !== undefined && szerokosc > naturalna + 1e-6) {
    const wolne = szerokosc - naturalna;
    const wagi = pole.kolumny.map((k) =>
      k.szerokosc && k.szerokosc !== 'auto' && 'wypelnij' in k.szerokosc ? k.szerokosc.wypelnij : 0,
    );
    const sumaWag = wagi.reduce((a, b) => a + b, 0);
    const auto = pole.kolumny.map((k) => (!k.szerokosc || k.szerokosc === 'auto' ? 1 : 0));
    const ileAuto = auto.reduce<number>((a, b) => a + b, 0);
    kolumny.forEach((_, i) => {
      if (sumaWag > 0) kolumny[i]! += (wolne * wagi[i]!) / sumaWag;
      else if (ileAuto > 0) kolumny[i]! += (wolne * auto[i]!) / ileAuto;
    });
  }
  const wysNaglowka = zNaglowkami ? Math.max(0, ...naglowki.map((u) => u.wysokosc)) + 2 * pad : 0;
  const wysWierszy = wartosci.map((w) => Math.max(0, ...w.map((u) => u.wysokosc)) + 2 * pad);
  return {
    szer: kolumny.reduce((a, b) => a + b, 0),
    wys: wysNaglowka + wysWierszy.reduce((a, b) => a + b, 0),
    kolumny,
    wysNaglowka,
    wysWierszy,
    naglowki,
    wartosci,
    styl,
    stylNaglowka,
  };
}

/**
 * Skala tabeli mieszczącej się w szerokości: szerokość rośnie prawie liniowo ze skalą (stałe są
 * kolumny w mm i odstępy komórek), więc skala liczona wprost, zaokrąglona w dół do kroku 2%,
 * z korektą; nie mniej niż `minRozmiar`. Wspólna dla pomiaru i rysowania.
 */
export function skalaTabeli(
  pole: PoleTabela,
  dane: Record<string, string>,
  ctx: KontekstRenderowania,
  szerokosc: Mm | undefined,
): number {
  if (szerokosc === undefined || pole.kolumny.length === 0) return 1;
  const pelna = ukladTabeli(pole, dane, ctx, 1);
  if (pelna.szer <= szerokosc + 1e-6) return 1;
  const pad = pole.paddingKomorki ?? PADDING_KOMORKI;
  const stale = pole.kolumny.reduce(
    (a, k) =>
      a + (k.szerokosc && k.szerokosc !== 'auto' && 'mm' in k.szerokosc ? k.szerokosc.mm : 2 * pad),
    0,
  );
  const minSkala = minimalnaSkala(pole.styl);
  const zmienna = pelna.szer - stale;
  let skala = zmienna > 0 ? Math.floor(((szerokosc - stale) / zmienna) * 50 + 1e-9) / 50 : minSkala;
  skala = Math.min(1, Math.max(minSkala, skala));
  while (
    skala - 0.02 >= minSkala - 1e-9 &&
    ukladTabeli(pole, dane, ctx, skala).szer > szerokosc + 1e-6
  )
    skala -= 0.02;
  return skala;
}

export function rysujTabele(
  pole: PoleTabela,
  ramka: Ramka,
  dane: Record<string, string>,
  ctx: KontekstRenderowania,
  glify: Record<string, DefinicjaGlifu>,
  ostrzezenia: Ostrzezenie[],
): ElementSceny[] {
  if (pole.kolumny.length === 0) return [];
  const skala = skalaTabeli(pole, dane, ctx, ramka.szer);
  const t = ukladTabeli(pole, dane, ctx, skala, ramka.szer);
  const pad = pole.paddingKomorki ?? PADDING_KOMORKI;
  const zNaglowkami = t.wysNaglowka > 0;
  // Za szeroka mimo zmniejszenia, za niska albo komórka (np. kolumna o stałej szerokości)
  // węższa niż jej treść – tekst wyszedłby poza siatkę.
  const zaWaskaKomorka = t.kolumny.some(
    (sz, i) =>
      Math.max(
        zNaglowkami ? t.naglowki[i]!.szerokosc : 0,
        ...t.wartosci.map((w) => w[i]!.szerokosc),
      ) >
      sz - 2 * pad + 1e-6,
  );
  if (t.szer > ramka.szer + 1e-6 || t.wys > ramka.wys + 1e-6 || zaWaskaKomorka)
    ostrzezenia.push({ pole: pole.id, komunikat: 'tekst-nie-miesci-sie' });
  const wynik: ElementSceny[] = [];
  const { x, y } = ramka;
  if (pole.tloNaglowka && zNaglowkami)
    wynik.push({
      typ: 'prostokat',
      x,
      y,
      szer: t.szer,
      wys: t.wysNaglowka,
      wypelnienie: pole.tloNaglowka,
    });
  const wyrownanie = t.styl.wyrownanie ?? 'srodek';
  let kx = x;
  t.kolumny.forEach((sz, i) => {
    const kom = (yy: Mm, h: Mm) => ({
      x: kx + pad,
      y: yy + pad,
      szer: Math.max(0, sz - 2 * pad),
      wys: Math.max(0, h - 2 * pad),
    });
    const wyrKolumny = pole.kolumny[i]!.wyrownanie ?? wyrownanie;
    if (zNaglowkami)
      wynik.push(
        ...tekstNaScene(
          t.naglowki[i]!,
          kom(y, t.wysNaglowka),
          pole.kolumny[i]!.wyrownanie ?? t.stylNaglowka.wyrownanie ?? wyrownanie,
          'srodek',
          glify,
          t.stylNaglowka.obwodka,
        ),
      );
    let ry = y + t.wysNaglowka;
    t.wartosci.forEach((w, r) => {
      wynik.push(
        ...tekstNaScene(
          w[i]!,
          kom(ry, t.wysWierszy[r]!),
          wyrKolumny,
          'srodek',
          glify,
          t.styl.obwodka,
        ),
      );
      ry += t.wysWierszy[r]!;
    });
    kx += sz;
  });
  dodajOstrzezenieZnakow(
    pole.id,
    pole.kolumny.flatMap((k) => [
      ...(zNaglowkami ? [{ tekst: k.naglowek, styl: t.stylNaglowka }] : []),
      ...t.wartosci.map((_, r) => ({ tekst: dane[kluczKomorki(k, r)] ?? '', styl: t.styl })),
    ]),
    ctx,
    ostrzezenia,
  );
  // Linie siatki: między kolumnami, między wierszami (także pod nagłówkiem) i (domyślnie) obwódka.
  const l = pole.linie;
  const s = l ? obrys({ grubosc: l.grubosc, kolor: l.kolor, styl: l.styl }) : undefined;
  if (l && s) {
    let lx = x;
    for (const sz of t.kolumny.slice(0, -1)) {
      lx += sz;
      wynik.push({ typ: 'linia', x1: lx, y1: y, x2: lx, y2: y + t.wys, obrys: s });
    }
    let ly = y;
    for (const h of [...(zNaglowkami ? [t.wysNaglowka] : []), ...t.wysWierszy].slice(0, -1)) {
      ly += h;
      wynik.push({ typ: 'linia', x1: x, y1: ly, x2: x + t.szer, y2: ly, obrys: s });
    }
    if (l.zewnetrzne !== false)
      for (const d of osieLinii(l))
        wynik.push({
          typ: 'prostokat',
          x: x + d,
          y: y + d,
          szer: Math.max(0, t.szer - 2 * d),
          wys: Math.max(0, t.wys - 2 * d),
          obrys: s,
        });
  }
  return wynik;
}
