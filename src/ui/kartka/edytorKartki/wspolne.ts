import { useEffect, useState } from 'react';
import { type BladKartki, type Polozenie } from '../../../dane/kartka';
import { type WynikArkusza } from '../../../druk/arkusz';
import type { Arkusz } from '../../../model/arkusz';
import {
  czyKontener,
  korzenKarty,
  type Karta,
  type PoleObraz,
  type Talia,
  type Wezel,
} from '../../../model/szablon';
import { gry } from '../../../pakiety/gry';
import type { Pakiet } from '../../../pakiety/typy';
import type { ZasobyPakietu } from '../../zasoby';
import { type CelKolejnosci, type Geometria } from '../geometria';

/** Typy i drobne pomocnicze Edytora kart (kartka Mausrittera) i ekranu Druk. */

export type Zaznaczenie =
  | { rodzaj: 'karty'; arkuszId: string; ids: string[] }
  | { rodzaj: 'naglowek'; arkuszId: string; id: string }
  | undefined;

export type Gest =
  | {
      rodzaj: 'karty';
      arkuszId: string;
      stronaStart: number;
      slotStart: { kolumna: number; rzad: number };
      ids: string[];
      klik: string;
      x0: number;
      y0: number;
      ruch: boolean;
      o?: Polozenie;
      blad?: BladKartki;
      /** Dotyk: przeciąganie dopiero po przytrzymaniu; wcześniejszy ruch przewija stronę. */
      dotyk?: { t0: number; x: number; y: number; przewijanie: boolean };
    }
  | {
      rodzaj: 'obszar';
      arkuszId: string;
      strona: number;
      start?: { kolumna: number; rzad: number };
      koniec?: { kolumna: number; rzad: number };
      slot?: { kolumna: number; rzad: number };
      shift: boolean;
      x0: number;
      y0: number;
      ruch: boolean;
      dotyk?: boolean;
    }
  | {
      /** Tryb mieszany: przeciągnięcie karty zmienia kolejność (wskaźnik wstawienia). */
      rodzaj: 'kolejnosc';
      arkuszId: string;
      ids: string[];
      klik: string;
      x0: number;
      y0: number;
      ruch: boolean;
      cel?: CelKolejnosci;
      dotyk?: { t0: number; x: number; y: number; przewijanie: boolean };
    }
  | {
      rodzaj: 'obraz';
      arkuszId: string;
      taliaId: string;
      kartaId: string;
      poleId: string;
      x0: number;
      y0: number;
      mmNaPx: number;
    };

export interface Kartka {
  arkusz: Arkusz;
  talia: Talia;
  wynik?: WynikArkusza;
  geometria?: Geometria;
  svg: string[];
  svgRewersow?: string[];
  pusteRewersy?: boolean[];
  blad?: string;
}

/** Tryb wyboru zakresu arkuszy w sekcji „Wydruk próbny” (stan wyłącznie w UI). */
export type TrybZakresuDruku = 'wszystkie' | 'pierwszy' | 'zakres';

export interface StanZakresuDruku {
  tryb: TrybZakresuDruku;
  od: number;
  do: number;
}

export const PROG_RUCHU = 4;
/** Suma przesunięć kółka (px) z Ctrl na jeden stopień powiększenia – szczypanie na gładziku. */
export const PROG_KOLKA_POWIEKSZENIA = 50;
/** Na dotyku karta „podnosi się” po tylu ms przytrzymania (wcześniejszy ruch przewija). */
export const PRZYTRZYMANIE_MS = 300;

/** Pakiet gry projektu (typy kart, gotowe układy) – ładowany z rejestru gier. */
export function usePakiet(id: string | undefined): Pakiet | undefined {
  const [pakiet, ustawPakiet] = useState<{ id: string; p: Pakiet }>();
  useEffect(() => {
    const gra = gry.find((g) => g.id === id);
    if (!gra?.pakiet) return;
    let aktywny = true;
    void gra.pakiet().then((p) => aktywny && ustawPakiet({ id: gra.id, p }));
    return () => {
      aktywny = false;
    };
  }, [id]);
  return pakiet && pakiet.id === id ? pakiet.p : undefined;
}

export function poleObrazu(k: Karta, z: ZasobyPakietu): PoleObraz | undefined {
  const s = z.szablony.get(k.szablonId);
  if (!s) return undefined;
  const szukaj = (w: Wezel): PoleObraz | undefined =>
    czyKontener(w) ? w.dzieci.map(szukaj).find(Boolean) : w.typ === 'obraz' ? w : undefined;
  return szukaj(korzenKarty(s, k));
}

/** Fokus na elemencie po najbliższym odświeżeniu widoku (np. nowa karta, slot po zamknięciu menu). */
export const fokusPo = (selektor: string) =>
  requestAnimationFrame(() => document.querySelector<HTMLElement>(selektor)?.focus());

export const wPolu = (e: Element | null) =>
  !!e &&
  (e.matches('input, textarea, select, [contenteditable="true"]') || !!e.closest('[role="menu"]'));
