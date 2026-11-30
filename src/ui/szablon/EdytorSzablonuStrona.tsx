import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  dodajRewersZPaczki,
  eksportujRewers,
  eksportujSzablon,
  importujRewers,
  importujSzablon,
  ROZSZERZENIE_SZABLONU,
} from '../../dane/archiwum';
import { roleSzablonu, type WpisSzablonu } from '../../dane/bibliotekaSzablonow';
import {
  czyZasobProjektu,
  przepiszObrazElementu,
  przepiszZasobyProjektu,
} from '../../dane/bibliotekaUzytkownika';
import { cofnij, ponow, pustaHistoria, zapamietaj, type Historia } from '../../dane/historia';
import { projektZPakietu } from '../../dane/pakiet';
import { BladDanych } from '../../dane/schemat';
import { dodajSzablonZKartka, PAKIET_WLASNY, pakietWlasny } from '../../dane/wlasneKarty';
import { t, tn } from '../../i18n';
import type { DaneZasobow, Projekt } from '../../model/projekt';
import { baza, nowyProjektZSzablonowBiblioteki } from '../bazaUI';
import { zapiszMiniatureWpisuSzablonu } from '../miniaturaRewersu';
import { OknoModalne } from '../OknoModalne';
import { usePasekKomunikatu } from '../PasekKomunikatu';
import { nazwaPliku } from '../pliki';
import { zapiszZakladkeStart } from '../start/ListaProjektow';
import { polaczElementy, useElementyOzdobne } from '../useBiblioteka';
import type { ProjektWEdycji, StanZapisu } from '../useProjekt';
import { zasobyProjektu } from '../zasobyProjektu';
import { BlokadaEdytora } from './BlokadaEdytora';
import type { PlikSzablonuEdytora, TrybBibliotekiEdytora } from './EdytorDrzewa';
import { EdytorKarty } from './EdytorKarty';

async function pobierzCzcionke(plik: string): Promise<Uint8Array> {
  const odp = await fetch(`${import.meta.env.BASE_URL}czcionki/${plik}`);
  if (!odp.ok) throw new Error(`${plik}: HTTP ${odp.status}`);
  return new Uint8Array(await odp.arrayBuffer());
}

/** Nowe zasoby i ozdobniki wgrane podczas edycji szablonu trafiają od razu do biblioteki użytkownika. */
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

interface ZaladowanySzablon {
  wpis: WpisSzablonu;
  liczbaKopii: number;
  powrotHref: string;
  powrotEtykieta: string;
}

type WczytanySzablon = Omit<ZaladowanySzablon, 'powrotHref' | 'powrotEtykieta'>;

type StanSzablonuBiblioteki =
  | { typ: 'ladowanie' }
  | { typ: 'blad'; komunikat: string }
  | { typ: 'gotowy'; dane: ZaladowanySzablon; edycja: ProjektWEdycji };

interface StanEdycjiSzablonu {
  projekt: Projekt;
  dane: DaneZasobow;
  historia: Historia<Projekt>;
  wersja: number;
  niezapisane: boolean;
}

