import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { roleProjektu } from '../../dane/edycja';
import {
  pokazOdmianyZaznaczenia,
  rodzicWezla,
  ukladZWezlow,
  znajdzWezel,
  type RodzajNowego,
  type SkopiowanyStyl,
} from '../../dane/szablon';
import { t, tJesliJest } from '../../i18n';
import { zaokraglij } from '../../model/geometria';
import {
  czyKontener,
  rozwinOdstepy,
  wszystkieWezly,
  wymiaryKarty,
  type Wezel,
} from '../../model/szablon';
import { scenaDoSvg } from '../../silnik/svg';
import { ACCEPT_PLIKU_SZABLONU } from '../../dane/archiwum';
import { zapiszPlik } from '../pliki';
import { useSkrotZapisu, useStrazWyjscia } from '../zapisReczny';
import { useCzcionkiGlobalne, useSynchronizujCzcionkiGlobalne } from '../zasobyGlobalne';
import { ElementyWlasneKontekst } from './elementyWlasne';
import { adresBiblioteki, biezacyAdres } from '../biblioteki/adresy';
import { polaczElementy, useElementyOzdobne } from '../useBiblioteka';
import { zasobyElementow } from '../../dane/biblioteka';
import { elementyPozaKarta } from '../../dane/zgodnosc';
import { Liczba, Sekcja } from './Kontrolki';
import { PanelWyrownania } from './PanelWyrownania';
import { GRUPY_ELEMENTOW, IKONY_RODZAJOW, RODZAJE } from './PozycjeMenuDodaj';
import {
  budujCele,
  celSkalowania,
  SIATKA_DOMYSLNA,
  skalujZaznaczenie,
  zastosujZmiany,
  type Cel,
  type ZmianaPola,
} from './swobodnyMysz';
import { upuscWezel } from './upuszczanie';
import { useGestSwobodny } from './useGestSwobodny';
import { PasekBoczny, type GrupaPaskaBocznego } from '../ui2/PasekBoczny';
import { NaglowekProjektu, type DefinicjaKroku, type StanZapisuUi2 } from '../ui2/NaglowekProjektu';
import { KLUCZ_WYSOKOSCI_STRUKTURY } from '../../wspolne/ustawienia';
import { LinijkiKarty } from './LinijkiKarty';
import './edytorUi2.css';
import {
  odczytajWysokoscStruktury,
  POZIOMY_ZOOM,
  useMiniatura,
  usePodglad,
} from './edytorDrzewa/hooki';
import type { DymekStanu, UstawieniaEdytoraDrzewa, ZakladkaPrawa } from './edytorDrzewa/typy';
import { PasekZakladek } from './edytorDrzewa/PasekZakladek';
import { PodgladKarty } from './edytorDrzewa/PodgladKarty';
import { PasekStanu } from './edytorDrzewa/PasekStanu';
import { PanelWlasciwosci } from './edytorDrzewa/PanelWlasciwosci';
import { PanelStruktury } from './edytorDrzewa/PanelStruktury';
import { PrawyPasek } from './edytorDrzewa/PrawyPasek';
import { useOperacjeDrzewa } from './edytorDrzewa/operacjeDrzewa';
import { useSkrotyEdytora } from './edytorDrzewa/skrotyEdytora';

export type {
  KontekstPaneluKarty,
  PlikSzablonuEdytora,
  PodkladEdytora,
  RysujPodglad,
  TrybBibliotekiEdytora,
  UstawieniaEdytoraDrzewa,
  ZmianaSzablonu,
} from './edytorDrzewa/typy';

// Okno AI ładowane dopiero po kliknięciu „Układ ze zdjęcia”.
const OknoUkladuZeZdjecia = lazy(() =>
  import('./OknoUkladuZeZdjecia').then((m) => ({ default: m.OknoUkladuZeZdjecia })),
);

/*
 * Wspólny edytor drzewa elementów karty – awersu (Edytor szablonu) i rewersu (Edytor rewersu):
 * pasek górny, drzewo z menu „+ Dodaj”, skróty klawiszowe, podgląd z zaznaczaniem
 * i przeciąganiem myszą, właściwości zaznaczenia. Różnice między edytorami przychodzą
 * w parametrach (`UstawieniaEdytoraDrzewa`) – zmiany zachowania edytora robi się tutaj.
 */

