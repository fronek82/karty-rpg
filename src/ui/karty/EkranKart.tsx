import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { wykryjNowszeWersje } from '../../dane/aktualizacjaSzablonu';
import { czyProjektRewersowy } from '../../dane/baza';
import { type WpisSzablonu } from '../../dane/bibliotekaSzablonow';
import { kolumnySzablonu } from '../../dane/edycja';
import { rewersKarty } from '../../dane/rewers';
import { nazwaKarty } from '../../dane/szablon';
import { t } from '../../i18n';
import { type Karta, type PrzypisanieRewersu, type Szablon } from '../../model/szablon';
import { renderujRewers, type KontekstRenderowania } from '../../silnik/karta';
import { scenaDoSvg } from '../../silnik/svg';
import { baza } from '../bazaUI';
import { ImportDanych } from '../kartka/ImportDanych';
import { usePasekKomunikatu } from '../PasekKomunikatu';
import { OknoNowySzablon } from '../start/OknoNowySzablon';
import { NaglowekProjektu, type DefinicjaKroku, type StanZapisuUi2 } from '../ui2/NaglowekProjektu';
import { PasekBoczny, type GrupaPaskaBocznego } from '../ui2/PasekBoczny';
import type { ProjektWEdycji } from '../useProjekt';
import { useSkrotZapisu, useStrazWyjscia } from '../zapisReczny';
import { useZgodnoscTylu } from '../zgodnoscTylu';
import { OknoAktualizacjiSzablonu } from './OknoAktualizacjiSzablonu';
import { OknoPrzeniesieniaKart } from './OknoPrzeniesieniaKart';
import { useRozmiaryTekstu } from './RozmiaryTekstu';
import './kartyUi2.css';
import {
  kolumnaTekstowa,
  ostrzezeniaDpiZPamieci,
  renderPrzoduZPamieci,
  wczytajUstawieniaWidokuKart,
  wczytajWielkoscKafelkow,
  wielowierszowa,
  zapiszUstawieniaWidokuKart,
  zapiszWielkoscKafelkow,
  type UstawieniaWidokuKart,
  type WpisKarty,
} from './ekranKart/pamiec';
import {
  czyKolejnoscNieaktualna,
  polaDoSortowania,
  problemyKarty,
  uporzadkujWpisy,
  wpisyWedlugZamrozenia,
  wymiaryTyluKarty,
} from './ekranKart/porzadekKart';
import type { KierunekSortowania } from './ekranKart/typy';
import { operacjeKart } from './ekranKart/operacjeKart';
import { PasekFiltrow } from './ekranKart/PasekFiltrow';
import { ListaKart } from './ekranKart/ListaKart';
import { OknoPodgladuKarty } from './ekranKart/OknoPodgladuKarty';
import { PanelWybranych } from './ekranKart/PanelWybranych';

/**
 * Ekran „Krok 2: Karty” (UI2 R6, wzór: docs/makiety-ui2/Karty.dc.html).
 * Służy wyłącznie do wypełniania danych kart, liczby kopii i wyboru tyłu (decyzja D9).
 * Działa bezpośrednio na `projekt.talie` bez zmian w modelu ani silniku.
 */