export function useSzablonBiblioteki(id: string, zapytanie?: string): StanSzablonuBiblioteki {
  const [stan, ustawStan] = useState<
    | { typ: 'ladowanie' }
    | { typ: 'blad'; komunikat: string }
    | { typ: 'gotowy'; dane: WczytanySzablon }
  >({ typ: 'ladowanie' });

  const [ed, ustawEdStan] = useState<StanEdycjiSzablonu>();
  const [zapis, ustawZapis] = useState<StanZapisu>({ stan: 'zapisano' });
  // Wersja, przy której zapis się nie udał – po kolejnej edycji pasek pokazuje „niezapisane”.
  const [bladPrzyWersji, ustawBladPrzyWersji] = useState<number>();

  const refEd = useRef<StanEdycjiSzablonu | undefined>(undefined);
  const refWpis = useRef<WpisSzablonu | undefined>(undefined);
  const { wlasne: wlasneElementy } = useElementyOzdobne();

  // Stan edycji zmieniany zawsze przez `ustawEd`: ref jest aktualny od razu (bez czekania na
  // render), więc zapis (Ctrl+S) i zmiany z zasobami widzą ostatnią edycję.
  const ustawEd = useCallback(
    (
      z:
        | StanEdycjiSzablonu
        | undefined
        | ((pop: StanEdycjiSzablonu | undefined) => StanEdycjiSzablonu | undefined),
    ) => {
      const nowy = typeof z === 'function' ? z(refEd.current) : z;
      if (nowy === refEd.current) return;
      refEd.current = nowy;
      ustawEdStan(nowy);
    },
    [],
  );

  // Ostrzeżenie przeglądarki przy zamknięciu karty z niezapisanymi zmianami (jak w useProjekt).
  useEffect(() => {
    const przedZamknieciem = (e: BeforeUnloadEvent) => {
      if (refEd.current?.niezapisane) e.preventDefault();
    };
    window.addEventListener('beforeunload', przedZamknieciem);
    return () => window.removeEventListener('beforeunload', przedZamknieciem);
  }, []);

  useEffect(() => {
    let aktywny = true;

    void (async () => {
      try {
        const wpis = await baza().szablonBiblioteki(id);
        if (!aktywny) return;
        if (!wpis) {
          ustawStan({ typ: 'blad', komunikat: t('szablony.nieZnaleziono') });
          return;
        }

        const kopie = await baza().projektyZKopiaSzablonu(wpis.id);
        if (!aktywny) return;

        // Syntetyczny projekt nośny dla EdytorKarty (czcionki domyślne + zasoby globalne).
        const bazowy = await projektZPakietu(
          pakietWlasny([]),
          pobierzCzcionke,
          () => Promise.reject(new Error('brak obrazów')),
          `szablon-edytor:${wpis.id}`,
        );
        const syntetyczny: Projekt = {
          ...bazowy.projekt,
          nazwa: wpis.nazwa,
          pakiet: PAKIET_WLASNY,
          role: { ...bazowy.projekt.role, ...wpis.role },
          szablony: wpis.rodzaj === 'awers' && wpis.szablon ? [wpis.szablon] : [],
          ...(wpis.rodzaj === 'rewers' && wpis.rewers ? { rewersy: [wpis.rewers] } : {}),
        };
        const zGlobalnymi = await baza().widokProjektu(syntetyczny, bazowy.zasoby);
        if (!aktywny) return;

        refWpis.current = wpis;
        ustawEd({
          projekt: zGlobalnymi.projekt,
          dane: zGlobalnymi.zasoby,
          historia: pustaHistoria(),
          wersja: 0,
          niezapisane: false,
        });
        ustawZapis({ stan: 'zapisano' });
        ustawStan({
          typ: 'gotowy',
          dane: { wpis, liczbaKopii: kopie.length },
        });
      } catch (e) {
        if (!aktywny) return;
        ustawStan({
          typ: 'blad',
          komunikat: e instanceof Error ? e.message : String(e),
        });
      }
    })();

    return () => {
      aktywny = false;
    };
    // Zmiana samego `?powrot=` nie wczytuje szablonu od nowa (nie gubi niezapisanych zmian).
  }, [id, ustawEd]);

  // Kontekst powrotu: z projektu (?powrot=/projekt/<pid>/karty) albo do „Moich szablonów”.
  const [powrot, ustawPowrot] = useState<{ powrotHref: string; powrotEtykieta: string }>();
  useEffect(() => {
    let aktywny = true;
    void (async () => {
      const parametry = new URLSearchParams(zapytanie ?? '');
      const powrotParam = parametry.get('powrot') ?? '';
      let powrotHref = '#/';
      let powrotEtykieta = t('szablony.powrotDoSzablonow');
      const dopasowanieProjektu = /^\/projekt\/([^/]+)/.exec(powrotParam);
      if (dopasowanieProjektu) {
        let projektId: string | undefined;
        try {
          projektId = decodeURIComponent(dopasowanieProjektu[1]!);
        } catch {
          projektId = undefined;
        }
        if (projektId) {
          const lista = await baza().lista();
          const znaleziony = lista.find((p) => p.id === projektId);
          const istnieje = znaleziony || (await baza().istnieje(projektId));
          if (!aktywny) return;
          if (istnieje) powrotHref = `#${powrotParam}`;
          else zapiszZakladkeStart('projekty');
          powrotEtykieta = znaleziony
            ? t('szablony.wrocDoProjektu', { nazwa: znaleziony.nazwa })
            : t('ui2.projektyPowrot');
        }
      } else {
        zapiszZakladkeStart('szablony');
      }
      if (!aktywny) return;

      ustawPowrot({ powrotHref, powrotEtykieta });
    })().catch(() => {
      if (aktywny)
        ustawPowrot({ powrotHref: '#/', powrotEtykieta: t('szablony.powrotDoSzablonow') });
    });
    return () => {
      aktywny = false;
    };
  }, [zapytanie]);

  const projektZElementami = useMemo(() => {
    if (!ed) return undefined;
    const polaczone = polaczElementy(ed.projekt.biblioteka?.ozdobniki ?? [], wlasneElementy);
    return polaczone.length > 0
      ? { ...ed.projekt, biblioteka: { ...ed.projekt.biblioteka, ozdobniki: polaczone } }
      : ed.projekt;
  }, [ed, wlasneElementy]);

  const daneZasobow = ed?.dane;

  const zasoby = useMemo(() => {
    if (!projektZElementami || !daneZasobow) return undefined;
    const z = zasobyProjektu(projektZElementami, daneZasobow);
    const elementy = projektZElementami.biblioteka?.ozdobniki;
    return elementy ? { ...z, zasoby: { ...z.zasoby, elementy } } : z;
  }, [projektZElementami, daneZasobow]);
  useEffect(() => () => zasoby?.zwolnij(), [zasoby]);

  const zmien = useCallback(
    (f: (p: Projekt) => Projekt, opcje?: { klucz?: string }) => {
      ustawEd((pop) => {
        if (!pop) return pop;
        const nowy = f(pop.projekt);
        if (nowy === pop.projekt) return pop;
        return {
          ...pop,
          projekt: nowy,
          historia: zapamietaj(pop.historia, pop.projekt, opcje),
          wersja: pop.wersja + 1,
          niezapisane: true,
        };
      });
    },
    [ustawEd],
  );

  const zmienZZasobami = useCallback(
    async (f: (p: Projekt, d: DaneZasobow) => { projekt: Projekt; dane: DaneZasobow }) => {
      const biezacy = refEd.current;
      if (!biezacy) return;
      const wynik = f(biezacy.projekt, biezacy.dane);
      // Zmiana jest widoczna od razu (nowe zasoby z tymczasowymi id), więc edycje zrobione
      // w trakcie dodawania zasobów do biblioteki nie giną.
      const po: StanEdycjiSzablonu = {
        projekt: wynik.projekt,
        dane: wynik.dane,
        historia: zapamietaj(biezacy.historia, biezacy.projekt),
        wersja: biezacy.wersja + 1,
        niezapisane: true,
      };
      ustawEd(po);
      let dodane: Awaited<ReturnType<typeof dodajNoweDoBiblioteki>>;
      try {
        dodane = await dodajNoweDoBiblioteki(biezacy.projekt, wynik.projekt, wynik.dane);
      } catch (e) {
        // Jak dotąd: nieudane dodanie zasobów nie zmienia szablonu (o ile nic nie edytowano potem).
        if (refEd.current === po) ustawEd(biezacy);
        throw e;
      }
      if (dodane.obrazy.size === 0 && dodane.elementy.size === 0) return;
      // Tymczasowe id zastępujemy id z biblioteki w bieżącym stanie i w historii.
      const przepisz = (p: Projekt) => przepiszZasobyProjektu(p, dodane.obrazy, dodane.elementy);
      ustawEd((pop) => {
        if (!pop) return pop;
        const noweDane = new Map(pop.dane);
        for (const [staryId, nowyId] of dodane.obrazy) {
          const b = noweDane.get(staryId);
          if (b) {
            noweDane.delete(staryId);
            noweDane.set(nowyId, b);
          }
        }
        return {
          ...pop,
          projekt: przepisz(pop.projekt),
          dane: noweDane,
          historia: {
            ...pop.historia,
            przeszle: pop.historia.przeszle.map(przepisz),
            przyszle: pop.historia.przyszle.map(przepisz),
          },
        };
      });
    },
    [ustawEd],
  );

  const cofnijEdycje = useCallback(() => {
    ustawEd((pop) => {
      if (!pop) return pop;
      const po = cofnij(pop.historia, pop.projekt);
      if (!po) return pop;
      return {
        ...pop,
        projekt: po.stan,
        historia: po.historia,
        wersja: pop.wersja + 1,
        niezapisane: true,
      };
    });
  }, [ustawEd]);

  const ponowEdycje = useCallback(() => {
    ustawEd((pop) => {
      if (!pop) return pop;
      const po = ponow(pop.historia, pop.projekt);
      if (!po) return pop;
      return {
        ...pop,
        projekt: po.stan,
        historia: po.historia,
        wersja: pop.wersja + 1,
        niezapisane: true,
      };
    });
  }, [ustawEd]);

  const zapiszTeraz = useCallback(async () => {
    const wpis = refWpis.current;
    const biezacy = refEd.current;
    if (!wpis || !biezacy) return;
    const wersjaPrzed = biezacy.wersja;
    const { projekt } = biezacy;
    ustawZapis({ stan: 'zapisywanie' });
    try {
      let zaktualizowany: WpisSzablonu;
      if (wpis.rodzaj === 'awers') {
        const sz = projekt.szablony[0];
        if (!sz) throw new BladDanych(t('szablony.nieZnaleziono'));
        zaktualizowany = await baza().zapiszSzablonWBibliotece({
          ...wpis,
          nazwa: sz.nazwa,
          szablon: sz,
          role: roleSzablonu(sz, projekt.role),
        });
      } else {
        const rw = projekt.rewersy?.[0];
        if (!rw) throw new BladDanych(t('szablony.nieZnaleziono'));
        zaktualizowany = await baza().zapiszSzablonWBibliotece({
          ...wpis,
          nazwa: rw.nazwa,
          rewers: rw,
          role: roleSzablonu(rw, projekt.role),
        });
      }
      refWpis.current = zaktualizowany;
      await zapiszMiniatureWpisuSzablonu(zaktualizowany).catch(() => undefined);
      // Oznacz jako zapisane tylko jeśli użytkownik nie wprowadził kolejnych zmian podczas zapisu.
      if (refEd.current?.wersja === wersjaPrzed) {
        ustawEd((pop) =>
          pop && pop.wersja === wersjaPrzed ? { ...pop, niezapisane: false } : pop,
        );
        ustawZapis({ stan: 'zapisano' });
      } else {
        ustawZapis({ stan: 'niezapisane' });
      }
    } catch (e) {
      ustawBladPrzyWersji(refEd.current?.wersja);
      ustawZapis({
        stan: 'blad',
        komunikat: e instanceof Error ? e.message : String(e),
      });
      throw e;
    }
  }, [ustawEd]);

  if (stan.typ === 'blad') return stan;
  if (stan.typ === 'ladowanie' || !ed || !projektZElementami || !zasoby || !powrot) {
    return { typ: 'ladowanie' };
  }
  const stanZapisuEfektywny: StanZapisu =
    zapis.stan === 'zapisywanie' || (zapis.stan === 'blad' && bladPrzyWersji === ed.wersja)
      ? zapis
      : ed.niezapisane
        ? { stan: 'niezapisane' }
        : { stan: 'zapisano' };

  const edycja: ProjektWEdycji = {
    projekt: projektZElementami,
    dane: ed.dane,
    zasoby,
    ostrzezenia: [],
    zapis: stanZapisuEfektywny,
    niezapisane: ed.niezapisane,
    zapiszTeraz,
    zmien,
    cofnij: cofnijEdycje,
    ponow: ponowEdycje,
    mozeCofnac: ed.historia.przeszle.length > 0,
    mozePonowic: ed.historia.przyszle.length > 0,
    wersja: ed.wersja,
    zmienZZasobami,
  };
  return {
    typ: 'gotowy',
    dane: { ...stan.dane, ...powrot },
    edycja,
  };
}

