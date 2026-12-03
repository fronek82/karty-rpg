import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { UkladMausrittera } from './edytorKartki/UkladMausrittera';
import { UkladDruku } from './edytorKartki/UkladDruku';
import { czyProjektRewersowy } from '../../dane/baza';
import { czyProjektWlasny, PAKIET_WLASNY, pakietWlasny } from '../../dane/wlasneKarty';
import {
  czyMieszane,
  kartyKartki,
  liczbaStronKartki,
  type KartaNaKartce,
  type KontekstKartki,
  type Polozenie,
} from '../../dane/kartka';
import { zbudujArkusz } from '../../druk/arkusz';
import { kartyOdlozone, pakietProjektu } from '../../druk/normalizacja';
import {
  obliczPodsumowanieDruku,
  type DaneArkuszaDoPodsumowania,
} from '../../druk/podsumowanieDruku';
import { t, tJesliJest } from '../../i18n';
import type { WyrenderowanaKarta } from '../../silnik/karta';
import { useJezyk } from '../../i18n/react';
import { useSkrotZapisu, useStrazWyjscia } from '../zapisReczny';
import type { Arkusz } from '../../model/arkusz';
import { type Karta, type Rewers, type Talia } from '../../model/szablon';
import { graPakietu } from '../../pakiety/gry';
import type { Ostrzezenie } from '../../silnik/karta';
import type { Scena } from '../../silnik/scena';
import { scenaDoSvg } from '../../silnik/svg';
import { useAwersyZProjektow } from '../awersyZProjektow';
import { baza } from '../bazaUI';
import { komunikatyBrakujacychWariantow, tekstOstrzezeniaArkusza } from '../ostrzezenia';
import {
  odczytajKalibracje,
  odczytajKalibracjeRewersu,
  odczytajWarstweTekstowaPdf,
  zapiszKalibracje,
  zapiszKalibracjeRewersu,
  zapiszWarstweTekstowaPdf,
  type Kalibracja,
} from '../kalibracja';
import { useZSzarymiObrazami } from '../szareObrazy';
import type { ProjektWEdycji } from '../useProjekt';
import { wczytajPowiekszenie, zapiszPowiekszenie } from './powiekszenie';
import './mausritterUi2.css';
import {
  usePakiet,
  wPolu,
  type Gest,
  type Kartka,
  type StanZakresuDruku,
  type Zaznaczenie,
} from './edytorKartki/wspolne';
import { useOknoUcietegoTekstu } from './OknoUcietegoTekstu';
import { useEksportDruku } from './edytorKartki/useEksportDruku';
import { useGestyKartki } from './edytorKartki/useGestyKartki';
import { usePanelBoczny } from './edytorKartki/usePanelBoczny';
import { useDaneDruku } from './edytorKartki/useDaneDruku';
import { useWidokKartki } from './edytorKartki/useWidokKartki';
import { useNaglowekKartek } from './edytorKartki/useNaglowekKartek';
import { useDodawanieKart } from './edytorKartki/useDodawanieKart';
import { useAkcjeKartki } from './edytorKartki/useAkcjeKartki';
import { useKartki } from './edytorKartki/useKartki';

