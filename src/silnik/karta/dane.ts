import type { Mm } from '../../model/jednostki';
import {
  czyKontener,
  type Kontener,
  kluczeTabeli,
  type NapisSzablonu,
  type Pole,
  type PoleTekst,
  type PoleWartosc,
  type StylTekstu,
  type Szablon,
  type Wezel,
  wybranaOdmiana,
} from '../../model/szablon';
import { type ElementSceny } from '../scena';
import {
  parsujFormatowanie,
  dodajNotacjeTekstu,
  ulozTekst,
  type Fragment,
  type UkladTekstu,
} from '../tekst';
import { type KontekstRenderowania, type Ostrzezenie, type Ramka } from './typy';

/** Wartości pól z danych karty: napisy, parametry, przełączniki odmian, znaczniki, zastępczy prostokąt. */

export const CZARNY = '#000000';
/** Kolor zastępczego rysunku brakującego zasobu (obraz, ikona usunięta z biblioteki). */
export const SZARY_ZASTEPCZY = '#9e9e9e';
/** Wzór kreski zastępczych obrysów (mm). */
export const KRESKA_ZASTEPCZA: Mm[] = [1.2, 0.8];

/**
 * Zastępczy rysunek brakującego obrazu lub ikony (np. usuniętej z biblioteki): szary prostokąt
 * z przerywanym obrysem i przekątnymi – karta rysuje się dalej, a brak widać na podglądzie i w PDF.
 */
export function zastepczyProstokat(r: Ramka): ElementSceny[] {
  if (!(r.szer > 0.3 && r.wys > 0.3)) return [];
  const obrys = { kolor: SZARY_ZASTEPCZY, grubosc: 0.25, kreska: KRESKA_ZASTEPCZA };
  const x0 = r.x + 0.15;
  const y0 = r.y + 0.15;
  const x1 = r.x + r.szer - 0.15;
  const y1 = r.y + r.wys - 0.15;
  return [
    { typ: 'prostokat', x: x0, y: y0, szer: x1 - x0, wys: y1 - y0, obrys },
    { typ: 'linia', x1: x0, y1: y0, x2: x1, y2: y1, obrys },
    { typ: 'linia', x1: x0, y1: y1, x2: x1, y2: y0, obrys },
  ];
}

/**
 * Dane karty uzupełnione o wartości domyślne parametrów szablonu.
 * Niepusta wartość w danych karty ma pierwszeństwo.
 */
export function daneZParametrami(
  szablon: Szablon,
  dane: Record<string, string>,
): Record<string, string> {
  const wynik: Record<string, string> = {};
  for (const p of szablon.parametry ?? []) wynik[p.klucz] = p.domyslnie;
  for (const [k, v] of Object.entries(dane)) if (v.trim() !== '' || !(k in wynik)) wynik[k] = v;
  return wynik;
}

/** Napis z szablonu: stały albo wartość parametru (z danych karty lub domyślna). */
export function napis(n: NapisSzablonu | undefined, dane: Record<string, string>): string {
  if (n === undefined) return '';
  return typeof n === 'string' ? n : (dane[n.parametr] ?? '');
}

/**
 * Identyfikatory dzieci przełączników odmian, które na tej karcie są ukryte (z każdego
 * przełącznika widać jedno dziecko). Nieznana wartość w danych – ostrzeżenie i odmiana domyślna.
 */
export function ukryteOdmianyPrzelacznikow(
  korzen: Kontener,
  dane: Record<string, string>,
  ostrzezenia?: Ostrzezenie[],
): Set<string> {
  const ukryte = new Set<string>();
  const odwiedz = (w: Wezel) => {
    if (!czyKontener(w)) return;
    if (w.przelacznik) {
      const wartosc = w.przelacznik.klucz ? dane[w.przelacznik.klucz] : undefined;
      const { wezel, nieznana } = wybranaOdmiana(w, wartosc);
      // Pusty przełącznik (bez odmian) nie zgłasza wartości – nie ma czego wybierać.
      if (nieznana && w.dzieci.length > 0)
        ostrzezenia?.push({
          pole: w.nazwa || w.id,
          komunikat: 'nieznana-odmiana',
          szczegoly: wartosc!.trim(),
        });
      for (const d of w.dzieci) if (d !== wezel) ukryte.add(d.id);
      // Ukryte gałęzie nie są układane – ich przełączniki nie dają ostrzeżeń.
      if (wezel) odwiedz(wezel);
      return;
    }
    w.dzieci.forEach(odwiedz);
  };
  odwiedz(korzen);
  return ukryte;
}

/** Wartość pola z danych karty albo wartość stała/domyślna z szablonu. */
export function wartoscPola(pole: Pole, dane: Record<string, string>): string {
  const zDanych = pole.klucz !== undefined ? dane[pole.klucz] : undefined;
  if (zDanych !== undefined && zDanych.trim() !== '') return zDanych;
  switch (pole.typ) {
    case 'tekst':
    case 'wartosc':
      return napis(pole.tekst, dane);
    case 'obraz':
      return pole.zasob ?? '';
    case 'znaczniki':
      return String(pole.kolumny * pole.rzedy);
    case 'wpis':
      return '';
    case 'ikona':
      // Ikona bez klucza jest zawsze widoczna; z kluczem – gdy w danych coś jest.
      return pole.klucz !== undefined ? '' : '1';
    case 'separator':
      return '1';
    case 'tabela':
      // Tabela jest „pusta”, gdy wszystkie komórki wartości są puste.
      return kluczeTabeli(pole)
        .map((k) => dane[k] ?? '')
        .join('');
  }
}