/**
 * Samodzielny edytor szablonu lub tyłu poza projektem (`#/szablon/<id>`, Plan S, S4, sekcja 5.4).
 * Działa bezpośrednio na tabeli `szablony` („Moje szablony”) bez ruszania kopii w projektach.
 */
export function EdytorSzablonuStrona({ id, zapytanie }: { id: string; zapytanie?: string }) {
  const stan = useSzablonBiblioteki(id, zapytanie);
  const [kopiaWlasna, ustawKopieWlasna] = useState<{ adres: string; tekst: string }>();
  const [potwierdzUsuniecie, ustawPotwierdzUsuniecie] = useState(false);
  const [trwaZakladanie, ustawTrwaZakladanie] = useState(false);
  const zakladanieRef = useRef(false);
  const { pasek: pasekKomunikatu, pokaz: pokazKomunikat } = usePasekKomunikatu();

  if (stan.typ === 'blad') {
    return (
      <section className="tresc">
        <h1>{t('projekt.bladTytul')}</h1>
        <p role="alert" className="uwaga">
          {stan.komunikat}
        </p>
        <a href="#/">{t('szablony.powrotDoSzablonow')}</a>
      </section>
    );
  }
  if (stan.typ === 'ladowanie') {
    return <p className="tresc">{t('projekty.wczytywanie')}</p>;
  }

  const { edycja } = stan;
  const { wpis, liczbaKopii, powrotHref, powrotEtykieta } = stan.dane;
  const strona = wpis.rodzaj === 'rewers' ? 'tyl' : 'przod';
  const idKarty =
    strona === 'przod'
      ? (edycja.projekt.szablony[0]?.id ?? wpis.id)
      : (edycja.projekt.rewersy?.[0]?.id ?? wpis.id);
  const biezacaNazwa =
    strona === 'przod'
      ? (edycja.projekt.szablony[0]?.nazwa ?? wpis.nazwa)
      : (edycja.projekt.rewersy?.[0]?.nazwa ?? wpis.nazwa);

  const sufiksZapytania = zapytanie ? `?${zapytanie}` : '';

  const duplikujWlasne = () => {
    void (async () => {
      const p = edycja.projekt;
      const dodany =
        strona === 'przod' && p.szablony[0]
          ? await baza().dodajSzablonDoBiblioteki(
              p.szablony[0],
              roleSzablonu(p.szablony[0], p.role),
              { bezDeduplikacji: true },
            )
          : p.rewersy?.[0]
            ? await baza().dodajRewersDoBiblioteki(
                p.rewersy[0],
                roleSzablonu(p.rewersy[0], p.role),
                { bezDeduplikacji: true },
              )
            : undefined;
      if (!dodany) return;
      const nowyWpis = await baza().szablonBiblioteki(dodany.id);
      if (nowyWpis) await zapiszMiniatureWpisuSzablonu(nowyWpis).catch(() => undefined);
      ustawKopieWlasna({
        adres: `#/szablon/${encodeURIComponent(dodany.id)}${sufiksZapytania}`,
        tekst:
          strona === 'tyl'
            ? t('rewers.otworzKopie', { nazwa: nowyWpis?.nazwa ?? wpis.nazwa })
            : t('szablony.otworzKopie', { nazwa: nowyWpis?.nazwa ?? wpis.nazwa }),
      });
    })();
  };

  const wykonajUsuniecie = () => {
    void (async () => {
      await baza().usunSzablonZBiblioteki(wpis.id);
      zapiszZakladkeStart('szablony');
      window.location.hash = powrotHref;
    })();
  };

  const plikSzablonuWlasny: PlikSzablonuEdytora = {
    eksportuj: () => {
      const p = edycja.projekt;
      const d = edycja.dane;
      if (strona === 'przod') {
        const { bajty, ostrzezenia } = eksportujSzablon(p, d, idKarty);
        const nazwa = p.szablony[0]?.nazwa ?? wpis.nazwa;
        return { bajty, nazwa: nazwaPliku(nazwa, ROZSZERZENIE_SZABLONU), ostrzezenia };
      }
      const bajty = eksportujRewers(p, d, idKarty);
      const nazwa = p.rewersy?.[0]?.nazwa ?? wpis.nazwa;
      return { bajty, nazwa: nazwaPliku(nazwa, ROZSZERZENIE_SZABLONU), ostrzezenia: [] };
    },
    importuj: async (bajty) => {
      if (strona === 'przod') {
        const paczka = importujSzablon(bajty);
        if (paczka.rewers) {
          await baza().importujSzablonDoBiblioteki(bajty, { jako: 'rewers' });
        }
        let nazwaImportu = paczka.szablon.nazwa;
        let ostrzezenia: string[] = [];
        await edycja.zmienZZasobami((p, d) => {
          const w = dodajSzablonZKartka(p, d, { ...paczka, rewers: undefined });
          const dodany = w.projekt.szablony.find((s) => s.id === w.szablonId);
          if (!dodany) return { projekt: p, dane: d };
          nazwaImportu = dodany.nazwa;
          ostrzezenia = w.ostrzezenia;
          return {
            projekt: {
              ...w.projekt,
              szablony: [{ ...dodany, id: idKarty }],
            },
            dane: w.zasoby,
          };
        });
        return {
          adres: '',
          tekst: t('szablony.zastapiono', { nazwa: nazwaImportu }),
          ostrzezenia,
        };
      }
      const paczka = importujRewers(bajty);
      let nazwaImportu = paczka.rewers.nazwa;
      await edycja.zmienZZasobami((p, d) => {
        const w = dodajRewersZPaczki(p, d, paczka);
        const dodany = w.projekt.rewersy?.find((r) => r.id === w.rewersId);
        if (!dodany) return { projekt: p, dane: d };
        nazwaImportu = dodany.nazwa;
        return {
          projekt: {
            ...w.projekt,
            rewersy: [{ ...dodany, id: idKarty }],
          },
          dane: w.dane,
        };
      });
      return {
        adres: '',
        tekst: t('szablony.zastapiono', { nazwa: nazwaImportu }),
        ostrzezenia: [],
      };
    },
  };

  // Nowy projekt z tym szablonem (przód) albo z tym tyłem jako tyłem talii; otwiera krok Karty.
  // Niezapisane zmiany najpierw trafiają do „Moich szablonów” – projekt dostaje ich kopię.
  const zrobKarty = async () => {
    // Ref, nie stan: dwa kliknięcia w tym samym ticku nie założą dwóch projektów.
    if (zakladanieRef.current) return;
    zakladanieRef.current = true;
    ustawTrwaZakladanie(true);
    try {
      if (edycja.niezapisane) await edycja.zapiszTeraz();
      const id = await nowyProjektZSzablonowBiblioteki(
        strona === 'przod'
          ? { nazwa: biezacaNazwa, szablonIds: [wpis.id] }
          : { nazwa: biezacaNazwa, szablonIds: [], tylId: wpis.id },
      );
      window.location.hash = `#/projekt/${encodeURIComponent(id)}/karty`;
    } catch (e) {
      zakladanieRef.current = false;
      ustawTrwaZakladanie(false);
      pokazKomunikat({
        tekst: t('szablony.bladZrobKarty', { powod: e instanceof Error ? e.message : String(e) }),
      });
    }
  };

  const trybBiblioteki: TrybBibliotekiEdytora = {
    etykietaPowrotu: powrotEtykieta,
    hrefPowrotu: powrotHref,
    ...(liczbaKopii > 0 ? { dopisekKopii: tn('szablony.dopisekKopii', liczbaKopii) } : {}),
    onUsun: () => ustawPotwierdzUsuniecie(true),
    akcjaGlowna: (
      <button
        type="button"
        className="ui2-przycisk-glowny"
        disabled={trwaZakladanie}
        aria-busy={trwaZakladanie}
        data-testid="zrob-karty-z-szablonu"
        onClick={() => void zrobKarty()}
      >
        {t(strona === 'przod' ? 'szablony.zrobKarty' : 'szablony.zrobKartyZTylem')}
      </button>
    ),
  };

  return (
    <>
      {/* Od „Zrób karty…” do przejścia do kroku Karty edytor jest zablokowany: projekt dostaje
          kopię szablonu z chwili zapisu, więc późniejsze zmiany by przepadły. */}
      <BlokadaEdytora aktywna={trwaZakladanie}>
        <EdytorKarty
          key={`${strona}:${idKarty}`}
          edycja={edycja}
          strona={strona}
          id={idKarty}
          trybBiblioteki={trybBiblioteki}
          duplikujWlasne={duplikujWlasne}
          {...(kopiaWlasna ? { kopiaWlasna } : {})}
          plikSzablonuWlasny={plikSzablonuWlasny}
        />
      </BlokadaEdytora>
      {pasekKomunikatu}
      {potwierdzUsuniecie && (
        <OknoModalne
          tytul={t('szablony.usunPotwierdzTytul', { nazwa: biezacaNazwa })}
          zamknij={() => ustawPotwierdzUsuniecie(false)}
        >
          <p>{t('szablony.usunPotwierdzOpis')}</p>
          {liczbaKopii > 0 && <p className="podpis">{tn('szablony.dopisekKopii', liczbaKopii)}</p>}
          <div className="przyciski-okna">
            <button type="button" onClick={() => ustawPotwierdzUsuniecie(false)}>
              {t('nowyProjekt.anuluj')}
            </button>
            <button type="button" className="glowny" onClick={wykonajUsuniecie}>
              {t('edytor.menuSzablon.usun')}
            </button>
          </div>
        </OknoModalne>
      )}
    </>
  );
}