export function EdytorDrzewa(u: UstawieniaEdytoraDrzewa) {
  const { edycja, szablon, zmienSz, bezDanych, id } = u;
  const { projekt } = edycja;
  const { rodzinyGlobalne } = useCzcionkiGlobalne(projekt);
  const zyweElementy = useElementyOzdobne().wlasne;
  useSynchronizujCzcionkiGlobalne(edycja, rodzinyGlobalne, u.czcionkiUzyte);
  const [zazn, ustawZazn] = useState<string[]>([]);
  const [schowek, ustawSchowek] = useState<SkopiowanyStyl>();
  const drzewo = useRef<HTMLDivElement>(null);
  const kartaRef = useRef<HTMLDivElement>(null);
  // Stan tymczasowy gestu myszy (zapis dopiero na pointerup – jeden krok „Cofnij”).
  const [tmp, ustawTmp] = useState<Map<string, ZmianaPola> | undefined>();
  const [przyciaganie, ustawPrzyciaganie] = useState({
    siatka: SIATKA_DOMYSLNA,
    obiekty: true,
    linie: true,
  });
  const idProjektu = encodeURIComponent(projekt.id);
  useSkrotZapisu(edycja.zapiszTeraz);
  const { sprawdzWyjscie, okno: oknoWyjscia } = useStrazWyjscia(edycja);
  const plikImportu = useRef<HTMLInputElement>(null);
  const plikPodkladuRef = useRef<HTMLInputElement>(null);
  const [oknoAi, ustawOknoAi] = useState(false);
  const przyciskAi = useRef<HTMLButtonElement>(null);
  // Komunikat eksportu/importu pliku szablonu (z linkiem do zaimportowanego) albo błąd.
  const [komunikatPliku, ustawKomunikatPliku] = useState<{
    tekst: string;
    link?: { adres: string; tekst: string };
    blad?: boolean;
  }>();
  const opisBledu = (e: unknown) => (e instanceof Error ? e.message : String(e));
  const eksportujPlik = () => {
    try {
      const { bajty, nazwa, ostrzezenia } = u.plikSzablonu.eksportuj();
      zapiszPlik(bajty, 'application/zip', nazwa);
      ustawKomunikatPliku(ostrzezenia.length ? { tekst: ostrzezenia.join(' ') } : undefined);
    } catch (e) {
      ustawKomunikatPliku({ tekst: opisBledu(e), blad: true });
    }
  };
  const importujPlik = async (plik: File) => {
    const importuj = u.plikSzablonu.importuj;
    if (!importuj) return;
    ustawKomunikatPliku(undefined);
    try {
      const w = await importuj(new Uint8Array(await plik.arrayBuffer()));
      ustawKomunikatPliku({ tekst: w.ostrzezenia.join(' '), link: w });
    } catch (e) {
      ustawKomunikatPliku({
        tekst: t('szablony.bladImportu', { szczegoly: opisBledu(e) }),
        blad: true,
      });
    }
  };

  // Zaznaczenie bez usuniętych węzłów (np. po „Cofnij”).
  const aktywne = szablon ? zazn.filter((x) => znajdzWezel(szablon, x)) : [];
  const pustaKarta = !!szablon && czyKontener(szablon.korzen) && szablon.korzen.dzieci.length === 0;
  const jeden = szablon && aktywne.length === 1 ? znajdzWezel(szablon, aktywne[0]!) : undefined;

  const wybierz = (x: string, dodajDo: boolean) =>
    ustawZazn((z) => (dodajDo ? (z.includes(x) ? z.filter((y) => y !== x) : [...z, x]) : [x]));
  const fokusWDrzewie = (x: string) =>
    requestAnimationFrame(() =>
      drzewo.current?.querySelector<HTMLElement>(`[data-wezel="${CSS.escape(x)}"]`)?.focus(),
    );

  // Podgląd: silnik jak na kartce i w PDF. Zależy tylko od tego, co widać na karcie.
  const zasoby = edycja.zasoby.zasoby;
  const widoczny = szablon && tmp ? zastosujZmiany(szablon, tmp) : szablon;
  // Zaznaczony element w odmianie przełącznika – podgląd pokazuje tę odmianę.
  const kluczRysunku = widoczny ? u.kluczRysunku(pokazOdmianyZaznaczenia(widoczny, aktywne)) : '';
  const podglad = usePodglad(kluczRysunku, u.rysuj, u.przedrostekSvg, zasoby);
  const scenaPodgladu = podglad && 'scena' in podglad ? podglad.scena : undefined;
  useMiniatura(u.miniatura, edycja, id, !!szablon && !u.trybBiblioteki, scenaPodgladu);

  const wezlyPoId = useMemo(
    () => new Map(szablon ? wszystkieWezly(szablon).map((w) => [w.id, w] as const) : []),
    [szablon],
  );
  const wezlyKarty = podglad && 'wezly' in podglad ? podglad.wezly : undefined;
  // Układ do konwersji kontenerów (swobodny ↔ kolumna / wiersz): ramki z bieżącego podglądu.
  const uklad = useMemo(() => (wezlyKarty ? ukladZWezlow(wezlyKarty) : undefined), [wezlyKarty]);

  const szablonDoGestu =
    szablon && !przyciaganie.linie ? { ...szablon, liniePomocnicze: undefined } : szablon;
  const gest = useGestSwobodny({
    szablon: szablonDoGestu,
    wezly: wezlyKarty,
    zaznaczone: aktywne,
    ustawZazn,
    karta: kartaRef,
    szerMm: szablon ? wymiaryKarty(szablon).szer : 1,
    przyciaganie,
    ustawTmp,
    upusc: (cel) => zmienSz((s) => upuscWezel(s, cel)),
    zatwierdz: (zmiany, klucz) => zmienSz((s) => zastosujZmiany(s, zmiany), klucz),
  });

  // Stan UI2 R4/R10: przeciąganie z lewego paska, powiększenie, Struktura, prawy panel, dymki stanu.
  const [przeciaganyRodzaj, ustawPrzeciaganyRodzaj] = useState<RodzajNowego>();
  const [nadKarta, ustawNadKarta] = useState(false);
  const [zoom, ustawZoom] = useState<'dopasuj' | number>('dopasuj');
  const [procentDopasuj, ustawProcentDopasuj] = useState(100);
  const [strukturaOtwarta, ustawStrukturaOtwarta] = useState(true);
  const [wysokoscStruktury, ustawWysokoscStruktury] = useState<number>(odczytajWysokoscStruktury);
  const [prawyPanelOtwarty, ustawPrawyPanelOtwarty] = useState(true);
  const [prawaZakladka, ustawPrawaZakladka] = useState<ZakladkaPrawa>('element');
  const [widoczneLinie, ustawWidoczneLinie] = useState(true);
  const [menuSzablonOtwarte, ustawMenuSzablonOtwarte] = useState(false);
  const [menuStrukturaOtwarte, ustawMenuStrukturaOtwarte] = useState(false);
  const [aktywnyDymekStanu, ustawAktywnyDymekStanu] = useState<DymekStanu | undefined>();
  const menuSzablonRef = useRef<HTMLDivElement>(null);
  const menuStrukturaRef = useRef<HTMLDivElement>(null);
  const pasekStanuRef = useRef<HTMLDivElement>(null);
  const gestGranicy = useRef<{ startY: number; startH: number } | undefined>(undefined);
  const zakonczGestGranicy = () => {
    if (!gestGranicy.current) return;
    gestGranicy.current = undefined;
    try {
      window.localStorage.setItem(KLUCZ_WYSOKOSCI_STRUKTURY, String(wysokoscStruktury));
    } catch {
      // Best-effort.
    }
  };

  // Zamykanie otwartych menu i dymków stanu kliknięciem obok (Esc obsługiwany w useKlawiszeEdytora).
  useEffect(() => {
    if (!menuSzablonOtwarte && !menuStrukturaOtwarte && !aktywnyDymekStanu) return;
    const klikPoza = (e: MouseEvent) => {
      const celKlik = e.target as Node;
      if (menuSzablonOtwarte && !menuSzablonRef.current?.contains(celKlik)) {
        ustawMenuSzablonOtwarte(false);
      }
      if (menuStrukturaOtwarte && !menuStrukturaRef.current?.contains(celKlik)) {
        ustawMenuStrukturaOtwarte(false);
      }
      if (aktywnyDymekStanu && !pasekStanuRef.current?.contains(celKlik)) {
        ustawAktywnyDymekStanu(undefined);
      }
    };
    document.addEventListener('mousedown', klikPoza);
    return () => document.removeEventListener('mousedown', klikPoza);
  }, [menuSzablonOtwarte, menuStrukturaOtwarte, aktywnyDymekStanu]);

  // Pomiar rzeczywistego powiększenia karty (w %) w trybie „Dopasuj”.
  const wymiaryDoZoom = szablon ? wymiaryKarty(szablon) : undefined;
  const szerDoZoom = wymiaryDoZoom?.szer ?? 0;
  const wysDoZoom = wymiaryDoZoom?.wys ?? 0;
  const maPodglad = Boolean(scenaPodgladu);
  useEffect(() => {
    if (zoom !== 'dopasuj') return;
    const el = kartaRef.current;
    if (!el || szerDoZoom <= 0) return;
    const zmierz = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) ustawProcentDopasuj(Math.max(10, Math.round((w / (szerDoZoom * 3.78)) * 100)));
    };
    zmierz();
    if (typeof ResizeObserver === 'undefined') return;
    const obs = new ResizeObserver(zmierz);
    obs.observe(el);
    return () => obs.disconnect();
  }, [szerDoZoom, wysDoZoom, zoom, maPodglad]);

  // Operacje liczone w aktualizatorze (na najnowszym szablonie); nowe id przekazywane przez zmienną.
  const zajeteKlucze = (): Iterable<string> => (bezDanych ? [] : (u.zajeteKlucze?.() ?? []));
  const { dodaj, usun, duplikuj, ruch, opakujW } = useOperacjeDrzewa({
    szablon,
    jeden,
    aktywne,
    zmienSz,
    bezDanych,
    zajeteKlucze,
    ustawZazn,
    ustawPrawaZakladka,
    fokusWDrzewie,
  });

  useSkrotyEdytora({
    edycja,
    szablon,
    jeden,
    wezlyPoId,
    gest,
    drzewo,
    kartaRef,
    aktywnyDymekStanu,
    ustawAktywnyDymekStanu,
    menuSzablonOtwarte,
    ustawMenuSzablonOtwarte,
    menuStrukturaOtwarte,
    ustawMenuStrukturaOtwarte,
    ustawWidoczneLinie,
    ustawZazn,
    wybierz,
    duplikuj,
    usun,
    ruch,
  });

  if (!szablon) {
    return (
      <section className="tresc">
        <h1>{u.teksty.brak}</h1>
        <a href={`#/projekt/${idProjektu}`}>{t('szablon.wrocDoKartek')}</a>
      </section>
    );
  }

  const celeZazn: Cel[] = wezlyKarty ? budujCele(szablon, wezlyKarty, aktywne) : [];
  const celUchwytow = celeZazn.length === aktywne.length ? celSkalowania(celeZazn) : undefined;
  const prostokatUchwytow =
    gest.stan?.rodzaj !== 'przesun' ? (celUchwytow?.lokalne ?? celUchwytow?.rect) : undefined;
  const rozmiarZaznaczenia =
    celUchwytow && celeZazn.length > 1 ? (
      <Sekcja tytul={t('nakladka.rozmiarZaznaczenia')}>
        {(['szer', 'wys'] as const).map((os) => (
          <Liczba
            key={os}
            etykieta={t(`nakladka.zaznaczenie.${os}`)}
            wartosc={zaokraglij(celUchwytow.rect[os], 3)}
            min={1}
            zmien={(wartosc) => {
              const rect = celUchwytow.rect;
              if (Math.abs(rect[os] - wartosc) < 0.0005) return;
              zmienSz(
                (s) =>
                  zastosujZmiany(
                    s,
                    skalujZaznaczenie(s, celeZazn, rect, { ...rect, [os]: wartosc }),
                  ),
                `rozmiar-zaznaczenia:${aktywne.join(',')}:${os}`,
              );
            }}
          />
        ))}
      </Sekcja>
    ) : undefined;
  const wyrownanie =
    celeZazn.length > 0 &&
    celeZazn.length === aktywne.length &&
    new Set(aktywne.map((x) => rodzicWezla(szablon, x)?.rodzic.id)).size === 1 ? (
      <PanelWyrownania
        cele={celeZazn}
        zastosuj={(zmiany) => zmienSz((x) => zastosujZmiany(x, zmiany))}
      />
    ) : undefined;
  const wymiary = (x: string) => wezlyKarty?.find((w) => w.id === x);
  const { szer, wys } = wymiaryKarty(szablon);
  // Zaokrąglone rogi karty także na podkładzie i cieniu podglądu (w % – niezależnie od skali).
  const promienKarty = szablon.postrzepienie?.sila
    ? 0
    : Math.min(szablon.promienRogow ?? 0, szer / 2, wys / 2);
  const pozaKarta = wezlyKarty
    ? elementyPozaKarta(wezlyKarty, szer, wys, szablon.korzen.id)
    : undefined;
  const korzen = (x: string) => x === szablon.korzen.id;
  // „Opakuj” – tylko elementy jednego rodzica (bez korzenia).
  const rodzice = new Set(aktywne.map((x) => rodzicWezla(szablon, x)?.rodzic.id));
  const moznaOpakowac = aktywne.length > 0 && rodzice.size === 1 && !rodzice.has(undefined);
  const r1 = jeden && !korzen(jeden.id) ? rodzicWezla(szablon, jeden.id) : undefined;
  const moznaWyzej = !!r1 && r1.indeks > 0;
  const moznaNizej = !!r1 && r1.indeks < r1.rodzic.dzieci.length - 1;
  const poprzedni = r1 ? r1.rodzic.dzieci[r1.indeks - 1] : undefined;
  const moznaDoKontenera = !!poprzedni && czyKontener(poprzedni);
  const moznaWyjac = !!r1 && r1.rodzic.id !== szablon.korzen.id;
  const korzenZazn = !jeden || jeden.id === szablon.korzen.id;
  // Element do panelu: jeden zaznaczony albo kilku tego samego typu (bez korzenia).
  const zaznWezly = aktywne.map((x) => wezlyPoId.get(x)).filter((w): w is Wezel => !!w);
  const edytowany =
    zaznWezly.length > 0 &&
    !aktywne.includes(szablon.korzen.id) &&
    zaznWezly.every((w) => w.typ === zaznWezly[0]!.typ)
      ? zaznWezly[0]
      : undefined;
  // Sekcja „Położenie”: wszystkie zaznaczone elementy leżą w tym samym kontenerze swobodnym.
  const rodzicSw = (() => {
    if (!edytowany) return undefined;
    const rp = aktywne.map((x) => rodzicWezla(szablon, x)?.rodzic);
    const r = rp[0];
    return r?.typ === 'swobodny' && rp.every((x) => x?.id === r.id) ? r : undefined;
  })();
  /** Rozmiary do zachowania miejsca elementu przy zmianie kotwicy (z bieżącego podglądu). */
  const rozmiaryKotwicy = (x: string) => {
    const rodzic = rodzicWezla(szablon, x)?.rodzic;
    const e = wezlyKarty?.find((w) => w.id === x);
    const r = rodzic && wezlyKarty?.find((w) => w.id === rodzic.id);
    if (!e || !r || !rodzic) return undefined;
    const p = rozwinOdstepy(rodzic.padding);
    const zamienione = e.obrot === 90 || e.obrot === 270;
    return {
      ramka: { szer: r.lokalne.szer - p.lewo - p.prawo, wys: r.lokalne.wys - p.gora - p.dol },
      element: zamienione
        ? { szer: e.lokalne.wys, wys: e.lokalne.szer }
        : { szer: e.lokalne.szer, wys: e.lokalne.wys },
    };
  };
  // Czcionki: role projektu, rodziny w projekcie i rodziny zapisane globalnie w przeglądarce.
  const rodziny = [
    ...new Set([
      ...projekt.zasoby.flatMap((z) => (z.rodzaj === 'czcionka' ? [z.rodzina] : [])),
      ...rodzinyGlobalne,
    ]),
  ];
  // Czcionki w dwóch grupach: „Systemowe” (wbudowane w aplikację) i „Moja biblioteka”.
  const wbudowane = new Set(
    projekt.zasoby.flatMap((z) =>
      z.rodzaj === 'czcionka' && z.zrodlo === 'wbudowana' ? [z.rodzina] : [],
    ),
  );
  const rodzinaTresci = zasoby.role.tresc ?? 'tresc';
  const domyslna = zasoby.czcionki.nazwyRodzin.includes(rodzinaTresci)
    ? rodzinaTresci
    : zasoby.zapasowa;
  const etykietaDomyslnej = domyslna
    ? t('wlasciwosci.czcionkaDomyslnaRodzina', { rodzina: domyslna })
    : t('wlasciwosci.czcionkaDomyslna');
  const czcionki = [
    ...roleProjektu(projekt).map((r) => ({
      wartosc: r,
      tekst:
        r === 'tresc'
          ? etykietaDomyslnej
          : t('wlasciwosci.rola', { rola: tJesliJest(`rola.${r}`) ?? r }),
    })),
    ...rodziny
      .filter((r) => wbudowane.has(r))
      .map((r) => ({ wartosc: r, tekst: r, grupa: t('biblioteka.zrodlo.systemowe') })),
    ...rodziny
      .filter((r) => !wbudowane.has(r))
      .map((r) => ({ wartosc: r, tekst: r, grupa: t('biblioteka.zrodlo.moja') })),
  ];
  // Obrazy biblioteki bez obrazów ramek 9-slice (te wybiera się jako ozdobnik, nie obraz).
  const obrazyRamek = new Set(zasobyElementow(projekt.biblioteka?.ozdobniki ?? []));
  const obrazy = projekt.zasoby.flatMap((z) =>
    z.rodzaj === 'obraz' && !obrazyRamek.has(z.id) ? [{ wartosc: z.id, tekst: z.nazwa }] : [],
  );
  const adresOzdobnikow = adresBiblioteki('ozdobniki', biezacyAdres());
  // Ozdobniki do wyborów: z widoku projektu i z biblioteki na żywo (dodane po otwarciu).
  const elementyWyboru = polaczElementy(projekt.biblioteka?.ozdobniki ?? [], zyweElementy);
  const podklad = u.podklad;

  const dozwoloneRodzaje = u.rodzajeDodaj ?? RODZAJE;
  const dozwoloneSet = new Set<RodzajNowego>(dozwoloneRodzaje);
  const grupyPaska: GrupaPaskaBocznego[] = GRUPY_ELEMENTOW.map((g) => ({
    id: g.id,
    nazwa: t(`edytor.grupa.${g.id}`),
    pozycje: g.rodzaje
      .filter((r) => dozwoloneSet.has(r))
      .map((r) => ({
        id: r,
        nazwa: t(`wezel.${r}`),
        podpowiedz: tJesliJest(`edytor.tip.${r}`) ?? undefined,
        ikona: IKONY_RODZAJOW[r],
        ...(r === 'swobodny' ? { odznaka: t('edytor.domyslny') } : {}),
        przeciagane: true,
        onKlik: () => dodaj(r),
        onPoczatekPrzeciagania: (e: React.DragEvent<HTMLButtonElement>) => {
          e.dataTransfer.setData('application/x-karty-rodzaj', r);
          e.dataTransfer.setData('text/plain', r);
          e.dataTransfer.effectAllowed = 'copy';
          ustawPrzeciaganyRodzaj(r);
        },
        onKoniecPrzeciagania: () => {
          ustawPrzeciaganyRodzaj(undefined);
          ustawNadKarta(false);
        },
      })),
  })).filter((g) => g.pozycje.length > 0);

  const stronaAktywna = u.strona ?? 'przod';
  const rewersyProjektu = projekt.rewersy ?? [];
  const maRewers = rewersyProjektu.length > 0;
  const adresPrzod = `#/projekt/${idProjektu}/szablon/${encodeURIComponent(
    projekt.szablony.find((s) => s.rewersId === id)?.id ?? projekt.szablony[0]?.id ?? id,
  )}`;
  const przypisanyRewersId =
    stronaAktywna === 'przod'
      ? (projekt.szablony.find((s) => s.id === id)?.rewersId ?? rewersyProjektu[0]?.id)
      : id;
  const adresTyl = przypisanyRewersId
    ? `#/projekt/${idProjektu}/rewers/${encodeURIComponent(przypisanyRewersId)}`
    : undefined;

  const zmienZoomKrok = (delta: -1 | 1) => {
    ustawZoom((poprzedni) => {
      const biezacy = poprzedni === 'dopasuj' ? procentDopasuj : poprzedni;
      if (delta > 0) {
        return POZIOMY_ZOOM.find((p) => p > biezacy) ?? POZIOMY_ZOOM[POZIOMY_ZOOM.length - 1]!;
      }
      for (let i = POZIOMY_ZOOM.length - 1; i >= 0; i--) {
        if (POZIOMY_ZOOM[i]! < biezacy) return POZIOMY_ZOOM[i]!;
      }
      return POZIOMY_ZOOM[0]!;
    });
  };

  const szerokoscPodgladu =
    zoom === 'dopasuj'
      ? `clamp(180px, ${(szer / wys) * 64}vh, calc(100vw - 500px))`
      : `${Math.round((szer * 3.78 * zoom) / 100)}px`;

  const onUpuscNaKarte = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    ustawNadKarta(false);
    const pobrany = (
      e.dataTransfer.getData('application/x-karty-rodzaj') ||
      e.dataTransfer.getData('text/plain') ||
      przeciaganyRodzaj ||
      ''
    ).trim() as RodzajNowego | '';
    ustawPrzeciaganyRodzaj(undefined);
    if (!pobrany || !dozwoloneSet.has(pobrany as RodzajNowego)) return;
    const rect = kartaRef.current?.getBoundingClientRect();
    if (rect && rect.width > 0 && rect.height > 0) {
      const xMm = zaokraglij(((e.clientX - rect.left) / rect.width) * szer, 1);
      const yMm = zaokraglij(((e.clientY - rect.top) / rect.height) * wys, 1);
      dodaj(pobrany as RodzajNowego, { x: xMm, y: yMm });
    } else {
      dodaj(pobrany as RodzajNowego);
    }
  };

  const krokiProjektu: DefinicjaKroku[] = [
    {
      id: 'szablony',
      numer: 1,
      etykieta: t('ui2.krok.szablony'),
      href: adresPrzod,
    },
    {
      id: 'karty',
      numer: 2,
      etykieta: t('ui2.krok.karty'),
      href: `#/projekt/${idProjektu}/karty`,
    },
    {
      id: 'druk',
      numer: 3,
      etykieta: t('ui2.krok.druk'),
      href: `#/projekt/${idProjektu}/drukuj`,
    },
  ];

  const stanZapisuUi2: StanZapisuUi2 =
    edycja.zapis.stan === 'zapisywanie'
      ? 'zapisywanie'
      : edycja.niezapisane
        ? 'niezapisane'
        : 'zapisano';

  return (
    <ElementyWlasneKontekst.Provider
      value={{
        elementy: elementyWyboru,
        adresBiblioteki: adresOzdobnikow,
        adresObrazu: (x) => zasoby.obrazy.get(x)?.adres,
        sprawdzWyjscie,
      }}
    >
      <div className="edytor-szablonu">
        <NaglowekProjektu
          nazwaProjektu={projekt.nazwa}
          edycjaNazwy={{
            wartosc: szablon.nazwa,
            etykieta: u.teksty.nazwa,
            onChange: u.zmienNazwe,
          }}
          aktywnyKrok="szablony"
          kroki={u.trybBiblioteki ? [] : krokiProjektu}
          hrefPowrotu={u.trybBiblioteki?.hrefPowrotu ?? '#/'}
          {...(u.trybBiblioteki
            ? {
                etykietaPowrotu: u.trybBiblioteki.etykietaPowrotu,
                ...(u.trybBiblioteki.dopisekKopii
                  ? { podtytul: u.trybBiblioteki.dopisekKopii }
                  : {}),
              }
            : {})}
          onNawiguj={sprawdzWyjscie}
          mozeCofnac={edycja.mozeCofnac}
          mozePonowic={edycja.mozePonowic}
          onCofnij={edycja.cofnij}
          onPonow={edycja.ponow}
          stanZapisu={stanZapisuUi2}
          onZapisz={() => void edycja.zapiszTeraz().catch(() => undefined)}
          akcjaGlowna={u.trybBiblioteki ? u.trybBiblioteki.akcjaGlowna : u.akcjaGlowna}
        />
        <input
          ref={plikImportu}
          type="file"
          hidden
          accept={ACCEPT_PLIKU_SZABLONU}
          aria-label={t('szablon.importujPlik')}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void importujPlik(f);
          }}
        />
        {podklad && (
          <input
            ref={plikPodkladuRef}
            type="file"
            accept="image/png,image/jpeg"
            data-testid="plik-podkladu"
            className="tylko-czytnik"
            tabIndex={-1}
            aria-label={t('podklad.wczytaj')}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) podklad.wczytaj(f);
            }}
          />
        )}
        {oknoWyjscia}
        {oknoAi && (
          <Suspense fallback={null}>
            <OknoUkladuZeZdjecia
              szablon={szablon}
              bezDanych={bezDanych}
              zajeteKlucze={zajeteKlucze}
              podglad={(s) => {
                try {
                  const w = u.rysuj(u.kluczRysunku(s), {
                    czcionki: zasoby.czcionki,
                    obraz: (x) => zasoby.obrazy.get(x)?.info,
                    ...(zasoby.elementy ? { elementy: zasoby.elementy } : {}),
                  });
                  return scenaDoSvg(w.scena, {
                    adresObrazu: (x) => zasoby.obrazy.get(x)?.adres,
                    przedrostekId: `ai-${u.przedrostekSvg}`,
                  });
                } catch {
                  return undefined;
                }
              }}
              wstaw={(f) => zmienSz(f)}
              {...(podklad ? { dolaczPodklad: podklad.wczytaj } : {})}
              zamknij={() => {
                ustawOknoAi(false);
                przyciskAi.current?.focus();
              }}
            />
          </Suspense>
        )}
        <h1 className="tylko-czytnik">{u.teksty.tytul}</h1>
        {(u.kopia || (komunikatPliku && !komunikatPliku.blad)) && (
          <div role="status" className="edytor-ui2-komunikat-pliku">
            {u.kopia && <a href={u.kopia.adres}>{u.kopia.tekst}</a>}
            {komunikatPliku && !komunikatPliku.blad && (
              <>
                {komunikatPliku.link &&
                  (komunikatPliku.link.adres ? (
                    <a href={komunikatPliku.link.adres}>{komunikatPliku.link.tekst}</a>
                  ) : (
                    <span>{komunikatPliku.link.tekst}</span>
                  ))}{' '}
                {komunikatPliku.tekst}
              </>
            )}
          </div>
        )}
        {komunikatPliku?.blad && (
          <p role="alert" className="uwaga">
            {komunikatPliku.tekst}
          </p>
        )}
        <div className="uklad-szablonu edytor-ui2-uklad">
          <PasekBoczny
            ekranId="edytor"
            tytul={t('edytor.dodajElement')}
            grupy={grupyPaska}
            wskazowka={t('edytor.wskazowkaDodaj')}
            domyslnieRozwiniety={false}
          />

          <div className="edytor-ui2-srodek">
            <PasekZakladek
              u={u}
              stronaAktywna={stronaAktywna}
              menuSzablonRef={menuSzablonRef}
              przyciskAi={przyciskAi}
              menuSzablonOtwarte={menuSzablonOtwarte}
              ustawMenuSzablonOtwarte={ustawMenuSzablonOtwarte}
              eksportujPlik={eksportujPlik}
              plikImportu={plikImportu}
              ustawOknoAi={ustawOknoAi}
              ustawPrawyPanelOtwarty={ustawPrawyPanelOtwarty}
              ustawPrawaZakladka={ustawPrawaZakladka}
              maRewers={maRewers}
              adresPrzod={adresPrzod}
              adresTyl={adresTyl}
              sprawdzWyjscie={sprawdzWyjscie}
            />

            <LinijkiKarty
              szer={szer}
              wys={wys}
              kartaRef={kartaRef}
              linie={szablon.liniePomocnicze ?? []}
              widoczne={widoczneLinie}
              ariaLabel={u.teksty.podglad}
              zaznaczenieMm={
                prostokatUchwytow ??
                (edytowany && wymiary(edytowany.id)
                  ? {
                      x: wymiary(edytowany.id)!.lokalne.x,
                      y: wymiary(edytowany.id)!.lokalne.y,
                      szer: wymiary(edytowany.id)!.lokalne.szer,
                      wys: wymiary(edytowany.id)!.lokalne.wys,
                    }
                  : undefined)
              }
              zmienLinie={(nowe) =>
                zmienSz(
                  (s) =>
                    nowe.length > 0
                      ? { ...s, liniePomocnicze: nowe }
                      : { ...s, liniePomocnicze: undefined },
                  'linie-pomocnicze',
                )
              }
            >
              <PodgladKarty
                podglad={podglad}
                szablon={szablon}
                szer={szer}
                wys={wys}
                kartaRef={kartaRef}
                szerokoscPodgladu={szerokoscPodgladu}
                promienKarty={promienKarty}
                gest={gest}
                przeciaganyRodzaj={przeciaganyRodzaj}
                nadKarta={nadKarta}
                ustawNadKarta={ustawNadKarta}
                onUpuscNaKarte={onUpuscNaKarte}
                podklad={podklad}
                wezlyPoId={wezlyPoId}
                aktywne={aktywne}
                wybierz={wybierz}
                pustaKarta={pustaKarta}
                dozwoloneRodzaje={dozwoloneRodzaje}
                dodaj={dodaj}
                przyciaganie={przyciaganie}
                prostokatUchwytow={prostokatUchwytow}
                celUchwytow={celUchwytow}
                celeZazn={celeZazn}
              />
            </LinijkiKarty>

            <PasekStanu
              pasekStanuRef={pasekStanuRef}
              szer={szer}
              wys={wys}
              szablon={szablon}
              aktywnyDymekStanu={aktywnyDymekStanu}
              ustawAktywnyDymekStanu={ustawAktywnyDymekStanu}
              przyciaganie={przyciaganie}
              ustawPrzyciaganie={ustawPrzyciaganie}
              podklad={podklad}
              projekt={projekt}
              plikPodkladuRef={plikPodkladuRef}
              widoczneLinie={widoczneLinie}
              ustawWidoczneLinie={ustawWidoczneLinie}
              zmienSz={zmienSz}
              zoom={zoom}
              procentDopasuj={procentDopasuj}
              zmienZoomKrok={zmienZoomKrok}
              ustawZoom={ustawZoom}
            />
          </div>

          {prawyPanelOtwarty && (
            <div className="edytor-ui2-prawa-kolumna">
              <PanelWlasciwosci
                u={u}
                prawaZakladka={prawaZakladka}
                edytowany={edytowany}
                aktywne={aktywne}
                szablon={szablon}
                zmienSz={zmienSz}
                czcionki={czcionki}
                obrazy={obrazy}
                wymiary={wymiary}
                uklad={uklad}
                schowek={schowek}
                ustawSchowek={ustawSchowek}
                bezDanych={bezDanych}
                adresOzdobnikow={adresOzdobnikow}
                sprawdzWyjscie={sprawdzWyjscie}
                rozmiarZaznaczenia={rozmiarZaznaczenia}
                rodzicSw={rodzicSw}
                rozmiaryKotwicy={rozmiaryKotwicy}
                wyrownanie={wyrownanie}
                zajeteKlucze={zajeteKlucze}
              />

              <PanelStruktury
                u={u}
                szablon={szablon}
                strukturaOtwarta={strukturaOtwarta}
                ustawStrukturaOtwarta={ustawStrukturaOtwarta}
                wysokoscStruktury={wysokoscStruktury}
                ustawWysokoscStruktury={ustawWysokoscStruktury}
                gestGranicyRef={gestGranicy}
                zakonczGestGranicy={zakonczGestGranicy}
                moznaWyzej={moznaWyzej}
                moznaNizej={moznaNizej}
                moznaDoKontenera={moznaDoKontenera}
                moznaWyjac={moznaWyjac}
                moznaOpakowac={moznaOpakowac}
                ruch={ruch}
                jeden={jeden}
                korzenZazn={korzenZazn}
                duplikuj={duplikuj}
                usun={usun}
                aktywne={aktywne}
                menuStrukturaRef={menuStrukturaRef}
                menuStrukturaOtwarte={menuStrukturaOtwarte}
                ustawMenuStrukturaOtwarte={ustawMenuStrukturaOtwarte}
                opakujW={opakujW}
                drzewo={drzewo}
                wybierz={wybierz}
                pozaKarta={pozaKarta}
                pustaKarta={pustaKarta}
              />
            </div>
          )}

          <PrawyPasek
            prawyPanelOtwarty={prawyPanelOtwarty}
            ustawPrawyPanelOtwarty={ustawPrawyPanelOtwarty}
            prawaZakladka={prawaZakladka}
            ustawPrawaZakladka={ustawPrawaZakladka}
          />
        </div>
      </div>
    </ElementyWlasneKontekst.Provider>
  );
}
