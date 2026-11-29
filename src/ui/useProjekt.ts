import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cofnij, ponow, pustaHistoria, zapamietaj, type Historia } from '../dane/historia';
import {
  czyZasobProjektu,
  przepiszObrazElementu,
  przepiszZasobyProjektu,
} from '../dane/bibliotekaUzytkownika';
import { BladDanych, ostrzezeniaProjektu } from '../dane/schemat';
import { rejestrZProjektu } from '../dane/pakiet';
import { czyKartkaZnormalizowana, normalizujKartki } from '../druk/normalizacja';
import { t } from '../i18n';
import type { DaneZasobow, Projekt } from '../model/projekt';
import { baza, przejmijNowyProjekt } from './bazaUI';
import { polaczElementy, useElementyOzdobne } from './useBiblioteka';
import { zasobyProjektu, type ZasobyProjektu } from './zasobyProjektu';

export type StanZapisu =
  | { stan: 'zapisano' }
  | { stan: 'niezapisane' }
  | { stan: 'zapisywanie' }
  | { stan: 'blad'; komunikat: string };

export interface ProjektWEdycji {
  projekt: Projekt;
  dane: DaneZasobow;
  zasoby: ZasobyProjektu;
  ostrzezenia: string[];
  zapis: StanZapisu;
  /** Czy projekt ma niezapisane zmiany (w trybie ręcznego zapisu lub po błędzie zapisu). */
  niezapisane: boolean;
  /** Natychmiast zapisuje bieżący stan projektu (i zmienione zasoby) do IndexedDB. */
  zapiszTeraz(): Promise<void>;
  /**
   * Zmiana samego dokumentu (dane kart, układ) – zapis do bazy z opóźnieniem (gdy `autozapis`)
   * albo oznaczenie niezapisanych zmian (gdy `autozapis: false`). `klucz` scala serię zmian
   * (np. pisanie w jednym polu) w jeden krok „Cofnij”.
   */
  zmien(f: (p: Projekt) => Projekt, opcje?: { klucz?: string }): void;
  cofnij(): void;
  ponow(): void;
  mozeCofnac: boolean;
  mozePonowic: boolean;
  /** Licznik zmian dokumentu (edycja, cofnięcie, ponowienie) – np. ważność „Cofnij” w komunikacie. */
  wersja: number;
  /**
   * Zmiana biblioteki zasobów (czcionki, obrazy). `f` dostaje NAJNOWSZY projekt i dane (nie te
   * z renderu), wynik od razu trafia do stanu. Przy `autozapis` zapis rusza natychmiast; przy
   * zapisie ręcznym czeka na `zapiszTeraz()`.
   */
  zmienZZasobami(
    f: (p: Projekt, dane: DaneZasobow) => { projekt: Projekt; dane: DaneZasobow },
  ): Promise<void>;
}

export type StanProjektu =
  | { stan: 'wczytywanie' }
  | { stan: 'blad'; komunikat: string }
  | ({ stan: 'gotowy' } & ProjektWEdycji);

const OPOZNIENIE_ZAPISU = 500;

const komunikat = (e: unknown) =>
  e instanceof BladDanych ? e.message : String(e instanceof Error ? e.message : e);

/** Normalizacja do modelu kartki z czcionkami z biblioteki projektu (zapasowa jak w podglądzie). */
function normalizujWczytany(p: Projekt, dane: DaneZasobow): Projekt {
  const { rejestr } = rejestrZProjektu(p, dane);
  const rodziny = rejestr.nazwyRodzin;
  rejestr.ustawZapasowa(p.role.tresc && rodziny.includes(p.role.tresc) ? p.role.tresc : rodziny[0]);
  const obrazy = new Map(
    p.zasoby.flatMap((z) => (z.rodzaj === 'obraz' ? [[z.id, z] as const] : [])),
  );
  return normalizujKartki(p, { czcionki: rejestr, obraz: (id) => obrazy.get(id) }).projekt;
}

