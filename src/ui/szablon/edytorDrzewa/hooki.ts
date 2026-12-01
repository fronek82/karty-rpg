import { useEffect, useMemo, useRef } from 'react';
import type { DaneZasobow, Projekt } from '../../../model/projekt';
import type { Scena } from '../../../silnik/scena';
import { scenaDoSvg } from '../../../silnik/svg';
import type { ProjektWEdycji } from '../../useProjekt';
import { KLUCZ_WYSOKOSCI_STRUKTURY } from '../../../wspolne/ustawienia';

import type { RysujPodglad, ZasobyEdycji } from './typy';

/** Hooki i stałe edytora drzewa: podgląd, miniatura, skróty klawiszowe, wysokość Struktury. */

export const WYSOKOSC_STRUKTURY_DOMYSLNA = 240;
export const WYSOKOSC_STRUKTURY_MIN = 120;
export const WYSOKOSC_STRUKTURY_MAX = 600;
export const POZIOMY_ZOOM = [50, 75, 100, 125, 150, 175, 200] as const;

export function odczytajWysokoscStruktury(): number {
  try {
    const raw = window.localStorage.getItem(KLUCZ_WYSOKOSCI_STRUKTURY);
    const n = raw ? Number(raw) : NaN;
    if (Number.isFinite(n) && n >= WYSOKOSC_STRUKTURY_MIN && n <= WYSOKOSC_STRUKTURY_MAX) {
      return Math.round(n);
    }
  } catch {
    // Brak dostępu do localStorage.
  }
  return WYSOKOSC_STRUKTURY_DOMYSLNA;
}

export const wPolu = (e: Element | null) =>
  !!e &&
  (e.matches('input, textarea, select, [contenteditable="true"]') || !!e.closest('[role="menu"]'));

export function usePodglad(
  kluczRysunku: string,
  rysuj: RysujPodglad,
  przedrostekId: string,
  zasoby: ZasobyEdycji,
) {
  return useMemo(() => {
    if (!kluczRysunku) return undefined;
    try {
      const w = rysuj(kluczRysunku, {
        czcionki: zasoby.czcionki,
        obraz: (id) => zasoby.obrazy.get(id)?.info,
        ...(zasoby.elementy ? { elementy: zasoby.elementy } : {}),
      });
      return {
        ...w,
        svg: scenaDoSvg(w.scena, {
          adresObrazu: (id) => zasoby.obrazy.get(id)?.adres,
          przedrostekId,
        }),
      };
    } catch (e) {
      return { blad: e instanceof Error ? e.message : String(e) };
    }
  }, [kluczRysunku, rysuj, przedrostekId, zasoby.czcionki, zasoby.obrazy, zasoby.elementy]);
}

export async function zapiszMiniature(
  rodzaj: 'szablon' | 'rewers',
  projekt: Projekt,
  dane: DaneZasobow,
  id: string,
  scena: Scena,
) {
  const m = await import('../../miniaturaRewersu');
  if (rodzaj === 'szablon') await m.zapiszMiniatureSzablonu(projekt, dane, id, scena);
  else await m.zapiszMiniatureRewersu(projekt, dane, id, scena);
}

/**
 * Miniatura edytowanej karty na liście „Moje projekty”: sekundę po ostatniej zmianie podglądu
 * i przy opuszczeniu edytora (z ostatnim podglądem).
 */
export function useMiniatura(
  rodzaj: 'szablon' | 'rewers',
  edycja: ProjektWEdycji,
  id: string,
  jest: boolean,
  scena: Scena | undefined,
) {
  const { projekt, dane } = edycja;
  const aktualny = useRef<{ projekt: Projekt; dane: DaneZasobow; scena: Scena } | undefined>(
    undefined,
  );
  useEffect(() => {
    aktualny.current = jest && scena ? { projekt, dane, scena } : undefined;
  }, [projekt, dane, jest, scena]);
  useEffect(() => {
    if (!scena || !jest) return;
    const z = setTimeout(() => {
      void zapiszMiniature(rodzaj, projekt, dane, id, scena).catch(() => undefined);
    }, 1000);
    return () => clearTimeout(z);
  }, [rodzaj, scena, projekt, dane, jest, id]);
  useEffect(
    () => () => {
      const stan = aktualny.current;
      if (!stan) return;
      void zapiszMiniature(rodzaj, stan.projekt, stan.dane, id, stan.scena).catch(() => undefined);
    },
    [rodzaj, id],
  );
}

/**
 * Skróty klawiszowe edytora: Delete, Ctrl+D, Ctrl+Z / Ctrl+Y, Escape; strzałki w podglądzie;
 * drzewo: strzałki, Home/End, Shift+strzałka (dokłada do zaznaczenia), ←/→ (rodzic / pierwsze
 * dziecko), Alt+↑/↓ (przesuń), Spacja/Enter (Ctrl – dokłada / zdejmuje z zaznaczenia).
 */
export function useKlawiszeEdytora(obsluz: (e: KeyboardEvent) => void) {
  const klawisze = useRef(obsluz);
  useEffect(() => {
    klawisze.current = obsluz;
  });
  useEffect(() => {
    const f = (e: KeyboardEvent) => klawisze.current(e);
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);
}
