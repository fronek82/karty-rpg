import { pt, PT_NA_MM, type Mm } from '../model/jednostki';
import type { Projekt } from '../model/projekt';
import { korzenieSzablonu, polaDrzewa, stylPola, type Karta, type Szablon } from '../model/szablon';

/**
 * Rozmiar tekstu ustawiany w kroku Karty (schemat 37). Dwa poziomy nadpisań zapisane w projekcie:
 * - `Szablon.rozmiaryTekstu` – wszystkie karty szablonu (tylko kopia w projekcie);
 * - `Karta.rozmiaryTekstu` – jedna karta; wygrywa z ustawieniem szablonu.
 * Klucz mapy to klucz danych pola. Szablon w „Moich szablonach” się nie zmienia.
 */

/** Granice i krok zmiany rozmiaru (pt). */
export const MIN_PT = 4;
export const MAX_PT = 72;
export const KROK_PT = 0.5;

/** Pole tekstowe karty, którego rozmiar można zmienić w kroku Karty. */
export interface PoleRozmiaru {
  klucz: string;
  nazwa: string;
  /** Rozmiar z szablonu (mm). */
  rozmiar: Mm;
  /** Pole z auto-dopasowaniem (`minRozmiar` mniejszy niż rozmiar). */
  auto: boolean;
}

export type ZrodloRozmiaru = 'szablon' | 'wszystkie' | 'karta';

const normalizujNazwe = (s: string) => s.trim().toLocaleLowerCase('pl');
/** Równe w krokach 0,5 pt (rozmiar z szablonu nie musi leżeć na siatce kroku). */
const rowne = (a: Mm, b: Mm) => naPt(a) === naPt(b);

/** Pola szablonu liczone raz na obiekt szablonu (szablony są niezmienne). */
const pamiecPol = new WeakMap<Szablon, PoleRozmiaru[]>();

/**
 * Pola tekstu i wartości z kluczem danych (pierwsze wystąpienie klucza we wszystkich układach;
 * kilka pól z tym samym kluczem dostaje jeden rozmiar).
 */
export function polaRozmiaruTekstu(s: Szablon): PoleRozmiaru[] {
  const zapis = pamiecPol.get(s);
  if (zapis) return zapis;
  const wynik = new Map<string, PoleRozmiaru>();
  for (const korzen of korzenieSzablonu(s))
    for (const pole of polaDrzewa(korzen)) {
      if ((pole.typ !== 'tekst' && pole.typ !== 'wartosc') || !pole.klucz) continue;
      if (wynik.has(pole.klucz)) continue;
      const styl = stylPola(s, pole);
      wynik.set(pole.klucz, {
        klucz: pole.klucz,
        nazwa: pole.nazwa || pole.klucz,
        rozmiar: styl.rozmiar,
        auto: styl.minRozmiar !== undefined && styl.minRozmiar < styl.rozmiar - 1e-9,
      });
    }
  const lista = [...wynik.values()];
  pamiecPol.set(s, lista);
  return lista;
}

/** Klucz pola w szablonie odpowiadającego polu z innego szablonu: ten sam klucz, potem nazwa. */
export function odpowiednikPola(
  s: Szablon,
  pole: Pick<PoleRozmiaru, 'klucz' | 'nazwa'>,
): string | undefined {
  const pola = polaRozmiaruTekstu(s);
  if (pola.some((p) => p.klucz === pole.klucz)) return pole.klucz;
  const nazwa = normalizujNazwe(pole.nazwa);
  return pola.find((p) => normalizujNazwe(p.nazwa) === nazwa)?.klucz;
}

/** Rozmiar pola na danym poziomie i jego źródło; `undefined` – szablon nie ma takiego pola. */
export function rozmiarPola(
  s: Szablon,
  karta: Pick<Karta, 'rozmiaryTekstu'> | undefined,
  klucz: string,
): { rozmiar: Mm; zrodlo: ZrodloRozmiaru } | undefined {
  const bazowe = polaRozmiaruTekstu(s).find((p) => p.klucz === klucz);
  if (!bazowe) return undefined;
  const zKarty = karta?.rozmiaryTekstu?.[klucz];
  if (zKarty !== undefined) return { rozmiar: zKarty, zrodlo: 'karta' };
  const zSzablonu = s.rozmiaryTekstu?.[klucz];
  if (zSzablonu !== undefined) return { rozmiar: zSzablonu, zrodlo: 'wszystkie' };
  return { rozmiar: bazowe.rozmiar, zrodlo: 'szablon' };
}

/** Rozmiar w mm przycięty do 4–72 pt i zaokrąglony do kroku 0,5 pt. */
export function zaokraglijRozmiar(mm: Mm): Mm {
  const p = Math.round((mm * PT_NA_MM) / KROK_PT) * KROK_PT;
  return pt(Math.min(MAX_PT, Math.max(MIN_PT, p)));
}

/** Rozmiar w pt (do wyświetlenia, z dokładnością do kroku). */
export const naPt = (mm: Mm): number => Math.round((mm * PT_NA_MM) / KROK_PT) * KROK_PT;

/** Czy zmiana o `kierunek` kroków jest możliwa (przyciski −/+ nieaktywne na granicach). */
export function moznaZmienic(mm: Mm, kierunek: -1 | 1): boolean {
  const p = naPt(mm);
  return kierunek < 0 ? p > MIN_PT + 1e-9 : p < MAX_PT - 1e-9;
}

/** Zmiana o krok w górę lub w dół (z przycięciem do granic). */
export const oKrok =
  (kierunek: -1 | 1) =>
  (mm: Mm): Mm =>
    zaokraglijRozmiar(pt(naPt(mm) + kierunek * KROK_PT));