/** Nowe zasoby i elementy widoku (wgrane w edytorze) – od razu do biblioteki użytkownika. */
async function dodajNoweDoBiblioteki(
  przed: Projekt,
  po: Projekt,
  dane: DaneZasobow,
): Promise<{ obrazy: Map<string, string>; elementy: Map<string, string> }> {
  const obrazy = new Map<string, string>();
  const elementy = new Map<string, string>();
  const byly = new Set(przed.zasoby.map((o) => o.id));
  const byloEl = new Set((przed.biblioteka?.ozdobniki ?? []).map((e) => e.id));
  const noweEl = (po.biblioteka?.ozdobniki ?? []).filter((e) => !byloEl.has(e.id));
  const ramki = new Set(
    noweEl.flatMap((e) => (e.ramka9?.zrodlo.typ === 'obraz' ? [e.ramka9.zrodlo.zasob] : [])),
  );
  for (const o of po.zasoby) {
    const d = dane.get(o.id);
    if (byly.has(o.id) || czyZasobProjektu(o) || !d) continue;
    const id = await baza().dodajZasobDoBiblioteki(o, d, { wewnetrzny: ramki.has(o.id) });
    if (id !== o.id && o.rodzaj === 'obraz') obrazy.set(o.id, id);
  }
  for (const e of noweEl) {
    const id = await baza().dodajElementDoBibliotekiUzytkownika(przepiszObrazElementu(e, obrazy));
    if (id !== e.id) elementy.set(e.id, id);
  }
  return { obrazy, elementy };
}

/** Ostatni zaplanowany zapis dowolnego projektu – lista projektów czeka na niego przed odczytem. */
let ostatniZapis: Promise<void> = Promise.resolve();
export const poOstatnimZapisie = (): Promise<void> => ostatniZapis.catch(() => undefined);

interface Biezacy {
  id: string;
  projekt: Projekt;
  dane: DaneZasobow;
  /** Dokument zmieniony od ostatniego udanego zapisu. */
  brudny: boolean;
  /** Projekt nie miał jeszcze pierwszego zapisu. */
  nowy: boolean;
  /** Biblioteka zasobów zmieniona – następny zapis musi zawierać bajty. */
  zasobyBrudne: boolean;
}

/**
 * Projekt otwarty do edycji. Źródłem prawdy jest ref `biezacy` (zmiany liczone synchronicznie,
 * bez efektów ubocznych w updaterach stanu); stan Reacta tylko go odzwierciedla. Zapisy idą
 * po kolei (łańcuch obietnic); błąd zapisu zostawia flagi „brudny”, więc kolejna zmiana albo
 * ręczny zapis ponawia zapis, a przeglądarka ostrzega przy zamykaniu karty.
 */