export function czyPuste(pole: Pole, dane: Record<string, string>): boolean {
  // Pole do wpisania to sama ramka (i sufiks) – nigdy nie jest „puste”.
  if (pole.typ === 'wpis') return false;
  const v = wartoscPola(pole, dane).trim();
  if (pole.typ === 'znaczniki') return liczbaZnacznikow(v) === 0;
  return v === '';
}

export function trescPolaTekstowego(pole: PoleTekst, wartosc: string): Fragment[] {
  if (!wartosc) return [];
  const formatowane =
    pole.formatowanie === false
      ? [{ tekst: wartosc, styl: pole.styl }]
      : parsujFormatowanie(wartosc, pole.styl);
  return dodajNotacjeTekstu(formatowane, pole.listyNumerowane, pole.ikonyWTekscie);
}

export function fragmentyTekstu(
  pole: PoleTekst,
  wartosc: string,
  dane: Record<string, string>,
  ctx: KontekstRenderowania,
): Fragment[] {
  const tresc =
    ctx.kontynuacja?.poleId === pole.id
      ? ctx.kontynuacja.fragmenty
      : trescPolaTekstowego(pole, wartosc);
  const etykieta = pole.etykieta ? napis(pole.etykieta.tekst, dane) : '';
  if (!pole.etykieta || etykieta === '') return tresc;
  const styl = { ...pole.styl, ...pole.etykieta.styl };
  if (pole.etykieta.pozycja === 'pod') {
    return [...tresc, { tekst: (tresc.length > 0 ? '\n' : '') + etykieta, styl, etykieta: true }];
  }
  const odstep = pole.etykieta.pozycja === 'nad' ? '\n' : ' ';
  return [{ tekst: etykieta + (tresc.length > 0 ? odstep : ''), styl, etykieta: true }, ...tresc];
}

/** Etykieta wartości w kształcie (nad / pod), ułożona w jeden wiersz. */
export function etykietaWartosci(
  pole: PoleWartosc,
  dane: Record<string, string>,
  ctx: KontekstRenderowania,
): { uklad: UkladTekstu; fragmenty: Fragment[]; styl: StylTekstu; odstep: Mm } | undefined {
  const tekst = pole.etykieta ? napis(pole.etykieta.tekst, dane) : '';
  if (!pole.etykieta || tekst === '') return undefined;
  const styl = { ...pole.styl, ...pole.etykieta.styl };
  const fragmenty = [{ tekst, styl, etykieta: true }];
  return {
    uklad: ulozTekst(fragmenty, undefined, ctx.czcionki),
    fragmenty,
    styl,
    odstep: pole.etykieta.odstep ?? 0.5,
  };
}

/**
 * Podział ramki wartości na pasek etykiety (nad, pod albo obok) i obszar kształtu (tło, ramka,
 * treść). Kształt o stałych proporcjach jest potem wpisywany w ten obszar – etykieta zmienia tylko
 * jego wielkość, nie proporcje.
 */
export function podzialWartosci(
  pole: PoleWartosc,
  r: Ramka,
  dane: Record<string, string>,
  ctx: KontekstRenderowania,
): {
  ksztalt: Ramka;
  etykieta?: { ramka: Ramka; fragmenty: Fragment[]; styl: StylTekstu };
} {
  const e = etykietaWartosci(pole, dane, ctx);
  if (!e) return { ksztalt: r };
  const pozycja = pole.etykieta!.pozycja;
  if (pozycja === 'lewo' || pozycja === 'prawo') {
    // Etykieta obok zajmuje najwyżej 60% szerokości (dłuższa – zmniejszana), kształt nie znika.
    const s = Math.min(r.szer * 0.6, e.uklad.szerokosc);
    const reszta = Math.max(0, r.szer - s - e.odstep);
    const lewo = pozycja === 'lewo';
    return {
      ksztalt: { x: lewo ? r.x + r.szer - reszta : r.x, y: r.y, szer: reszta, wys: r.wys },
      etykieta: {
        ramka: { x: lewo ? r.x : r.x + r.szer - s, y: r.y, szer: s, wys: r.wys },
        fragmenty: e.fragmenty,
        styl: e.styl,
      },
    };
  }
  const h = Math.min(r.wys, e.uklad.wysokosc);
  const reszta = Math.max(0, r.wys - h - e.odstep);
  const nad = pozycja === 'nad';
  return {
    ksztalt: { x: r.x, y: nad ? r.y + r.wys - reszta : r.y, szer: r.szer, wys: reszta },
    etykieta: {
      ramka: { x: r.x, y: nad ? r.y : r.y + r.wys - h, szer: r.szer, wys: h },
      fragmenty: e.fragmenty,
      styl: e.styl,
    },
  };
}

/** Górny limit znaczników na jednej karcie (ochrona przed błędem w danych). */
export const MAKS_ZNACZNIKOW = 60;

/** Liczba znaczników z wartości: całkowita, od 0 do MAKS_ZNACZNIKOW. */
export function liczbaZnacznikow(v: string): number {
  const n = Math.floor(Number(v.replace(',', '.')));
  return Number.isFinite(n) ? Math.min(MAKS_ZNACZNIKOW, Math.max(0, n)) : 0;
}

/** Liczba kolumn i rzędów znaczników dla danej liczby. */
export function siatkaZnacznikow(kolumnyWzoru: number, rzedy: number, liczba: number) {
  const kolumny = Math.max(1, Math.floor(kolumnyWzoru));
  if (liczba === kolumny * rzedy) return { kolumny, rzedy };
  return { kolumny: Math.min(kolumny, liczba), rzedy: Math.ceil(liczba / kolumny) };
}