/** Mapa bez pustych wpisów – `undefined`, gdy nic nie zostało. */
function mapaLubBrak(m: Record<string, Mm>): Record<string, Mm> | undefined {
  return Object.keys(m).length > 0 ? m : undefined;
}

function zMapa<T extends { rozmiaryTekstu?: Record<string, Mm> }>(
  obiekt: T,
  mapa: Record<string, Mm> | undefined,
): T {
  const { rozmiaryTekstu: _r, ...reszta } = obiekt;
  void _r;
  return (mapa ? { ...reszta, rozmiaryTekstu: mapa } : reszta) as T;
}

/**
 * Zmienia rozmiar pola w wybranych kartach (poziom „Ta karta” / „Zaznaczone karty”). Pole
 * w kartach innych szablonów – odpowiednik po kluczu albo nazwie; karty bez niego pomija.
 * `zmiana` dostaje rozmiar widoczny na karcie; `undefined` usuwa ustawienie karty. Rozmiar równy
 * temu z poziomu szablonu również usuwa ustawienie karty (karta znowu go dziedziczy).
 */
export function zmienRozmiarKart(
  projekt: Projekt,
  kartaIds: ReadonlySet<string>,
  pole: Pick<PoleRozmiaru, 'klucz' | 'nazwa'>,
  zmiana: (obecny: Mm) => Mm | undefined,
): Projekt {
  const szablony = new Map(projekt.szablony.map((s) => [s.id, s] as const));
  let zmieniono = false;
  const talie = projekt.talie.map((tl) => {
    const karty = tl.karty.map((k) => {
      if (!kartaIds.has(k.id)) return k;
      const s = szablony.get(k.szablonId);
      const klucz = s && odpowiednikPola(s, pole);
      if (!s || !klucz) return k;
      const obecny = rozmiarPola(s, k, klucz)!;
      const nowy = zmiana(obecny.rozmiar);
      const odziedziczony = rozmiarPola(s, undefined, klucz)!.rozmiar;
      const mapa = { ...k.rozmiaryTekstu };
      if (nowy === undefined || rowne(zaokraglijRozmiar(nowy), odziedziczony)) delete mapa[klucz];
      else mapa[klucz] = zaokraglijRozmiar(nowy);
      const wynik = zMapa(k, mapaLubBrak(mapa));
      if (JSON.stringify(wynik.rozmiaryTekstu) === JSON.stringify(k.rozmiaryTekstu)) return k;
      zmieniono = true;
      return wynik;
    });
    return karty.every((k, i) => k === tl.karty[i]) ? tl : { ...tl, karty };
  });
  return zmieniono ? { ...projekt, talie } : projekt;
}

/**
 * Zmienia rozmiar pola dla wszystkich kart szablonu w projekcie (kopia szablonu w projekcie).
 * `zmiana` dostaje rozmiar z tego poziomu; `undefined` albo rozmiar z szablonu usuwa ustawienie.
 */
export function zmienRozmiarSzablonu(
  projekt: Projekt,
  szablonId: string,
  klucz: string,
  zmiana: (obecny: Mm) => Mm | undefined,
): Projekt {
  let zmieniono = false;
  const szablony = projekt.szablony.map((s) => {
    if (s.id !== szablonId) return s;
    const bazowe = polaRozmiaruTekstu(s).find((p) => p.klucz === klucz);
    if (!bazowe) return s;
    const nowy = zmiana(s.rozmiaryTekstu?.[klucz] ?? bazowe.rozmiar);
    const mapa = { ...s.rozmiaryTekstu };
    if (nowy === undefined || rowne(zaokraglijRozmiar(nowy), bazowe.rozmiar)) delete mapa[klucz];
    else mapa[klucz] = zaokraglijRozmiar(nowy);
    const wynik = zMapa(s, mapaLubBrak(mapa));
    if (JSON.stringify(wynik.rozmiaryTekstu) === JSON.stringify(s.rozmiaryTekstu)) return s;
    zmieniono = true;
    return wynik;
  });
  return zmieniono ? { ...projekt, szablony } : projekt;
}

/**
 * Przepisuje klucze mapy rozmiarów według dopasowania pól (stary klucz → nowy); wpisy bez
 * odpowiednika znikają. Do „Aktualizuj karty” i „Przenieś na szablon…”.
 */
export function przepiszRozmiary(
  mapa: Record<string, Mm> | undefined,
  mapaKluczy: ReadonlyMap<string, string>,
): Record<string, Mm> | undefined {
  if (!mapa) return undefined;
  const wynik: Record<string, Mm> = {};
  for (const [klucz, rozmiar] of Object.entries(mapa)) {
    const nowy = mapaKluczy.get(klucz);
    if (nowy !== undefined) wynik[nowy] = rozmiar;
  }
  return mapaLubBrak(wynik);
}

/** Obiekt z przepisaną mapą rozmiarów (bez pola, gdy pusta). */
export function zPrzepisanymiRozmiarami<T extends { rozmiaryTekstu?: Record<string, Mm> }>(
  obiekt: T,
  mapaKluczy: ReadonlyMap<string, string>,
): T {
  if (!obiekt.rozmiaryTekstu) return obiekt;
  return zMapa(obiekt, przepiszRozmiary(obiekt.rozmiaryTekstu, mapaKluczy));
}

/** Szablon bez ustawień rozmiarów z projektu – do „Moich szablonów”, eksportu i skrótu. */
export function bezRozmiarowTekstu<T extends { rozmiaryTekstu?: Record<string, Mm> }>(s: T): T {
  return s.rozmiaryTekstu ? zMapa(s, undefined) : s;
}