/** Edytor kart i widok drukowania: strony A4 z siatką slotów albo podgląd arkusza ze stałymi opcjami druku. */
export function EdytorKartki({
  edycja,
  pokazKartke,
  tryb = 'edycja',
  pokazWyborStartu = false,
}: {
  edycja: ProjektWEdycji;
  /** Kartka do pokazania po wejściu (np. po „Edytor kart” z edytora szablonu). */
  pokazKartke?: string;
  /** Tryb pracy: „edycja” (tylko edycja kart) albo „drukuj” (podgląd druku i stałe opcje po prawej). */
  tryb?: 'edycja' | 'drukuj';
  /** Pokazuje okno „Od czego zaczynamy?” nad arkuszem Mausrittera (sekcja 13.1 planu UI2). */
  pokazWyborStartu?: boolean;
}) {
  const { projekt, zmien } = edycja;
  const druk = tryb === 'drukuj';
  const czyMausritter = !czyProjektWlasny(projekt);
  const mausritterEdycja = czyMausritter && !druk;
  const [wyborStartuOtwarty, ustawWyborStartuOtwarty] = useState(pokazWyborStartu);
  const [aktywnyArkuszMausritter, ustawAktywnyArkuszMausritter] = useState<string | undefined>(
    pokazKartke,
  );
  const [skrotyOtwarte, ustawSkrotyOtwarte] = useState(false);
  const pasekStanuRef = useRef<HTMLDivElement>(null);
  const [pominieteKarty, ustawPominieteKarty] = useState<ReadonlySet<string>>(() => new Set());
  const [pokazDruku, ustawPokazDruku] = useState<'przody' | 'tyly' | 'oba'>('oba');
  const [aktywnaStronaDruku, ustawAktywnaStronaDruku] = useState(0);
  const [zakresDruku, ustawZakresDruku] = useState<StanZakresuDruku>({
    tryb: 'wszystkie',
    od: 1,
    do: 1,
  });
  const zakresArkuszy =
    zakresDruku.tryb === 'wszystkie'
      ? undefined
      : zakresDruku.tryb === 'pierwszy'
        ? { od: 1, do: 1 }
        : { od: zakresDruku.od, do: zakresDruku.do };
  const { okno: oknoUcietegoTekstu, pytaj: pytajUcietyTekst } = useOknoUcietegoTekstu({
    pokazPrzyciskKart: !czyMausritter,
  });
  // Zmiana języka przerysowuje edytor, ale wynik useMemo się nie przelicza sam: KAŻDY nowy
  // useMemo, który woła t() / tn() / tJesliJest() (także pośrednio), musi mieć `jezykUi` w zależnościach.
  const jezykUi = useJezyk();
  const awersyInne = useAwersyZProjektow(projekt.id, projekt.szablony);
  useSkrotZapisu(edycja.zapiszTeraz);
  const { sprawdzWyjscie, okno: oknoWyjscia } = useStrazWyjscia(edycja);
  // Po wejściu z edytora szablonu – przewiń do kartki dla jego rozmiaru.
  useEffect(() => {
    if (!pokazKartke) return;
    const z = setTimeout(
      () =>
        document
          .querySelector(`.kartka[data-kartka="${CSS.escape(pokazKartke)}"]`)
          ?.scrollIntoView({ block: 'start' }),
      100,
    );
    return () => clearTimeout(z);
  }, [pokazKartke]);
  const idPakietu = pakietProjektu(projekt);
  const pakietGry = usePakiet(idPakietu);
  // Gry z kartami jednostronnymi (np. Mausritter): bez rewersów i bez importu CSV/XLSX.
  const gra = graPakietu(idPakietu);
  const bezRewersow = gra?.bezRewersow === true;
  // Projekt bez pakietu gry (własne karty): typy kart z szablonów projektu.
  const bezGry = idPakietu === undefined || idPakietu === PAKIET_WLASNY;
  const szablonyProjektu = projekt.szablony;
  const maWlasneKartki = projekt.arkusze.some((a) => a.wlasnySzablonId);
  const pakietZSzablonow = useMemo(
    () => (bezGry || maWlasneKartki ? pakietWlasny(szablonyProjektu) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- opisy rozmiarów zależą od języka
    [bezGry, maWlasneKartki, szablonyProjektu, jezykUi],
  );
  const pakiet = bezGry ? pakietZSzablonow : pakietGry;
  const pakietDlaKartki = (a: Arkusz | undefined) =>
    a?.wlasnySzablonId ? pakietZSzablonow : pakiet;
  const typyDlaKartki = (a: Arkusz) => {
    const typy = pakietDlaKartki(a)?.typyKart ?? [];
    return a.wlasnySzablonId ? typy.filter((typ) => typ.id === a.wlasnySzablonId) : typy;
  };
  const zasoby = useZSzarymiObrazami(edycja.zasoby.zasoby, projekt);
  const [zazn, ustawZaznSurowe] = useState<Zaznaczenie>();
  const [wyborDruku, ustawWyborDruku] = useState<{ bazowa?: string; arkuszId?: string }>({
    bazowa: pokazKartke,
  });
  const wybranyArkuszDruku =
    wyborDruku.bazowa === pokazKartke ? (wyborDruku.arkuszId ?? pokazKartke) : pokazKartke;
  const [menuStan, ustawMenuStan] = useState<{
    tryb: 'edycja' | 'drukuj';
    dane?: { arkuszId: string } & Polozenie;
  }>({ tryb });
  const menu = menuStan.tryb === tryb && !druk ? menuStan.dane : undefined;
  const ustawMenu = useCallback(
    (dane: ({ arkuszId: string } & Polozenie) | undefined) => ustawMenuStan({ tryb, dane }),
    [tryb],
  );
  const [gest, ustawGest] = useState<Gest>();
  const gestRef = useRef<Gest | undefined>(undefined);
  const [toast, ustawToastSurowy] = useState<{ tekst: string; cofnij?: boolean; wersja: number }>();
  /** Komunikat o zmianie właśnie wykonanej (`zmian` – ile zmian dokumentu ją tworzy). */
  const ustawToast = useCallback(
    (x: { tekst: string; cofnij?: boolean } | undefined, zmian = 1) =>
      ustawToastSurowy(x && { ...x, wersja: edycja.wersja + (x.cofnij ? zmian : 0) }),
    [edycja.wersja],
  );
  const [bladUkladuStan, ustawBladUkladuStan] = useState<{
    tryb: 'edycja' | 'drukuj';
    tekst?: string;
  }>({ tryb });
  const bladUkladu = bladUkladuStan.tryb === tryb ? bladUkladuStan.tekst : undefined;
  const ustawBladUkladu = useCallback(
    (tekst: string | undefined) => ustawBladUkladuStan({ tryb, tekst }),
    [tryb],
  );
  const ustawWybranyArkuszDruku = useCallback(
    (arkuszId: string | undefined) => {
      ustawWyborDruku({ bazowa: pokazKartke, arkuszId });
      ustawBladUkladu(undefined);
    },
    [pokazKartke, ustawBladUkladu],
  );
  /** Zmiana zaznaczenia czyści komunikat o odrzuconej zmianie układu (należał do innego panelu). */
  const ustawZazn = useCallback(
    (z: Zaznaczenie) => {
      ustawZaznSurowe(z);
      ustawBladUkladu(undefined);
    },
    [ustawBladUkladu],
  );
  const [statusPdf, ustawStatusPdf] = useState('');
  const trwaPdf = useRef(false);
  const przerwaniePdf = useRef<AbortController | undefined>(undefined);
  useEffect(() => {
    const k = new AbortController();
    przerwaniePdf.current = k;
    return () => k.abort();
  }, []);
  /** Trwa tworzenie PDF albo obrazów – kolejne pobranie czeka (przyciski wyłączone). */
  const [zajete, ustawZajete] = useState(false);
  const wTle = (f: () => Promise<void>) => {
    if (zajete) return;
    ustawZajete(true);
    void f().finally(() => ustawZajete(false));
  };
  const kartkiRef = useRef<HTMLDivElement>(null);

  // --- Powiększenie kartek (przyciski i Ctrl + kółko), zapamiętane w localStorage.
  const [powiekszenie, ustawPowiekszenieStan] = useState(wczytajPowiekszenie);
  const powiekszenieRef = useRef(powiekszenie);
  /**
   * Punkt do utrzymania w miejscu po zmianie powiększenia: kartka pod nim, jego położenie
   * w kartce (ułamki szerokości i wysokości) i na ekranie (px).
   */
  const kotwicaRef = useRef<
    { kartka: Element; fx: number; fy: number; ekranX: number; ekranY: number } | undefined
  >(undefined);
  const zmienPowiekszenie = (nowe: number, punkt?: { clientX: number; clientY: number }) => {
    if (nowe === powiekszenieRef.current) return;
    const el = kartkiRef.current;
    if (el) {
      const r = el.getBoundingClientRect();
      // Bez kursora (przyciski) – środek widocznej części kartek.
      const ekranX = punkt ? punkt.clientX : r.left + el.clientWidth / 2;
      const ekranY = punkt
        ? punkt.clientY
        : (Math.max(r.top, 0) + Math.min(r.bottom, window.innerHeight)) / 2;
      // Kartka pod punktem albo najbliższa mu w pionie.
      let kartka: Element | undefined;
      let odl = Infinity;
      for (const k of el.querySelectorAll(':scope > .kartka')) {
        const kr = k.getBoundingClientRect();
        const d = ekranY < kr.top ? kr.top - ekranY : ekranY > kr.bottom ? ekranY - kr.bottom : 0;
        if (d < odl) [kartka, odl] = [k, d];
      }
      if (kartka) {
        const kr = kartka.getBoundingClientRect();
        kotwicaRef.current = {
          kartka,
          fx: kr.width ? (ekranX - kr.left) / kr.width : 0,
          fy: kr.height ? (ekranY - kr.top) / kr.height : 0,
          ekranX,
          ekranY,
        };
      }
    }
    powiekszenieRef.current = nowe;
    ustawPowiekszenieStan(nowe);
    zapiszPowiekszenie(nowe);
  };
  useLayoutEffect(() => {
    const k = kotwicaRef.current;
    const el = kartkiRef.current;
    kotwicaRef.current = undefined;
    if (!k || !el || !k.kartka.isConnected) return;
    // Zmierzone wymiary po zmianie (max-width i wyśrodkowanie nie skalują się proporcjonalnie).
    const kr = k.kartka.getBoundingClientRect();
    el.scrollLeft += kr.left + k.fx * kr.width - k.ekranX;
    if (mausritterEdycja || druk) el.scrollTop += kr.top + k.fy * kr.height - k.ekranY;
    else window.scrollBy(0, kr.top + k.fy * kr.height - k.ekranY);
  }, [powiekszenie, mausritterEdycja, druk]);

  // --- Budowa stron (ta sama scena co w PDF), z pamięcią kart i kartek między renderami.
  // Nowa pamięć kart przy każdej zmianie zasobów (czcionki, obrazy, szablony).
  const pamiecKart = useMemo(
    () => (zasoby ? new WeakMap<Karta, { scena: Scena; ostrzezenia: Ostrzezenie[] }>() : undefined),
    [zasoby],
  );
  const dopisekKontynuacji = t('kartka.ciagDalszy');
  const pamiecKontynuacji = useMemo(
    () =>
      zasoby
        ? {
            dopisek: dopisekKontynuacji,
            sceny: new WeakMap<Karta, WyrenderowanaKarta[]>(),
          }
        : undefined,
    [zasoby, dopisekKontynuacji],
  );
  // Pamięć zbudowanych kartek (po id – tylko ostatnia wersja, historia nie trzyma starych SVG);
  // zmiana jednej kartki nie buduje pozostałych.
  const [pamiecKartek] = useState(
    () =>
      new Map<
        string,
        {
          arkusz: Arkusz;
          talia: Talia;
          rewersy: readonly Rewers[] | undefined;
          zasoby: unknown;
          jezyk: string;
          kalibracja: Kalibracja;
          k: Kartka;
        }
      >(),
  );
  const [kalibracja, ustawKalibracje] = useState(odczytajKalibracje);
  const zmienKalibracje = (k: Kalibracja) => {
    ustawKalibracje(k);
    zapiszKalibracje(k);
  };
  const [kalibracjaRewersu, ustawKalibracjeRewersu] = useState(odczytajKalibracjeRewersu);
  const zmienKalibracjeRewersu = (k: Kalibracja) => {
    ustawKalibracjeRewersu(k);
    zapiszKalibracjeRewersu(k);
  };
  const [warstwaTekstowaPdf, ustawWarstweTekstowaPdf] = useState(odczytajWarstweTekstowaPdf);
  const zmienWarstweTekstowaPdf = (wlaczona: boolean) => {
    ustawWarstweTekstowaPdf(wlaczona);
    zapiszWarstweTekstowaPdf(wlaczona);
  };
  const { kartki } = useKartki({
    bezRewersow,
    druk,
    jezykUi,
    kalibracja,
    pamiecKart,
    pamiecKartek,
    pamiecKontynuacji,
    pominieteKarty,
    projekt,
    zasoby,
  });

  // Menu wolnego miejsca wskazuje je indeksem na liście układu – po zmianie układu (mieszane
  // rozmiary) lista jest inna, więc menu zamykamy.
  const menuRef = useRef(menu);
  useEffect(() => {
    menuRef.current = menu;
  });
  useEffect(() => {
    const m = menuRef.current;
    if (m && projekt.arkusze.some((a) => a.id === m.arkuszId && czyMieszane(a)))
      ustawMenu(undefined);
    // Tylko zmiana wyniku układu (nowa lista wolnych miejsc) zamyka menu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kartki]);

  // Siatka z BIEŻĄCYCH ustawień (podgląd stron jest odroczony): budowa bez kart – tania.
  const siatkiNaZywo = useMemo(() => {
    const m = new Map<string, { kolumny: number; rzedy: number }>();
    if (!zasoby) return m;
    for (const a of projekt.arkusze) {
      if (!a.ustawienia.slot) continue;
      if (a.ustawienia.drukarnia?.wlaczony && a.ustawienia.drukarnia.uklad === 'pojedyncza')
        continue;
      try {
        const w = zbudujArkusz(
          { ...a, przypiete: [], liczbaStron: 1 },
          { id: a.taliaId, nazwa: '', karty: [] },
          { czcionki: zasoby.czcionki, szablony: zasoby.szablony },
        );
        m.set(a.id, { kolumny: w.siatka.kolumny, rzedy: w.siatka.rzedy });
      } catch {
        // Błąd układu pokaże podgląd strony.
      }
    }
    return m;
  }, [projekt.arkusze, zasoby]);

  const kontekst = useCallback(
    (arkuszId: string): KontekstKartki | undefined => {
      const siatka =
        siatkiNaZywo.get(arkuszId) ?? kartki.find((x) => x.arkusz.id === arkuszId)?.wynik?.siatka;
      return siatka && zasoby ? { szablony: zasoby.szablony, siatka } : undefined;
    },
    [kartki, zasoby, siatkiNaZywo],
  );

  // Karty na żywo (z bieżącego projektu – przeciąganie i zaznaczenie bez opóźnienia).
  const kartyNaKartkach = useMemo(() => {
    const m = new Map<string, KartaNaKartce[]>();
    if (zasoby)
      for (const a of projekt.arkusze) m.set(a.id, kartyKartki(projekt, a.id, zasoby.szablony));
    return m;
  }, [projekt, zasoby]);
  // Cofnięcie usuwa kartkę z dokumentu przed odświeżeniem odroczonych scen.
  const aktualneKartki = kartki.filter((k) => kartyNaKartkach.has(k.arkusz.id));

  const zaznaczoneKarty = useMemo(() => {
    if (zazn?.rodzaj !== 'karty') return [];
    const ids = new Set(zazn.ids);
    return (kartyNaKartkach.get(zazn.arkuszId) ?? []).filter((k) => ids.has(k.karta.id));
  }, [zazn, kartyNaKartkach]);

  // Zaznaczenie wskazujące usunięte elementy (np. po „Cofnij”) – czyścimy.
  // W Druku tylko zaznaczenie kart (kolejność na kartce mieszanej), bez nagłówków.
  const zaznaczenieAktualne = druk
    ? zazn?.rodzaj === 'karty' && zaznaczoneKarty.length > 0
    : zazn?.rodzaj === 'karty'
      ? zaznaczoneKarty.length > 0
      : zazn?.rodzaj === 'naglowek'
        ? !!projekt.arkusze
            .find((a) => a.id === zazn.arkuszId)
            ?.naglowki?.some((h) => h.id === zazn.id)
        : true;
  const aktywne = zaznaczenieAktualne ? zazn : undefined;

  const { zmienUklad, usunZaznaczone, duplikuj, przesunZaznaczone } = useAkcjeKartki({
    aktywne,
    druk,
    edycja,
    kartki,
    kontekst,
    pamiecKart,
    projekt,
    ustawBladUkladu,
    ustawToast,
    ustawZazn,
    zasoby,
    zaznaczoneKarty,
    zmien,
  });

  // --- Skróty klawiszowe.
  useEffect(() => {
    const klawisz = (e: KeyboardEvent) => {
      if (wPolu(document.activeElement)) return;
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) edycja.ponow();
        else edycja.cofnij();
      } else if (ctrl && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        edycja.ponow();
      } else if (druk) {
        return;
      } else if (ctrl && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplikuj(1);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (aktywne?.rodzaj === 'karty' || aktywne?.rodzaj === 'naglowek') {
          e.preventDefault();
          usunZaznaczone();
        }
      } else if (e.key === 'Escape') {
        ustawMenu(undefined);
        ustawZazn(undefined);
      } else if (
        aktywne?.rodzaj === 'karty' &&
        e.key.startsWith('Arrow') &&
        !document.activeElement?.classList.contains('slot')
      ) {
        e.preventDefault();
        const o = { strona: 0, kolumna: 0, rzad: 0 };
        if (e.key === 'ArrowLeft') o.kolumna = -1;
        if (e.key === 'ArrowRight') o.kolumna = 1;
        if (e.key === 'ArrowUp') o.rzad = -1;
        if (e.key === 'ArrowDown') o.rzad = 1;
        przesunZaznaczone(o);
      }
    };
    window.addEventListener('keydown', klawisz);
    return () => window.removeEventListener('keydown', klawisz);
  }, [aktywne, druk, duplikuj, edycja, przesunZaznaczone, ustawMenu, usunZaznaczone, ustawZazn]);

  // Miniatura pierwszej strony na liście projektów (bez obrazów – adresy blob: są chwilowe).
  // Dla projektów własnych i rewersowych zachowujemy miniaturę pojedynczego szablonu/rewersu.
  const pierwszaStrona =
    czyProjektRewersowy(projekt) || czyProjektWlasny(projekt)
      ? undefined
      : kartki[0]?.wynik?.strony[0];
  useEffect(() => {
    if (!pierwszaStrona || edycja.niezapisane) return;
    const z = setTimeout(() => {
      void baza()
        .zapiszMiniature(projekt.id, scenaDoSvg(pierwszaStrona, { przedrostekId: 'min-' }))
        .catch(() => undefined);
    }, 1500);
    return () => clearTimeout(z);
  }, [edycja.niezapisane, pierwszaStrona, projekt.id]);
  // …i od razu przy wyjściu z edytora (tylko gdy stan projektu jest zapisany).
  const ostatniaStrona = useRef(pierwszaStrona);
  const niezapisaneRef = useRef(edycja.niezapisane);
  useEffect(() => {
    ostatniaStrona.current = pierwszaStrona;
    niezapisaneRef.current = edycja.niezapisane;
  });
  const idProjektu = projekt.id;
  useEffect(
    () => () => {
      const s = ostatniaStrona.current;
      if (s && !niezapisaneRef.current)
        void baza()
          .zapiszMiniature(idProjektu, scenaDoSvg(s, { przedrostekId: 'min-' }))
          .catch(() => undefined);
    },
    [idProjektu],
  );

  // Komunikat znika sam po chwili.
  useEffect(() => {
    if (!toast) return;
    const z = setTimeout(() => ustawToastSurowy(undefined), 8000);
    return () => clearTimeout(z);
  }, [toast]);
  // „Cofnij” w komunikacie dotyczy tylko zmiany, o której mówi – po kolejnej zmianie komunikat znika.
  const toastAktualny = toast && toast.wersja === edycja.wersja ? toast : undefined;

  const { poczatekGestu } = useGestyKartki({
    ustawGest,
    aktywne,
    druk,
    gestRef,
    kartki,
    kartkiRef,
    kartyNaKartkach,
    kontekst,
    powiekszenieRef,
    projekt,
    ustawMenu,
    ustawToast,
    ustawZazn,
    zasoby,
    zaznaczoneKarty,
    zmien,
    zmienPowiekszenie,
  });

  const {
    dodajZMenu,
    dodajZInnegoProjektu,
    oknoZgodnosci,
    pytajZgodnosc,
    wybierzRewersKarty,
    nastepnyRozmiar,
    zamknijMenu,
  } = useDodawanieKart({
    aktywne,
    awersyInne,
    edycja,
    kartki,
    kontekst,
    menu,
    pakietDlaKartki,
    projekt,
    ustawMenu,
    ustawToast,
    ustawZazn,
    zaznaczoneKarty,
    zmien,
    zmienUklad,
  });

  // Jedno źródło liczby arkuszy i podsumowania druku dla licznika, panelu zakresu i eksportu.
  const podsumowanieDruku = (() => {
    const kopieWTalii = (taliaId: string) => {
      const tl = projekt.talie.find((x) => x.id === taliaId);
      return (tl?.karty ?? []).reduce(
        (acc, k) => (pominieteKarty.has(k.id) ? acc : acc + Math.max(0, k.ilosc)),
        0,
      );
    };
    const daneDoPodsumowania: DaneArkuszaDoPodsumowania[] =
      aktualneKartki.length > 0
        ? aktualneKartki.map((k) => ({
            ustawienia: k.arkusz.ustawienia,
            liczbaKopii: kopieWTalii(k.arkusz.taliaId),
            liczbaStronPrzodu: k.wynik?.strony.length ?? k.svg.length,
            dwustronny: druk && !bezRewersow && Boolean(k.svgRewersow?.length),
            ...(k.wynik ? { naStrone: k.wynik.siatka.kolumny * k.wynik.siatka.rzedy } : {}),
          }))
        : projekt.arkusze.map((a) => ({
            ustawienia: a.ustawienia,
            liczbaKopii: kopieWTalii(a.taliaId),
            liczbaStronPrzodu: liczbaStronKartki(projekt, a.id),
            dwustronny: false,
          }));
    return obliczPodsumowanieDruku(daneDoPodsumowania);
  })();
  const lacznaLiczbaArkuszy = podsumowanieDruku.liczbaArkuszy;

  const { pobierzPdf, wydrukTestowy, wydrukTestowyDwustronny, pobierzObrazy } = useEksportDruku({
    bezRewersow,
    druk,
    kalibracja,
    kalibracjaRewersu,
    kartki: aktualneKartki,
    lacznaLiczbaArkuszy,
    pominieteKarty,
    projekt,
    przerwaniePdf,
    pytajUcietyTekst,
    pytajZgodnosc,
    trwaPdf,
    ustawStatusPdf,
    warstwaTekstowaPdf,
    ...(zakresArkuszy ? { zakresArkuszy } : {}),
    zasoby,
  });

  const { arkuszDruku, aktywnaKartkaM, zamknijWyborStartu, wybierzGotowyUklad, nowaKartka, panel } =
    usePanelBoczny({
      aktualneKartki,
      aktywne,
      aktywnyArkuszMausritter,
      bezGry,
      bezRewersow,
      bladUkladu,
      druk,
      duplikuj,
      edycja,
      kalibracja,
      kalibracjaRewersu,
      kartki,
      kontekst,
      mausritterEdycja,
      pakiet,
      pakietDlaKartki,
      pakietGry,
      pasekStanuRef,
      pobierzObrazy,
      pobierzPdf,
      pokazKartke,
      projekt,
      skrotyOtwarte,
      ustawAktywnyArkuszMausritter,
      ustawBladUkladu,
      ustawSkrotyOtwarte,
      ustawToast,
      ustawWyborStartuOtwarty,
      ustawWybranyArkuszDruku,
      ustawZazn,
      usunZaznaczone,
      wTle,
      warstwaTekstowaPdf,
      wybranyArkuszDruku,
      wydrukTestowy,
      wydrukTestowyDwustronny,
      zakresDruku,
      zmienZakresDruku: ustawZakresDruku,
      liczbaArkuszyDruku: lacznaLiczbaArkuszy,
      zajete,
      zasoby,
      zaznaczoneKarty,
      zmien,
      zmienKalibracje,
      zmienKalibracjeRewersu,
      zmienUklad,
      zmienWarstweTekstowaPdf,
    });

  // Ostrzeżenia kartek (nie kart): przypięcia poza siatką, nagłówki, tytuł; karty odłożone.
  const ileKart = (k: Kartka, kod: string) =>
    new Set((k.wynik?.ostrzezenia ?? []).filter((o) => o.komunikat === kod).map((o) => o.kartaId))
      .size;
  const ileKartDpi = (k: Kartka) =>
    new Set(
      (k.wynik?.ostrzezenia ?? [])
        .filter(
          (o) =>
            o.komunikat.startsWith('niska-rozdzielczosc-obrazu:') ||
            o.komunikat.startsWith('niska-rozdzielczosc-ramki:'),
        )
        .map((o) => o.kartaId),
    ).size;
  const ostrzezeniaKartek = kartki.flatMap((k) => [
    ...(k.wynik?.ostrzezenia ?? [])
      .filter((o) => !o.kartaId)
      .map((o) => `${k.arkusz.nazwa}: ${tekstOstrzezeniaArkusza(o)}`),
    // Ostrzeżenia kart dotyczące całej kartki (rozmiar, strefa przycięcia, DPI, spad) – zbiorczo.
    ...(ileKart(k, 'papier-za-maly-na-spad') > 0 &&
    !(k.wynik?.ostrzezenia ?? []).some(
      (o) => !o.kartaId && o.komunikat === 'papier-za-maly-na-spad',
    )
      ? [`${k.arkusz.nazwa}: ${tekstOstrzezeniaArkusza({ komunikat: 'papier-za-maly-na-spad' })}`]
      : []),
    ...(ileKartDpi(k)
      ? [
          t('kartka.niskieDpi', {
            kartka: k.arkusz.nazwa,
            liczba: ileKartDpi(k),
          }),
        ]
      : []),
    ...(ileKart(k, 'karta-w-strefie-przyciecia')
      ? [
          t('kartka.wStrefie', {
            kartka: k.arkusz.nazwa,
            liczba: ileKart(k, 'karta-w-strefie-przyciecia'),
          }),
        ]
      : []),
    ...(ileKart(k, 'karta-inny-rozmiar')
      ? [
          t('kartka.innyRozmiarKart', {
            kartka: k.arkusz.nazwa,
            liczba: ileKart(k, 'karta-inny-rozmiar'),
          }),
        ]
      : []),
    ...(kartyOdlozone(projekt, k.arkusz.id).length
      ? [
          t('kartka.odlozone', {
            kartka: k.arkusz.nazwa,
            liczba: kartyOdlozone(projekt, k.arkusz.id).length,
          }),
        ]
      : []),
  ]);

  // Role bez czcionki – silnik użył zapasowej (zbiór uzupełniany przy budowie stron).
  const brakujaceCzcionki = useMemo(
    () => (kartki.length && zasoby ? [...zasoby.czcionki.brakujace] : []),
    [kartki, zasoby],
  );
  const brakujaceWarianty = useMemo(
    () =>
      kartki.length && zasoby
        ? komunikatyBrakujacychWariantow([...zasoby.czcionki.brakujaceWarianty.values()])
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- teksty zależą od języka
    [kartki, zasoby, jezykUi],
  );

  const { naglowekProjektu } = useNaglowekKartek({
    czyMausritter,
    druk,
    edycja,
    pobierzObrazy,
    pobierzPdf,
    pokazKartke,
    projekt,
    sprawdzWyjscie,
    statusPdf,
    wTle,
    zajete,
    zasoby,
    zmien,
  });
  const { renderujWidokKartki } = useWidokKartki({
    aktualneKartki,
    aktywne,
    awersyInne,
    bezGry,
    bezRewersow,
    czyMausritter,
    dodajZInnegoProjektu,
    dodajZMenu,
    druk,
    duplikuj,
    gest,
    kartyNaKartkach,
    kontekst,
    mausritterEdycja,
    menu,
    nastepnyRozmiar,
    poczatekGestu,
    projekt,
    przesunZaznaczone,
    typyDlaKartki,
    ustawBladUkladu,
    ustawMenu,
    ustawToast,
    ustawWybranyArkuszDruku,
    ustawZazn,
    usunZaznaczone,
    wybierzRewersKarty,
    zamknijMenu,
    zasoby,
    zmien,
  });

  const {
    dwustronnyAktywny,
    efektywnyPokaz,
    kartyWDruku,
    sumaKopiiWDruku,
    grupyDruku,
    liczbaStronDruku,
    tekstPodsumowaniaDruku,
    przewinDoStronyDruku,
  } = useDaneDruku({
    aktualneKartki,
    arkuszDruku,
    bezRewersow,
    druk,
    kartkiRef,
    pokazDruku,
    podsumowanieDruku,
    pominieteKarty,
    projekt,
    ustawAktywnaStronaDruku,
    ustawPominieteKarty,
    ...(zakresArkuszy ? { zakresArkuszy } : {}),
    zasoby,
  });

  return (
    <div
      className={
        mausritterEdycja
          ? 'edytor-kartki ui2-ekran mausritter-ui2-ekran'
          : 'edytor-kartki ui2-ekran druk-ui2-ekran'
      }
    >
      {naglowekProjektu}
      {oknoWyjscia}
      {oknoZgodnosci}
      {oknoUcietegoTekstu}
      <h1 className="tylko-czytnik">{projekt.nazwa || t('kartka.nazwaProjektu')}</h1>
      {(edycja.ostrzezenia.length > 0 ||
        brakujaceCzcionki.length > 0 ||
        brakujaceWarianty.length > 0 ||
        ostrzezeniaKartek.length > 0) && (
        <details className="uwaga ostrzezenia-projektu">
          <summary>
            {t('projekt.ostrzezenia', {
              liczba:
                edycja.ostrzezenia.length +
                ostrzezeniaKartek.length +
                brakujaceWarianty.length +
                (brakujaceCzcionki.length ? 1 : 0),
            })}
          </summary>
          <ul>
            {[...edycja.ostrzezenia, ...ostrzezeniaKartek, ...brakujaceWarianty].map((o, i) => (
              <li key={i}>{o}</li>
            ))}
            {brakujaceCzcionki.length > 0 && (
              <li>
                {t('czcionki.brakujace', {
                  lista: brakujaceCzcionki.map((r) => tJesliJest(`rola.${r}`) ?? r).join(', '),
                })}
              </li>
            )}
          </ul>
        </details>
      )}
      {mausritterEdycja ? (
        <UkladMausrittera
          aktywnaKartkaM={aktywnaKartkaM}
          kartkiRef={kartkiRef}
          kartyNaKartkach={kartyNaKartkach}
          kontekst={kontekst}
          nowaKartka={nowaKartka}
          pakietGry={pakietGry}
          panel={panel}
          pasekStanuRef={pasekStanuRef}
          powiekszenie={powiekszenie}
          projekt={projekt}
          renderujWidokKartki={renderujWidokKartki}
          skrotyOtwarte={skrotyOtwarte}
          typyDlaKartki={typyDlaKartki}
          ustawAktywnyArkuszMausritter={ustawAktywnyArkuszMausritter}
          ustawMenu={ustawMenu}
          ustawSkrotyOtwarte={ustawSkrotyOtwarte}
          ustawToast={ustawToast}
          ustawZazn={ustawZazn}
          wybierzGotowyUklad={wybierzGotowyUklad}
          wyborStartuOtwarty={wyborStartuOtwarty}
          zamknijWyborStartu={zamknijWyborStartu}
          zasoby={zasoby}
          zmien={zmien}
          zmienPowiekszenie={zmienPowiekszenie}
        />
      ) : (
        <UkladDruku
          aktualneKartki={aktualneKartki}
          aktywnaStronaDruku={aktywnaStronaDruku}
          dwustronnyAktywny={dwustronnyAktywny}
          efektywnyPokaz={efektywnyPokaz}
          grupyDruku={grupyDruku}
          kartkiRef={kartkiRef}
          kartyWDruku={kartyWDruku}
          liczbaStronDruku={liczbaStronDruku}
          panel={panel}
          pasekStanuRef={pasekStanuRef}
          powiekszenie={powiekszenie}
          projekt={projekt}
          przewinDoStronyDruku={przewinDoStronyDruku}
          renderujWidokKartki={renderujWidokKartki}
          skrotyOtwarte={skrotyOtwarte}
          sumaKopiiWDruku={sumaKopiiWDruku}
          tekstPodsumowaniaDruku={tekstPodsumowaniaDruku}
          ustawPokazDruku={ustawPokazDruku}
          ustawSkrotyOtwarte={ustawSkrotyOtwarte}
          zasoby={zasoby}
          zmienPowiekszenie={zmienPowiekszenie}
        />
      )}
      {toastAktualny && (
        <div className="toast" role="status">
          <span>{toastAktualny.tekst}</span>
          {toastAktualny.cofnij && (
            <button
              type="button"
              onClick={() => {
                edycja.cofnij();
                ustawToast(undefined);
              }}
            >
              {t('kartka.cofnij')}
            </button>
          )}
          <button
            type="button"
            aria-label={t('kartka.zamknijKomunikat')}
            onClick={() => ustawToast(undefined)}
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