export function EkranKart({
  edycja,
  tylkoProblemyNaStart = false,
}: {
  edycja: ProjektWEdycji;
  /** Po wejściu z ekranu Druk („Pokaż karty”) włącza filtr „Tylko karty z problemami”. */
  tylkoProblemyNaStart?: boolean;
}) {
  const { projekt, zmien, zasoby: zEdycji } = edycja;
  const zasoby = zEdycji.zasoby;
  const idProjektu = encodeURIComponent(projekt.id);
  // Dawny projekt „samego tyłu” (kreator tyłu): link do edycji tyłu w pustym stanie kroku Karty.
  const tylSamodzielny = czyProjektRewersowy(projekt) ? projekt.rewersy?.[0] : undefined;

  useSkrotZapisu(edycja.zapiszTeraz);
  const { sprawdzWyjscie, okno: oknoWyjscia } = useStrazWyjscia(edycja);

  const { potwierdz, okno: oknoZgodnosci } = useZgodnoscTylu();

  const [widok, ustawWidok] = useState<'podglad' | 'tabela'>('podglad');
  const [strona, ustawStrona] = useState<'przod' | 'tyl' | 'obie'>('przod');
  const [wielkoscKafelkow, ustawWielkoscKafelkowStan] = useState(wczytajWielkoscKafelkow);
  const [szukaj, ustawSzukaj] = useState('');
  const [filtrSzablonu, ustawFiltrSzablonu] = useState('');
  const [tylkoProblemy, ustawTylkoProblemy] = useState(tylkoProblemyNaStart);

  // Podmień tymczasowy adres `…/karty/problemy` na zwykły `…/karty`, żeby odświeżenie nie trzymało filtra.
  useEffect(() => {
    if (!tylkoProblemyNaStart) return;
    const docelowy = `#/projekt/${idProjektu}/karty`;
    if (window.location.hash !== docelowy) {
      window.history.replaceState(null, '', docelowy);
    }
  }, [tylkoProblemyNaStart, idProjektu]);
  const [ustawieniaWidoku, ustawUstawieniaWidoku] = useState<UstawieniaWidokuKart>(
    wczytajUstawieniaWidokuKart,
  );
  const czyPierwszyRenderWidoku = useRef(true);
  useEffect(() => {
    if (czyPierwszyRenderWidoku.current) {
      czyPierwszyRenderWidoku.current = false;
      return;
    }
    zapiszUstawieniaWidokuKart(ustawieniaWidoku);
  }, [ustawieniaWidoku]);

  const ustawPoleSortowania = (pole: string) => ustawUstawieniaWidoku((pop) => ({ ...pop, pole }));
  const ustawKierunekSortowania = (kierunek: KierunekSortowania) =>
    ustawUstawieniaWidoku((pop) => ({ ...pop, kierunek }));
  const ustawPoleGrupowania = (grupuj: string) =>
    ustawUstawieniaWidoku((pop) => ({ ...pop, grupuj }));

  const [odswiezenieSortowania, ustawOdswiezenieSortowania] = useState(0);
  const [zamrozonaKolejnosc, ustawZamrozonaKolejnosc] = useState<{
    klucz: string;
    ids: string[];
  }>({ klucz: '', ids: [] });
  const [podgladKartyId, ustawPodgladKartyId] = useState<string | null>(null);
  const [zaznaczone, ustawZaznaczone] = useState<string[]>([]);

  const ustawWielkoscKafelkow = (n: number) => {
    ustawWielkoscKafelkowStan(n);
    zapiszWielkoscKafelkow(n);
  };
  const [nadUpuszczaniem, ustawNadUpuszczaniem] = useState(false);
  const [szukajBiblioteki, ustawSzukajBiblioteki] = useState('');
  const [oknoNowegoSzablonu, ustawOknoNowegoSzablonu] = useState(false);
  const [oknoPrzeniesienia, ustawOknoPrzeniesienia] = useState(false);
  const [oknoImportu, ustawOknoImportu] = useState(false);
  const [wpisySzablonow, ustawWpisySzablonow] = useState<WpisSzablonu[]>([]);
  const [aktualizowanyCel, ustawAktualizowanyCel] = useState<
    { rodzaj: 'awers' | 'rewers'; idWProjekcie: string } | undefined
  >();
  const [wersjaKomunikatu, ustawWersjeKomunikatu] = useState<number | undefined>();
  const { pasek: pasekKomunikatu, pokaz: pokazKomunikat } = usePasekKomunikatu();

  const odswiezSzablonyBiblioteki = () => {
    void baza()
      .szablonyBiblioteki()
      .then((lista) => ustawWpisySzablonow(lista))
      .catch(() => undefined);
  };

  useEffect(() => {
    let aktywny = true;
    const odswiez = () => {
      void baza()
        .szablonyBiblioteki()
        .then((lista) => {
          if (aktywny) ustawWpisySzablonow(lista);
        })
        .catch(() => undefined);
    };
    odswiez();
    window.addEventListener('focus', odswiez);
    return () => {
      aktywny = false;
      window.removeEventListener('focus', odswiez);
    };
  }, []);

  const nowszeWersje = useMemo(
    () => wykryjNowszeWersje(projekt, wpisySzablonow),
    [projekt, wpisySzablonow],
  );
  const aktualizowanaWersja = useMemo(
    () =>
      aktualizowanyCel
        ? nowszeWersje.find(
            (n) =>
              n.rodzaj === aktualizowanyCel.rodzaj &&
              n.idWProjekcie === aktualizowanyCel.idWProjekcie,
          )
        : undefined,
    [aktualizowanyCel, nowszeWersje],
  );
  const nowszePoSzablonie = useMemo(
    () =>
      new Map(
        nowszeWersje.filter((n) => n.rodzaj === 'awers').map((n) => [n.idWProjekcie, n] as const),
      ),
    [nowszeWersje],
  );

  const szablonyPoId = useMemo(
    () => new Map(projekt.szablony.map((s) => [s.id, s] as const)),
    [projekt.szablony],
  );

  const wszystkieWpisy = useMemo<WpisKarty[]>(() => {
    const rewersyPoId = new Map((projekt.rewersy ?? []).map((r) => [r.id, r] as const));
    const lista: WpisKarty[] = [];
    for (const talia of projekt.talie) {
      for (const karta of talia.karty) {
        const szablon = szablonyPoId.get(karta.szablonId);
        const rewers = rewersKarty(rewersyPoId, karta, szablon ?? {}, talia);
        const nazwa = nazwaKarty(karta.dane, szablon).trim();
        lista.push({
          talia,
          karta,
          szablon,
          rewers,
          etykieta: nazwa || szablon?.nazwa || t('karty.bezNazwy'),
        });
      }
    }
    return lista;
  }, [projekt, szablonyPoId]);

  const ctxRenderu = useMemo<KontekstRenderowania>(
    () => ({
      czcionki: zasoby.czcionki,
      obraz: (id) => zasoby.obrazy.get(id)?.info,
      ...(zasoby.elementy ? { elementy: zasoby.elementy } : {}),
    }),
    [zasoby.czcionki, zasoby.obrazy, zasoby.elementy],
  );

  const renderPrzodu = (w: WpisKarty) => renderPrzoduZPamieci(w, ctxRenderu);

  const liczbaProblemow = useMemo(
    () =>
      wszystkieWpisy.filter((w) => problemyKarty(w, renderPrzoduZPamieci(w, ctxRenderu)).length > 0)
        .length,
    [wszystkieWpisy, ctxRenderu],
  );

  const polaSortowania = useMemo(() => {
    const listaSz = filtrSzablonu
      ? [szablonyPoId.get(filtrSzablonu)].filter((x): x is Szablon => !!x)
      : projekt.szablony;
    return polaDoSortowania(listaSz);
  }, [projekt.szablony, filtrSzablonu, szablonyPoId]);

  const aktywnePoleSortowania = polaSortowania.some((p) => p.klucz === ustawieniaWidoku.pole)
    ? ustawieniaWidoku.pole
    : '';
  const aktywnePoleGrupowania =
    widok === 'podglad' && polaSortowania.some((p) => p.klucz === ustawieniaWidoku.grupuj)
      ? ustawieniaWidoku.grupuj
      : '';
  const aktywnePorzadkowanie = Boolean(aktywnePoleSortowania || aktywnePoleGrupowania);
  const aktywneZamrozenie = aktywnePorzadkowanie || tylkoProblemy;

  const wpisyPoFiltrzeBazowym = useMemo(() => {
    const fraza = szukaj.trim().toLowerCase();
    return wszystkieWpisy.filter((w) => {
      if (filtrSzablonu && w.karta.szablonId !== filtrSzablonu) return false;
      if (!fraza) return true;
      if (w.etykieta.toLowerCase().includes(fraza)) return true;
      if (w.szablon?.nazwa.toLowerCase().includes(fraza)) return true;
      return Object.values(w.karta.dane).some((v) => v.toLowerCase().includes(fraza));
    });
  }, [wszystkieWpisy, filtrSzablonu, szukaj]);

  // Zamrażanie kolejności i zbioru kart z filtra problemów podczas edycji pól: listę id przeliczamy
  // tylko przy zmianie sortowania, grupowania, filtrów, szukania, zbioru id kart albo ręcznym
  // odświeżeniu – edycja danych karty go nie zmienia, więc naprawiona karta zostaje do odświeżenia.
  const kluczZbioruId = useMemo(
    () =>
      wszystkieWpisy
        .map((w) => w.karta.id)
        .sort()
        .join('\0'),
    [wszystkieWpisy],
  );
  const kluczZamrozenia = aktywneZamrozenie
    ? JSON.stringify([
        aktywnePoleSortowania,
        ustawieniaWidoku.kierunek,
        aktywnePoleGrupowania,
        filtrSzablonu,
        szukaj,
        tylkoProblemy,
        odswiezenieSortowania,
        kluczZbioruId,
      ])
    : '';

  const aktualnaKolejnoscIds = useMemo(() => {
    if (!aktywneZamrozenie) return [];
    const doUporzadkowania = tylkoProblemy
      ? wpisyPoFiltrzeBazowym.filter(
          (w) => problemyKarty(w, renderPrzoduZPamieci(w, ctxRenderu)).length > 0,
        )
      : wpisyPoFiltrzeBazowym;
    return uporzadkujWpisy(doUporzadkowania, {
      pole: aktywnePoleSortowania,
      kierunek: ustawieniaWidoku.kierunek,
      grupuj: aktywnePoleGrupowania,
    }).map((w) => w.karta.id);
  }, [
    aktywneZamrozenie,
    tylkoProblemy,
    wpisyPoFiltrzeBazowym,
    ctxRenderu,
    aktywnePoleSortowania,
    ustawieniaWidoku.kierunek,
    aktywnePoleGrupowania,
  ]);

  let aktywnaKolejnoscIds = zamrozonaKolejnosc.ids;
  // Pusta zamrożona lista filtra problemów (np. przed załadowaniem czcionek po wejściu z Druku)
  // nie blokuje widoku – przeliczamy ją, gdy problemy się pojawią.
  const pustaListaProblemow =
    tylkoProblemy && zamrozonaKolejnosc.ids.length === 0 && aktualnaKolejnoscIds.length > 0;
  if (zamrozonaKolejnosc.klucz !== kluczZamrozenia || pustaListaProblemow) {
    aktywnaKolejnoscIds = aktualnaKolejnoscIds;
    ustawZamrozonaKolejnosc({ klucz: kluczZamrozenia, ids: aktywnaKolejnoscIds });
  }

  const widoczneWpisy = useMemo(
    () =>
      aktywneZamrozenie
        ? wpisyWedlugZamrozenia(wpisyPoFiltrzeBazowym, aktywnaKolejnoscIds, tylkoProblemy)
        : wpisyPoFiltrzeBazowym,
    [aktywneZamrozenie, wpisyPoFiltrzeBazowym, aktywnaKolejnoscIds, tylkoProblemy],
  );

  const kolejnoscNieaktualna =
    aktywneZamrozenie && czyKolejnoscNieaktualna(aktywnaKolejnoscIds, aktualnaKolejnoscIds);
  const odswiezKolejnosc = () => ustawOdswiezenieSortowania((n) => n + 1);

  // Gdy podglądana karta zniknie z widocznych (np. po filtrze lub usunięciu), zerujemy stan,
  // żeby okno nie otwierało się samoczynnie po późniejszej zmianie filtra.
  const podgladWidoczny =
    podgladKartyId !== null && widoczneWpisy.some((w) => w.karta.id === podgladKartyId);
  if (podgladKartyId !== null && !podgladWidoczny) {
    ustawPodgladKartyId(null);
  }

  const aktywneIds = useMemo(() => {
    const dostepne = new Set(wszystkieWpisy.map((w) => w.karta.id));
    const przefiltrowane = zaznaczone.filter((id) => dostepne.has(id));
    if (przefiltrowane.length > 0) return przefiltrowane;
    return widoczneWpisy[0] ? [widoczneWpisy[0].karta.id] : [];
  }, [wszystkieWpisy, widoczneWpisy, zaznaczone]);

  const wybraneWpisy = useMemo(
    () => wszystkieWpisy.filter((w) => aktywneIds.includes(w.karta.id)),
    [wszystkieWpisy, aktywneIds],
  );
  const aktywnyWpis = wybraneWpisy.length === 1 ? wybraneWpisy[0] : undefined;
  // „Ta karta” w rozmiarze tekstu: ostatnio zaznaczona.
  const biezacyWpis = wybraneWpisy.find((w) => w.karta.id === aktywneIds[aktywneIds.length - 1]);

  const svgPrzodu = (w: WpisKarty, sufiks: string): string => {
    const r = renderPrzodu(w);
    if (!r) return '';
    try {
      return scenaDoSvg(r.scena, {
        adresObrazu: (id) => zasoby.obrazy.get(id)?.adres,
        przedrostekId: `kp-${sufiks}-${w.karta.id}-`,
      });
    } catch {
      return '';
    }
  };

  const svgTylu = (w: WpisKarty, sufiks: string): string => {
    if (!w.rewers) return '';
    try {
      const wym = wymiaryTyluKarty(w);
      const awers = w.szablon ? { awers: { szablon: w.szablon, dane: w.karta.dane } } : undefined;
      const docelowy =
        wym && !wym.innyRozmiar && w.szablon
          ? {
              szer: wym.szer,
              wys: wym.wys,
              ...(wym.promienRogow !== undefined ? { promienRogow: wym.promienRogow } : {}),
              ...awers,
            }
          : awers;
      const r = renderujRewers(w.rewers, ctxRenderu, docelowy);
      return scenaDoSvg(r.scena, {
        adresObrazu: (id) => zasoby.obrazy.get(id)?.adres,
        przedrostekId: `kt-${sufiks}-${w.karta.id}-`,
      });
    } catch {
      return '';
    }
  };

  const rozmiary = useRozmiaryTekstu({
    biezaca: biezacyWpis,
    zaznaczone: wybraneWpisy,
    stany: biezacyWpis && renderPrzodu(biezacyWpis)?.polaTekstu,
    zmien: (f) => zmien(f),
  });

  const wpisyPoId = useMemo(
    () => new Map(wpisySzablonow.map((w) => [w.id, w] as const)),
    [wpisySzablonow],
  );
  const powrotKarty = encodeURIComponent(`/projekt/${idProjektu}/karty`);
  const {
    dodajKarteSzablonu,
    duplikujWybrane,
    utworzCiagDalszy,
    przesunWybrane,
    usunWybrane,
    zmienPoleKarty,
    zmienKopie,
    dodajKarteZMoichSzablonow,
    zmienTyl,
    zmienTylKarty,
    eksportujCsv,
    zatwierdzAktualizacje,
    przeniesWybraneNaSzablon,
    otworzWMoichSzablonach,
    otworzTylWMoichSzablonach,
    importujKarty,
  } = operacjeKart({
    projekt,
    edycja,
    zmien,
    aktywneIds,
    aktywnyWpis,
    wybraneWpisy,
    wszystkieWpisy,
    ctxRenderu,
    filtrSzablonu,
    pokazKomunikat,
    potwierdz,
    powrotKarty,
    szablonyPoId,
    wpisyPoId,
    ustawAktualizowanyCel,
    ustawOknoPrzeniesienia,
    ustawWersjeKomunikatu,
    ustawZaznaczone,
  });

  // „Zaznacz wszystkie” (przycisk i Ctrl+A poza polami) – widoczne karty, np. do „Przenieś na szablon…”.
  const zaznaczWszystkie = () => ustawZaznaczone(widoczneWpisy.map((w) => w.karta.id));
  useEffect(() => {
    const klawisz = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'a') return;
      const el = document.activeElement as HTMLElement | null;
      if (el?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) return;
      e.preventDefault();
      ustawZaznaczone(widoczneWpisy.map((w) => w.karta.id));
    };
    window.addEventListener('keydown', klawisz);
    return () => window.removeEventListener('keydown', klawisz);
  }, [widoczneWpisy]);

  const wybierzKarte = (
    id: string,
    e: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean },
  ) => {
    if (e.ctrlKey || e.metaKey) {
      ustawZaznaczone((pop) => (pop.includes(id) ? pop.filter((x) => x !== id) : [...pop, id]));
    } else if (e.shiftKey && aktywneIds.length > 0) {
      const listaIds = widoczneWpisy.map((w) => w.karta.id);
      const start = listaIds.indexOf(aktywneIds[0]!);
      const koniec = listaIds.indexOf(id);
      if (start !== -1 && koniec !== -1) {
        const [a, b] = start < koniec ? [start, koniec] : [koniec, start];
        ustawZaznaczone(listaIds.slice(a, b + 1));
        return;
      }
      ustawZaznaczone([id]);
    } else {
      ustawZaznaczone([id]);
    }
  };

  const onUpuscSzablon = (e: DragEvent) => {
    e.preventDefault();
    ustawNadUpuszczaniem(false);
    const bibId = e.dataTransfer.getData('application/x-karty-bib-szablon').trim();
    if (bibId) {
      const wpis = wpisyPoId.get(bibId);
      if (wpis) {
        dodajKarteZMoichSzablonow(wpis);
        return;
      }
    }
    const szId = (
      e.dataTransfer.getData('application/x-karty-szablon') ||
      e.dataTransfer.getData('text/plain') ||
      ''
    ).trim();
    if (szId && szablonyPoId.has(szId)) {
      dodajKarteSzablonu(szId);
    }
  };

  const sumaKopii = wszystkieWpisy.reduce((acc, w) => acc + w.karta.ilosc, 0);
  const przyblizoneArkusze = sumaKopii === 0 ? 0 : Math.ceil(sumaKopii / 9);

  // Plan S (S5, D-S4): projekt ma wyłącznie kroki 1 Karty → 2 Druk (szablony edytuje się w Moich szablonach).
  const kroki: DefinicjaKroku[] = [
    { id: 'karty', numer: 1, etykieta: t('ui2.krok.karty'), href: `#/projekt/${idProjektu}/karty` },
    { id: 'druk', numer: 2, etykieta: t('ui2.krok.druk'), href: `#/projekt/${idProjektu}/drukuj` },
  ];

  const stanZapisu: StanZapisuUi2 =
    edycja.zapis.stan === 'zapisywanie'
      ? 'zapisywanie'
      : edycja.niezapisane
        ? 'niezapisane'
        : 'zapisano';

  // Szablony z „Moich szablonów” nieobecne jeszcze w projekcie (porównane po zrodlo.id).
  const zrodlaAwersowWProjekcie = useMemo(
    () => new Set(projekt.szablony.map((s) => s.zrodlo?.id).filter((x): x is string => !!x)),
    [projekt.szablony],
  );
  const szablonyZBiblioteki = useMemo(
    () => wpisySzablonow.filter((w) => w.rodzaj === 'awers' && !zrodlaAwersowWProjekcie.has(w.id)),
    [wpisySzablonow, zrodlaAwersowWProjekcie],
  );
  const widoczneZBiblioteki = useMemo(() => {
    const f = szukajBiblioteki.trim().toLocaleLowerCase('pl');
    if (!f) return szablonyZBiblioteki;
    return szablonyZBiblioteki.filter((w) => w.nazwa.toLocaleLowerCase('pl').includes(f));
  }, [szablonyZBiblioteki, szukajBiblioteki]);

  const zrodlaRewersowWProjekcie = useMemo(
    () => new Set((projekt.rewersy ?? []).map((r) => r.zrodlo?.id).filter((x): x is string => !!x)),
    [projekt.rewersy],
  );
  const rewersyZBiblioteki = useMemo(
    () =>
      wpisySzablonow.filter((w) => w.rodzaj === 'rewers' && !zrodlaRewersowWProjekcie.has(w.id)),
    [wpisySzablonow, zrodlaRewersowWProjekcie],
  );

  const grupyPaska: GrupaPaskaBocznego[] = [
    {
      id: 'w-projekcie',
      nazwa: t('karty.grupaWProjekcie'),
      pozycje: projekt.szablony.map((sz) => {
        const maNowsza = nowszePoSzablonie.has(sz.id);
        return {
          id: `sz-${sz.id}`,
          nazwa: sz.nazwa,
          ...(maNowsza ? { odznaka: '●', podpowiedz: t('karty.nowszaWersja') } : {}),
          ikona: 'M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z',
          przeciagane: true,
          onKlik: () => dodajKarteSzablonu(sz.id),
          onPoczatekPrzeciagania: (e: DragEvent<HTMLButtonElement>) => {
            e.dataTransfer.setData('application/x-karty-szablon', sz.id);
            e.dataTransfer.setData('text/plain', sz.id);
            e.dataTransfer.effectAllowed = 'copy';
          },
        };
      }),
    },
    {
      id: 'moje-szablony',
      nazwa: t('karty.grupaZMoichSzablonow'),
      naglowekDodatkowy:
        szablonyZBiblioteki.length > 0 ? (
          <input
            type="search"
            className="karty-ui2-pasek-szukaj"
            aria-label={t('karty.szukajZMoichSzablonow')}
            placeholder={t('karty.szukajZMoichSzablonow')}
            value={szukajBiblioteki}
            onChange={(e) => ustawSzukajBiblioteki(e.target.value)}
          />
        ) : undefined,
      pozycje: [
        ...widoczneZBiblioteki.map((w) => ({
          id: `bib-${w.id}`,
          nazwa: w.nazwa,
          ikona: 'M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z',
          przeciagane: true,
          onKlik: () => dodajKarteZMoichSzablonow(w),
          onPoczatekPrzeciagania: (e: DragEvent<HTMLButtonElement>) => {
            e.dataTransfer.setData('application/x-karty-bib-szablon', w.id);
            e.dataTransfer.setData('text/plain', w.id);
            e.dataTransfer.effectAllowed = 'copy';
          },
        })),
        {
          id: 'nowy-szablon',
          nazwa: t('karty.nowySzablon'),
          ikona: 'M12 5v14M5 12h14',
          onKlik: () => ustawOknoNowegoSzablonu(true),
        },
      ],
    },
    {
      id: 'dane',
      nazwa: t('karty.grupaDane'),
      pozycje: [
        ...(projekt.szablony.length > 0
          ? [
              {
                id: 'import-csv',
                nazwa: t('karty.importCsv'),
                ikona: 'M12 15V3m0 0l-4 4m4-4l4 4M4 19h16',
                onKlik: () => ustawOknoImportu(true),
              },
            ]
          : []),
        {
          id: 'eksport-csv',
          nazwa: t('karty.eksportCsv'),
          ikona: 'M12 3v12m0 0l-4-4m4 4l4-4M4 19h16',
          onKlik: eksportujCsv,
        },
      ],
    },
  ];

  const kolumnyPoSzablonie = useMemo(
    () => new Map(projekt.szablony.map((s) => [s.id, kolumnySzablonu(s)])),
    [projekt.szablony],
  );
  const wielowierszowePoSzablonie = useMemo(
    () =>
      new Map(
        [...kolumnyPoSzablonie].map(([id, kolumny]) => [
          id,
          new Set(kolumny.filter(wielowierszowa).map((kol) => kol.klucz)),
        ]),
      ),
    [kolumnyPoSzablonie],
  );

  // Kolumny dla widoku tabeli (ze wszystkich szablonów widocznych kart lub wybranego filtru).
  const kolumnyTabeli = useMemo(() => {
    const widziane = new Set<string>();
    const wynik: { klucz: string; nazwa: string; tekstowa: boolean }[] = [];
    const listaSz = filtrSzablonu
      ? [szablonyPoId.get(filtrSzablonu)].filter((x): x is Szablon => !!x)
      : projekt.szablony;
    for (const sz of listaSz) {
      for (const kol of kolumnyPoSzablonie.get(sz.id) ?? []) {
        if (widziane.has(kol.klucz)) continue;
        widziane.add(kol.klucz);
        wynik.push({ klucz: kol.klucz, nazwa: kol.nazwa, tekstowa: kolumnaTekstowa(kol) });
      }
    }
    return wynik;
  }, [projekt.szablony, filtrSzablonu, szablonyPoId, kolumnyPoSzablonie]);

  const kolumnyAktywnej = kolumnyPoSzablonie.get(aktywnyWpis?.karta.szablonId ?? '') ?? [];
  // Ostrzeżenia o niskiej rozdzielczości obrazów aktywnej karty (próg jak w trybie drukarni).
  const ostrzezeniaDpi =
    aktywnyWpis && kolumnyAktywnej.some((k) => k.typPola === 'obraz')
      ? ostrzezeniaDpiZPamieci(
          aktywnyWpis,
          kolumnyAktywnej.filter((k) => k.typPola === 'obraz').map((k) => k.klucz),
          ctxRenderu,
        )
      : [];

  const rewersyProjektu = projekt.rewersy ?? [];
  const wartoscSelectTylu = (k: Karta) =>
    k.rewersId === undefined ? '__domyslny__' : k.rewersId === null ? '__brak__' : k.rewersId;

  const opcjeTyluZ = (etykietaDomyslnego: string | null) => (
    <>
      {etykietaDomyslnego !== null && <option value="__domyslny__">{etykietaDomyslnego}</option>}
      <option value="__brak__">{t('karty.tylBrak')}</option>
      {rewersyProjektu.length > 0 && (
        <optgroup label={t('karty.grupaWProjekcie')}>
          {rewersyProjektu.map((r) => (
            <option key={r.id} value={r.id}>
              {r.nazwa}
            </option>
          ))}
        </optgroup>
      )}
      {rewersyZBiblioteki.length > 0 && (
        <optgroup label={t('karty.grupaZMoichSzablonow')}>
          {rewersyZBiblioteki.map((r) => (
            <option key={r.id} value={`bib:${r.id}`}>
              {r.nazwa}
            </option>
          ))}
        </optgroup>
      )}
    </>
  );
  const opcjeTylu = opcjeTyluZ(t('karty.tylDomyslny'));
  const wartoscTyluPoziomu = (x: { rewersId?: PrzypisanieRewersu }, pusty: string) =>
    x.rewersId === undefined ? pusty : x.rewersId === null ? '__brak__' : x.rewersId;

  return (
    <div className="karty-ui2-ekran">
      <NaglowekProjektu
        nazwaProjektu={projekt.nazwa}
        edycjaNazwy={{
          wartosc: projekt.nazwa,
          etykieta: t('kartka.nazwaProjektu'),
          onChange: (wartosc) =>
            zmien((p) => ({ ...p, nazwa: wartosc, zmieniono: new Date().toISOString() }), {
              klucz: 'nazwa',
            }),
        }}
        aktywnyKrok="karty"
        kroki={kroki}
        onNawiguj={sprawdzWyjscie}
        mozeCofnac={edycja.mozeCofnac}
        mozePonowic={edycja.mozePonowic}
        onCofnij={edycja.cofnij}
        onPonow={edycja.ponow}
        stanZapisu={stanZapisu}
        onZapisz={edycja.zapiszTeraz}
        akcjaGlowna={{
          etykieta: t('karty.doDruku'),
          href: `#/projekt/${idProjektu}/drukuj`,
        }}
      />
      {oknoWyjscia}
      {oknoZgodnosci}
      <h1 className="tylko-czytnik">{t('karty.tytul')}</h1>

      <div className="karty-ui2-uklad">
        <PasekBoczny
          ekranId="karty"
          tytul={t('karty.dodajKarty')}
          grupy={grupyPaska}
          wskazowka={t('karty.wskazowkaDodaj')}
          domyslnieRozwiniety={true}
        />

        <div className="karty-ui2-srodek">
          <PasekFiltrow
            widok={widok}
            ustawWidok={ustawWidok}
            strona={strona}
            ustawStrona={ustawStrona}
            wielkoscKafelkow={wielkoscKafelkow}
            ustawWielkoscKafelkow={ustawWielkoscKafelkow}
            szukaj={szukaj}
            ustawSzukaj={ustawSzukaj}
            liczbaProblemow={liczbaProblemow}
            tylkoProblemy={tylkoProblemy}
            ustawTylkoProblemy={ustawTylkoProblemy}
            polaSortowania={polaSortowania}
            poleSortowania={aktywnePoleSortowania}
            ustawPoleSortowania={ustawPoleSortowania}
            kierunekSortowania={ustawieniaWidoku.kierunek}
            ustawKierunekSortowania={ustawKierunekSortowania}
            poleGrupowania={aktywnePoleGrupowania}
            ustawPoleGrupowania={ustawPoleGrupowania}
            odswiezKolejnosc={odswiezKolejnosc}
            widoczneWpisy={widoczneWpisy}
            zaznaczWszystkie={zaznaczWszystkie}
            projekt={projekt}
            filtrSzablonu={filtrSzablonu}
            ustawFiltrSzablonu={ustawFiltrSzablonu}
          />

          {nowszeWersje.length > 0 && (
            <div className="karty-ui2-aktualizacje" data-testid="pasek-nowszych-szablonow">
              {nowszeWersje.map((zm) => (
                <div
                  key={`${zm.rodzaj}:${zm.idWProjekcie}`}
                  className="karty-ui2-aktualizacja-wiersz"
                >
                  <span className="karty-ui2-aktualizacja-odznaka">{t('karty.nowszaWersja')}</span>
                  <span className="karty-ui2-aktualizacja-nazwa">{zm.nazwaWProjekcie}</span>
                  <button
                    type="button"
                    className="karty-ui2-aktualizacja-przycisk"
                    onClick={() =>
                      ustawAktualizowanyCel({ rodzaj: zm.rodzaj, idWProjekcie: zm.idWProjekcie })
                    }
                  >
                    {zm.liczbaKart > 0
                      ? t('karty.aktualizujKarty', { n: zm.liczbaKart })
                      : t('karty.aktualizujSzablon')}
                  </button>
                </div>
              ))}
            </div>
          )}

          <section
            className="karty-ui2-obszar"
            aria-label={t('karty.tytul')}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'copy';
              if (!nadUpuszczaniem) ustawNadUpuszczaniem(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) ustawNadUpuszczaniem(false);
            }}
            onDrop={onUpuscSzablon}
          >
            <ListaKart
              widok={widok}
              strona={strona}
              wielkoscKafelkow={wielkoscKafelkow}
              poleGrupowania={aktywnePoleGrupowania}
              widoczneWpisy={widoczneWpisy}
              wszystkieWpisy={wszystkieWpisy}
              aktywneIds={aktywneIds}
              wybierzKarte={wybierzKarte}
              otworzPodglad={ustawPodgladKartyId}
              svgPrzodu={svgPrzodu}
              svgTylu={svgTylu}
              renderPrzodu={renderPrzodu}
              nadUpuszczaniem={nadUpuszczaniem}
              tylSamodzielny={tylSamodzielny}
              otworzTylWMoichSzablonach={otworzTylWMoichSzablonach}
              kolumnyTabeli={kolumnyTabeli}
              wielowierszowePoSzablonie={wielowierszowePoSzablonie}
              zmienPoleKarty={zmienPoleKarty}
              zmienKopie={zmienKopie}
              wartoscSelectTylu={wartoscSelectTylu}
              zmienTylKarty={zmienTylKarty}
              opcjeTylu={opcjeTylu}
              tylkoProblemy={tylkoProblemy}
              wylaczTylkoProblemy={() => ustawTylkoProblemy(false)}
              kolejnoscNieaktualna={kolejnoscNieaktualna}
              odswiezKolejnosc={odswiezKolejnosc}
            />
          </section>

          <div className="ui2-pasek-stanu" data-testid="pasek-stanu-kart">
            <span>
              {t('karty.stanPodsumowanie', {
                karty: wszystkieWpisy.length,
                kopie: sumaKopii,
                arkusze: przyblizoneArkusze,
              })}
            </span>
          </div>
        </div>

        <PanelWybranych
          wybraneWpisy={wybraneWpisy}
          wszystkieWpisy={wszystkieWpisy}
          duplikujWybrane={duplikujWybrane}
          usunWybrane={usunWybrane}
          zmienTyl={zmienTyl}
          opcjeTylu={opcjeTylu}
          zaznaczone={zaznaczone}
          szukaj={szukaj}
          filtrSzablonu={filtrSzablonu}
          tylkoProblemy={tylkoProblemy}
          poleSortowania={aktywnePoleSortowania}
          poleGrupowania={aktywnePoleGrupowania}
          przesunWybrane={przesunWybrane}
          projekt={projekt}
          ustawOknoPrzeniesienia={ustawOknoPrzeniesienia}
          pola={{
            aktywnyWpis,
            wybraneWpisy,
            edycja,
            projekt,
            zmien,
            kolumnyAktywnej,
            opcjeTylu,
            opcjeTyluZ,
            ostrzezeniaDpi,
            otworzWMoichSzablonach,
            powrotKarty,
            renderPrzodu,
            rozmiary,
            sprawdzWyjscie,
            svgPrzodu,
            svgTylu,
            utworzCiagDalszy,
            wartoscSelectTylu,
            wartoscTyluPoziomu,
            wpisyPoId,
            zmienKopie,
            zmienPoleKarty,
            zmienTyl,
            zmienTylKarty,
          }}
        />
      </div>
      {aktualizowanaWersja && (
        <OknoAktualizacjiSzablonu
          projekt={projekt}
          zmiana={aktualizowanaWersja}
          zasoby={zasoby}
          ctxRenderu={ctxRenderu}
          onZatwierdz={() => zatwierdzAktualizacje(aktualizowanaWersja)}
          onAnuluj={() => ustawAktualizowanyCel(undefined)}
        />
      )}
      {oknoPrzeniesienia &&
        wybraneWpisy.length > 0 &&
        (() => {
          const zrodlowe: Szablon[] = [];
          const widziane = new Set<string>();
          for (const w of wybraneWpisy) {
            if (w.szablon && !widziane.has(w.szablon.id)) {
              widziane.add(w.szablon.id);
              zrodlowe.push(w.szablon);
            }
          }
          const dostepne =
            zrodlowe.length === 1
              ? projekt.szablony.filter((s) => s.id !== zrodlowe[0]!.id)
              : projekt.szablony;
          return (
            <OknoPrzeniesieniaKart
              liczbaKart={wybraneWpisy.length}
              szablonyZrodlowe={zrodlowe}
              dostepneSzablony={dostepne}
              onZatwierdz={przeniesWybraneNaSzablon}
              onAnuluj={() => ustawOknoPrzeniesienia(false)}
            />
          );
        })()}
      {oknoNowegoSzablonu && (
        <OknoNowySzablon
          zamknij={() => ustawOknoNowegoSzablonu(false)}
          onUtworzono={(wynik) => {
            odswiezSzablonyBiblioteki();
            if (!edycja.niezapisane) {
              window.location.hash = `#/szablon/${encodeURIComponent(wynik.id)}?powrot=${powrotKarty}`;
            }
          }}
        />
      )}
      {oknoImportu && projekt.szablony.length > 0 && (
        <ImportDanych
          nazwaKartki={projekt.nazwa}
          szablony={projekt.szablony}
          rewersDlaSzablonu={(s) => {
            const rewersyMapa = new Map((projekt.rewersy ?? []).map((r) => [r.id, r]));
            const talia = projekt.talie[0];
            return rewersKarty(rewersyMapa, {}, s, talia ?? {});
          }}
          zasoby={projekt.zasoby}
          zamknij={() => ustawOknoImportu(false)}
          zapisz={importujKarty}
        />
      )}
      {podgladWidoczny && podgladKartyId && (
        <OknoPodgladuKarty
          wpisy={widoczneWpisy}
          poczatkoweId={podgladKartyId}
          onZmienId={ustawPodgladKartyId}
          stronaPoczatkowa={strona}
          svgPrzodu={svgPrzodu}
          svgTylu={svgTylu}
          renderPrzodu={renderPrzodu}
          zamknij={() => ustawPodgladKartyId(null)}
        />
      )}
      {wersjaKomunikatu === edycja.wersja && pasekKomunikatu}
    </div>
  );
}