export function useProjekt(id: string, opcje: { autozapis?: boolean } = {}): StanProjektu {
  const autozapis = opcje.autozapis ?? true;
  const autozapisRef = useRef(autozapis);
  useEffect(() => {
    autozapisRef.current = autozapis;
  }, [autozapis]);

  const [widok, ustawWidok] = useState<
    { id: string; projekt: Projekt; dane: DaneZasobow } | { id: string; blad: string }
  >();
  const [zasoby, ustawZasoby] = useState<ZasobyProjektu>();
  const [zapis, ustawZapis] = useState<StanZapisu>({ stan: 'zapisano' });
  const biezacy = useRef<Biezacy | undefined>(undefined);
  const historia = useRef<Historia<Projekt>>(pustaHistoria());
  const [wersja, ustawWersje] = useState(0);
  const [stanHistorii, ustawStanHistorii] = useState({ cofnij: false, ponow: false });
  const odswiezHistorie = () =>
    ustawStanHistorii({
      cofnij: historia.current.przeszle.length > 0,
      ponow: historia.current.przyszle.length > 0,
    });
  const zegar = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const kolejka = useRef<Promise<void>>(Promise.resolve());

  const odswiez = () => {
    const b = biezacy.current;
    if (b) ustawWidok({ id: b.id, projekt: b.projekt, dane: b.dane });
  };

  /** Zapisuje bieżący stan (jeśli brudny). Obietnica odrzucona przy błędzie zapisu. */
  const zapiszTeraz = useCallback((): Promise<void> => {
    clearTimeout(zegar.current);
    const zadanie = kolejka.current.then(async () => {
      const b = biezacy.current;
      if (!b || !b.brudny) {
        if (b && !b.brudny) ustawZapis({ stan: 'zapisano' });
        return;
      }
      ustawZapis({ stan: 'zapisywanie' });
      const { projekt, dane } = b;
      const zZasobami = b.zasobyBrudne;
      b.brudny = false;
      b.zasobyBrudne = false;
      try {
        const mapy = await baza().zapisz(projekt, zZasobami ? dane : undefined, { dane });
        b.nowy = false;
        // Wgrany plik był już w bibliotece (ten sam skrót) – odwołania wskazują istniejący wpis.
        if (mapy && (mapy.obrazy.size > 0 || mapy.elementy.size > 0) && biezacy.current === b) {
          b.projekt = przepiszZasobyProjektu(b.projekt, mapy.obrazy, mapy.elementy);
          odswiez();
        }
        if (!biezacy.current?.brudny) ustawZapis({ stan: 'zapisano' });
      } catch (e) {
        // Zmiany czekają na ponowienie (kolejna edycja, ręczny zapis lub zamknięcie projektu).
        b.brudny = true;
        b.zasobyBrudne ||= zZasobami;
        ustawZapis({ stan: 'blad', komunikat: komunikat(e) });
        throw e;
      }
    });
    kolejka.current = zadanie.catch(() => undefined);
    ostatniZapis = kolejka.current;
    return zadanie;
  }, []);

  useEffect(() => {
    if (autozapis && biezacy.current?.brudny && !biezacy.current.nowy)
      void zapiszTeraz().catch(() => undefined);
  }, [autozapis, zapiszTeraz]);

  useEffect(() => {
    let aktywny = true;
    // Opóźnij przejęcie do mikrozadania, aby pominięty efekt (np. StrictMode) nie zużył projektu.
    Promise.resolve()
      .then(async () => {
        if (!aktywny) return;
        const szkic = przejmijNowyProjekt(id);
        const wczytany = szkic ?? (await baza().wczytaj(id));
        return { ...wczytany, nowy: szkic !== undefined };
      })
      .then(
        (wczytanyProjekt) => {
          if (!aktywny || !wczytanyProjekt) return;
          const { projekt: wczytany, zasoby: dane, nowy } = wczytanyProjekt;
          // Projekt sprzed edytora kartki – normalizacja (wydruk bez zmian) i zapis.
          let projekt: Projekt;
          try {
            projekt = czyKartkaZnormalizowana(wczytany)
              ? wczytany
              : normalizujWczytany(wczytany, dane);
          } catch (e) {
            ustawWidok({ id, blad: t('kartka.bladNormalizacji', { szczegoly: komunikat(e) }) });
            return;
          }
          const brudny = nowy || projekt !== wczytany;
          biezacy.current = { id, projekt, dane, brudny, nowy, zasobyBrudne: nowy };
          ustawWidok({ id, projekt, dane });
          if (nowy) ustawZapis({ stan: 'niezapisane' });
          else if (brudny) void zapiszTeraz().catch(() => undefined);
        },
        (e: unknown) => aktywny && ustawWidok({ id, blad: komunikat(e) }),
      );
    return () => {
      aktywny = false;
    };
  }, [id, zapiszTeraz]);

  // Zapis przy zamknięciu (tylko w trybie autozapisu); ostrzeżenie przeglądarki przy zamykaniu karty.
  useEffect(() => {
    const przedZamknieciem = (e: BeforeUnloadEvent) => {
      if (biezacy.current?.brudny) {
        if (autozapisRef.current && !biezacy.current.nowy)
          void zapiszTeraz().catch(() => undefined);
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', przedZamknieciem);
    return () => {
      window.removeEventListener('beforeunload', przedZamknieciem);
      if (autozapisRef.current && !biezacy.current?.nowy) void zapiszTeraz().catch(() => undefined);
    };
  }, [zapiszTeraz]);

  /** Ustawia nowy dokument (z edycji, cofnięcia albo normalizacji) i planuje zapis (jeśli autozapis). */
  const ustawDokument = useCallback(
    (nowy: Projekt) => {
      const b = biezacy.current;
      if (!b) return;
      ustawWersje((w) => w + 1);
      b.projekt = nowy;
      b.brudny = true;
      odswiez();
      clearTimeout(zegar.current);
      if (autozapisRef.current && !b.nowy) {
        ustawZapis({ stan: 'zapisywanie' });
        zegar.current = setTimeout(
          () => void zapiszTeraz().catch(() => undefined),
          OPOZNIENIE_ZAPISU,
        );
      } else {
        ustawZapis({ stan: 'niezapisane' });
      }
    },
    [zapiszTeraz],
  );

  const zmien = useCallback(
    (f: (p: Projekt) => Projekt, opcje: { klucz?: string } = {}) => {
      const b = biezacy.current;
      if (!b) return;
      const nowy = f(b.projekt);
      if (nowy === b.projekt) return;
      historia.current = zapamietaj(historia.current, b.projekt, opcje);
      odswiezHistorie();
      ustawDokument(nowy);
    },
    [ustawDokument],
  );

  const cofnijZmiane = useCallback(() => {
    const b = biezacy.current;
    const w = b && cofnij(historia.current, b.projekt);
    if (!w || !b) return;
    historia.current = w.historia;
    // Zmiana biblioteki – zapis razem z bajtami (trzymanymi w pamięci).
    if (w.stan.zasoby !== b.projekt.zasoby) b.zasobyBrudne = true;
    odswiezHistorie();
    ustawDokument(w.stan);
  }, [ustawDokument]);

  const ponowZmiane = useCallback(() => {
    const b = biezacy.current;
    const w = b && ponow(historia.current, b.projekt);
    if (!w || !b) return;
    historia.current = w.historia;
    // Zmiana biblioteki – zapis razem z bajtami (trzymanymi w pamięci).
    if (w.stan.zasoby !== b.projekt.zasoby) b.zasobyBrudne = true;
    odswiezHistorie();
    ustawDokument(w.stan);
  }, [ustawDokument]);

  const zmienZZasobami = useCallback<ProjektWEdycji['zmienZZasobami']>(
    async (f) => {
      const b = biezacy.current;
      if (!b) return;
      const wynik = f(b.projekt, b.dane); // błąd z `f` – stan bez zmian
      if (wynik.projekt === b.projekt && wynik.dane === b.dane) return;
      // Historia zostaje: bajty usuniętych zasobów zostają w pamięci (zapis bierze tylko opisane),
      // więc „Cofnij” może przywrócić zasób razem z jego bajtami.
      historia.current = zapamietaj(historia.current, b.projekt);
      odswiezHistorie();
      ustawWersje((w) => w + 1);
      const przed = b.projekt;
      b.projekt = wynik.projekt;
      b.dane = new Map([...b.dane, ...wynik.dane]);
      b.brudny = true;
      b.zasobyBrudne = true;
      odswiez();
      if (autozapisRef.current && !b.nowy) {
        ustawZapis({ stan: 'zapisywanie' });
        await zapiszTeraz();
      } else {
        ustawZapis({ stan: 'niezapisane' });
        // Zapis ręczny (Edytor kart): wgrane pliki trafiają do biblioteki od razu, nie dopiero
        // przy zapisie projektu – ten sam plik to istniejący wpis (odwołania przepisane).
        try {
          const mapy = await dodajNoweDoBiblioteki(przed, b.projekt, b.dane);
          if ((mapy.obrazy.size > 0 || mapy.elementy.size > 0) && biezacy.current === b) {
            b.projekt = przepiszZasobyProjektu(b.projekt, mapy.obrazy, mapy.elementy);
            odswiez();
          }
        } catch (e) {
          console.warn('Biblioteka: dodanie wgranych plików nie powiodło się', e);
        }
      }
    },
    [zapiszTeraz],
  );

  const gotowy = widok && widok.id === id && 'projekt' in widok ? widok : undefined;
  const projekt = gotowy?.projekt;
  const dane = gotowy?.dane;

  // Zasoby silnika (parsowanie czcionek, adresy blob:) tylko przy zmianie biblioteki lub szablonów;
  // role czcionek przypisywane do istniejącego rejestru (bez ponownego parsowania).
  const bibl = projekt?.zasoby;
  const biblioteka = projekt?.biblioteka;
  const szablony = projekt?.szablony;
  const projektRef = useRef(projekt);
  useEffect(() => {
    projektRef.current = projekt;
  });
  useEffect(() => {
    const p = projektRef.current;
    if (!bibl || !p || !dane) return;
    const z = zasobyProjektu(p, dane);
    ustawZasoby(z);
    return () => z.zwolnij();
    // Biblioteka zasobów zależy od zasobów i bajtów – nie od szablonów (te podmienia zRolami)
    // ani od biblioteki ozdobników (ta jest dokładana niżej, bez ponownego parsowania czcionek).
  }, [bibl, dane]);

  const role = projekt?.role;
  const zasobyBezElementow = useMemo(
    () => (zasoby && role && szablony ? zasoby.zRolami(role, szablony) : undefined),
    [zasoby, role, szablony],
  );
  // Własne elementy ozdobne osobno od zasobów: edycja biblioteki nie odtwarza czcionek, ale
  // dostaje nowy obiekt zasobów (pamięć wyrenderowanych kart kartki jest wtedy unieważniana).
  // Elementy biblioteki dodane lub zmienione po otwarciu projektu (np. w innej karcie, na stronie
  // Biblioteki) – od razu w podglądzie, bez ponownego wczytania projektu.
  const zywe = useElementyOzdobne().wlasne;
  const elementy = useMemo(
    () => polaczElementy(biblioteka?.ozdobniki ?? [], zywe),
    [biblioteka, zywe],
  );
  const zasobyZRolami = useMemo(
    () =>
      zasobyBezElementow && elementy && elementy.length > 0
        ? {
            ...zasobyBezElementow,
            zasoby: { ...zasobyBezElementow.zasoby, elementy },
          }
        : zasobyBezElementow,
    [zasobyBezElementow, elementy],
  );
  const talie = projekt?.talie;
  const ostrzezenia = useMemo(
    () => (projekt ? ostrzezeniaProjektu(projekt) : []),
    // Ostrzeżenia zależą od talii, szablonów, biblioteki i ról – nie od nazwy czy arkuszy.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [talie, szablony, bibl, role, biblioteka],
  );

  if (!widok || widok.id !== id) return { stan: 'wczytywanie' };
  if ('blad' in widok) return { stan: 'blad', komunikat: widok.blad };
  if (!zasobyZRolami || !projekt || !dane) return { stan: 'wczytywanie' };
  return {
    stan: 'gotowy',
    projekt,
    dane,
    zasoby: zasobyZRolami,
    ostrzezenia: [...ostrzezenia, ...zasobyZRolami.ostrzezenia],
    zapis,
    niezapisane: zapis.stan === 'niezapisane' || zapis.stan === 'blad',
    zapiszTeraz,
    zmien,
    zmienZZasobami,
    cofnij: cofnijZmiane,
    ponow: ponowZmiane,
    mozeCofnac: stanHistorii.cofnij,
    mozePonowic: stanHistorii.ponow,
    wersja,
  };
}

export const tekstZapisu = (z: StanZapisu): string =>
  z.stan === 'zapisano'
    ? t('projekt.zapisano')
    : z.stan === 'niezapisane'
      ? t('projekt.niezapisane')
      : z.stan === 'zapisywanie'
        ? t('projekt.zapisywanie')
        : t('projekt.bladZapisu', { komunikat: z.komunikat });
