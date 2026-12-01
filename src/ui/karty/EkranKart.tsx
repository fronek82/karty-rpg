import { useEffect, useMemo, useState, type DragEvent } from 'react';
import {
  aktualizujRewersWProjekcie,
  aktualizujSzablonWProjekcie,
  dodajKopieRewersuDoProjektu,
  dodajKopieSzablonuDoProjektu,
  przeniesKartyNaSzablon,
  wykryjNowszeWersje,
  type NowaWersjaSzablonu,
} from '../../dane/aktualizacjaSzablonu';
import { czyProjektRewersowy } from '../../dane/baza';
import { przesunWKolejnosci } from '../../dane/kartka';
import { podzielNaCiagDalszy } from '../../dane/ciagDalszy';
import { roleSzablonu, type WpisSzablonu } from '../../dane/bibliotekaSzablonow';
import { kolumnySzablonu, ustawDane, type KolumnaDanych } from '../../dane/edycja';
import { szablonCsv, type WartosciImportu } from '../../dane/importTabeli';
import { przypiszRewers, rewersKarty, type CelRewersu } from '../../dane/rewers';
import { nazwaKarty } from '../../dane/szablon';
import { poleKontynuacji } from '../../silnik/kontynuacja';
import { t } from '../../i18n';
import {
  korzenieSzablonu,
  normalizujOdmiane,
  polaDrzewa,
  type Karta,
  type PoleObraz,
  type PrzypisanieRewersu,
  type Rewers,
  type Szablon,
  type Talia,
} from '../../model/szablon';
import {
  MIN_DPI_DRUKARNI,
  renderujKarte,
  renderujRewers,
  type KontekstRenderowania,
  type Ostrzezenie,
  type WyrenderowanaKarta,
} from '../../silnik/karta';
import { scenaDoSvg } from '../../silnik/svg';
import { baza } from '../bazaUI';
import { ImportDanych } from '../kartka/ImportDanych';
import { SekcjaObrazu } from '../kartka/SekcjaObrazu';
import { zapiszMiniatureWpisuSzablonu } from '../miniaturaRewersu';
import { usePasekKomunikatu } from '../PasekKomunikatu';
import { nazwaPliku, zapiszPlik } from '../pliki';
import { PoleWielowierszowe } from '../PoleWielowierszowe';
import { tekstOstrzezenia } from '../ostrzezenia';
import { OknoNowySzablon } from '../start/OknoNowySzablon';
import { NaglowekProjektu, type DefinicjaKroku, type StanZapisuUi2 } from '../ui2/NaglowekProjektu';
import { PasekBoczny, type GrupaPaskaBocznego } from '../ui2/PasekBoczny';
import type { ProjektWEdycji } from '../useProjekt';
import { useSkrotZapisu, useStrazWyjscia } from '../zapisReczny';
import { czyWklejanieWToku, obsluzWklejenieZPdf } from '../wklejaniePdfUI';
import { useZgodnoscTylu } from '../zgodnoscTylu';
import { OknoAktualizacjiSzablonu } from './OknoAktualizacjiSzablonu';
import { OknoPrzeniesieniaKart } from './OknoPrzeniesieniaKart';
import { przepelnionePoZmianie, useRozmiaryTekstu } from './RozmiaryTekstu';
import './kartyUi2.css';

interface WpisKarty {
  talia: Talia;
  karta: Karta;
  szablon: Szablon | undefined;
  rewers: Rewers | undefined;
  etykieta: string;
}

/**
 * Render przodu raz na kartę, szablon i kontekst (kafelek, podgląd w panelu, stan pól tekstu).
 * Klucz – obiekt karty (niezmienny); zmiana karty, szablonu albo zasobów rysuje kartę od nowa.
 */
const pamiecRenderu = new WeakMap<
  Karta,
  { szablon: Szablon; ctx: KontekstRenderowania; wynik: WyrenderowanaKarta | undefined }
>();

function renderPrzoduZPamieci(
  w: Pick<WpisKarty, 'karta' | 'szablon'>,
  ctx: KontekstRenderowania,
): WyrenderowanaKarta | undefined {
  if (!w.szablon) return undefined;
  const zapis = pamiecRenderu.get(w.karta);
  if (zapis && zapis.szablon === w.szablon && zapis.ctx === ctx) return zapis.wynik;
  let wynik: WyrenderowanaKarta | undefined;
  try {
    wynik = renderujKarte(w.szablon, w.karta, ctx);
  } catch {
    wynik = undefined;
  }
  pamiecRenderu.set(w.karta, { szablon: w.szablon, ctx, wynik });
  return wynik;
}

let pamiecDpi:
  { szablon: Szablon; ctx: KontekstRenderowania; klucz: string; wynik: Ostrzezenie[] } | undefined;

/**
 * Ostrzeżenia o obrazach poniżej 300 dpi aktywnej karty. Pamięć zależy tylko od obrazów, kadrów
 * i rozmiaru karty – pisanie w polach tekstowych nie rysuje karty drugi raz.
 */
function ostrzezeniaDpiZPamieci(
  w: Pick<WpisKarty, 'karta' | 'szablon'>,
  kluczeObrazow: readonly string[],
  ctx: KontekstRenderowania,
): Ostrzezenie[] {
  if (!w.szablon) return [];
  const klucz = JSON.stringify([
    w.karta.id,
    kluczeObrazow.map((k) => w.karta.dane[k] ?? ''),
    w.karta.obrazy ?? null,
    w.karta.rozmiar ?? null,
  ]);
  const zapis = pamiecDpi;
  if (zapis && zapis.szablon === w.szablon && zapis.ctx === ctx && zapis.klucz === klucz)
    return zapis.wynik;
  let wynik: Ostrzezenie[];
  try {
    wynik = renderujKarte(w.szablon, w.karta, ctx, { minDpi: MIN_DPI_DRUKARNI }).ostrzezenia.filter(
      (o) => o.komunikat === 'niska-rozdzielczosc-obrazu',
    );
  } catch {
    wynik = [];
  }
  pamiecDpi = { szablon: w.szablon, ctx, klucz, wynik };
  return wynik;
}

/**
 * Pole obrazu szablonu o danym kluczu – pierwsze w dowolnym wariancie układu. Kadr (`Karta.obrazy`)
 * jest według id pola, więc przy kilku polach z jednym kluczem panel edytuje pierwsze (jak dawny
 * Edytor kart).
 */
function poleObrazu(s: Szablon | undefined, klucz: string): PoleObraz | undefined {
  if (!s) return undefined;
  for (const k of korzenieSzablonu(s))
    for (const p of polaDrzewa(k)) if (p.typ === 'obraz' && p.klucz === klucz) return p;
  return undefined;
}

const wielowierszowa = (kol: KolumnaDanych): boolean =>
  kol.typPola === 'tekst' && kol.wieleWierszy !== false && kol.klucz !== 'nazwa';

function unikalneIdKarty(talie: readonly Talia[]): string {
  const uzyte = new Set(talie.flatMap((tl) => tl.karty.map((k) => k.id)));
  let n = uzyte.size + 1;
  while (uzyte.has(`k-${n}`)) n++;
  return `k-${n}`;
}

/**
 * Ekran „Krok 2: Karty” (UI2 R6, wzór: docs/makiety-ui2/Karty.dc.html).
 * Służy wyłącznie do wypełniania danych kart, liczby kopii i wyboru tyłu (decyzja D9).
 * Działa bezpośrednio na `projekt.talie` bez zmian w modelu ani silniku.
 */
export function EkranKart({ edycja }: { edycja: ProjektWEdycji }) {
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
  const [szukaj, ustawSzukaj] = useState('');
  const [filtrSzablonu, ustawFiltrSzablonu] = useState('');
  const [zaznaczone, ustawZaznaczone] = useState<string[]>([]);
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

  const widoczneWpisy = useMemo(() => {
    const fraza = szukaj.trim().toLowerCase();
    return wszystkieWpisy.filter((w) => {
      if (filtrSzablonu && w.karta.szablonId !== filtrSzablonu) return false;
      if (!fraza) return true;
      if (w.etykieta.toLowerCase().includes(fraza)) return true;
      if (w.szablon?.nazwa.toLowerCase().includes(fraza)) return true;
      return Object.values(w.karta.dane).some((v) => v.toLowerCase().includes(fraza));
    });
  }, [wszystkieWpisy, filtrSzablonu, szukaj]);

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

  const ctxRenderu = useMemo<KontekstRenderowania>(
    () => ({
      czcionki: zasoby.czcionki,
      obraz: (id) => zasoby.obrazy.get(id)?.info,
      ...(zasoby.elementy ? { elementy: zasoby.elementy } : {}),
    }),
    [zasoby.czcionki, zasoby.obrazy, zasoby.elementy],
  );

  const renderPrzodu = (w: WpisKarty) => renderPrzoduZPamieci(w, ctxRenderu);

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
      const r = renderujRewers(
        w.rewers,
        ctxRenderu,
        w.szablon ? { awers: { szablon: w.szablon, dane: w.karta.dane } } : undefined,
      );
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

  const dodajKarteSzablonu = (szablonId: string) => {
    const sz = szablonyPoId.get(szablonId);
    if (!sz) return;
    let noweId = '';
    zmien((p) => {
      noweId = unikalneIdKarty(p.talie);
      const nowaKarta: Karta = {
        id: noweId,
        szablonId: sz.id,
        dane: {},
        ilosc: 1,
      };
      if (p.talie.length === 0) {
        return {
          ...p,
          talie: [{ id: 't-1', nazwa: p.nazwa, karty: [nowaKarta] }],
        };
      }
      const celTalia =
        p.talie.find((tl) => tl.karty.some((k) => k.szablonId === sz.id)) ?? p.talie[0]!;
      return {
        ...p,
        talie: p.talie.map((tl) =>
          tl.id === celTalia.id ? { ...tl, karty: [...tl.karty, nowaKarta] } : tl,
        ),
      };
    });
    if (noweId) ustawZaznaczone([noweId]);
  };

  const duplikujWybrane = () => {
    if (wybraneWpisy.length === 0) return;
    const noweIds: string[] = [];
    zmien((p) => {
      let aktualneTalie = p.talie;
      for (const wpis of wybraneWpisy) {
        const noweId = unikalneIdKarty(aktualneTalie);
        noweIds.push(noweId);
        const kopia: Karta = {
          ...structuredClone(wpis.karta),
          id: noweId,
        };
        aktualneTalie = aktualneTalie.map((tl) =>
          tl.id === wpis.talia.id ? { ...tl, karty: [...tl.karty, kopia] } : tl,
        );
      }
      return { ...p, talie: aktualneTalie };
    });
    if (noweIds.length > 0) ustawZaznaczone(noweIds);
  };

  /** „Ciąg dalszy”: reszta tekstu przepełnionego pola trafia na nowe karty tuż za kartą. */
  const utworzCiagDalszy = (wpis: WpisKarty, klucz: string) => {
    if (!wpis.szablon) return;
    const podzial = podzielNaCiagDalszy(wpis.szablon, wpis.karta, klucz, ctxRenderu);
    if (!podzial) {
      pokazKomunikat({ tekst: t('karty.ciagDalszyNiemozliwy') });
      return;
    }
    const { czesci } = podzial;
    const noweIds: string[] = [];
    zmien((p) => {
      noweIds.length = 0;
      let talie = p.talie;
      const kopie: Karta[] = czesci.slice(1).map((tekst) => {
        const id = unikalneIdKarty(talie);
        noweIds.push(id);
        const kopia: Karta = {
          ...structuredClone(wpis.karta),
          id,
          dane: { ...wpis.karta.dane, [klucz]: tekst },
        };
        // Kolejne id muszą być unikalne także względem dodanych już kopii.
        talie = talie.map((tl) =>
          tl.id === wpis.talia.id ? { ...tl, karty: [...tl.karty, kopia] } : tl,
        );
        return kopia;
      });
      return {
        ...p,
        talie: p.talie.map((tl) => {
          if (tl.id !== wpis.talia.id) return tl;
          const karty = tl.karty.flatMap((k) =>
            k.id === wpis.karta.id
              ? [{ ...k, dane: { ...k.dane, [klucz]: czesci[0]! } }, ...kopie]
              : [k],
          );
          return { ...tl, karty };
        }),
      };
    });
    if (noweIds.length > 0) ustawZaznaczone([noweIds[0]!]);
    pokazKomunikat({
      tekst:
        t('karty.ciagDalszyUtworzono', { n: noweIds.length }) +
        (podzial.resztaNieMiesci ? ` ${t('karty.ciagDalszyResztaNieMiesci')}` : ''),
      akcja: { etykieta: t('pasek.cofnij'), wykonaj: edycja.cofnij },
    });
  };

  /**
   * Zaznaczone karty o jedno miejsce wcześniej lub później w swojej talii – ta kolejność trafia
   * do druku (Druk rozwija karty talii po kolei).
   */
  const przesunWybrane = (kierunek: -1 | 1) => {
    if (aktywneIds.length === 0) return;
    zmien((p) => ({
      ...p,
      talie: p.talie.map((tl) => {
        const ids = tl.karty.map((k) => k.id);
        const nowe = przesunWKolejnosci(ids, aktywneIds, kierunek);
        if (nowe === ids) return tl;
        const poId = new Map(tl.karty.map((k) => [k.id, k] as const));
        return { ...tl, karty: nowe.map((id) => poId.get(id)!) };
      }),
    }));
  };

  const usunWybrane = () => {
    if (aktywneIds.length === 0) return;
    const doUsuniecia = new Set(aktywneIds);
    zmien((p) => ({
      ...p,
      talie: p.talie.map((tl) => ({
        ...tl,
        karty: tl.karty.filter((k) => !doUsuniecia.has(k.id)),
      })),
    }));
    ustawZaznaczone([]);
  };

  const zmienPoleKarty = (wpis: WpisKarty, klucz: string, wartosc: string) => {
    // Wklejenie tekstu z PDF to osobny krok historii (bez łączenia z pisaniem).
    zmien(
      (p) => ustawDane(p, wpis.talia.id, wpis.karta.id, klucz, wartosc),
      czyWklejanieWToku() ? undefined : { klucz: `karty:${wpis.karta.id}:${klucz}` },
    );
  };

  const zmienKopie = (wpis: WpisKarty, nowaIlosc: number) => {
    const ilosc = Math.max(0, Math.min(99, Math.round(nowaIlosc)));
    zmien((p) => ({
      ...p,
      talie: p.talie.map((tl) =>
        tl.id === wpis.talia.id
          ? {
              ...tl,
              karty: tl.karty.map((k) => (k.id === wpis.karta.id ? { ...k, ilosc } : k)),
            }
          : tl,
      ),
    }));
  };

  const wpisyPoId = useMemo(
    () => new Map(wpisySzablonow.map((w) => [w.id, w] as const)),
    [wpisySzablonow],
  );

  const dodajKarteZMoichSzablonow = (wpis: WpisSzablonu) => {
    if (wpis.rodzaj !== 'awers' || !wpis.szablon) return;
    let noweId = '';
    zmien((p) => {
      const dodany = dodajKopieSzablonuDoProjektu(p, wpis);
      const sz = dodany.projekt.szablony.find((s) => s.id === dodany.szablonId);
      if (!sz) return dodany.projekt;
      noweId = unikalneIdKarty(dodany.projekt.talie);
      const nowaKarta: Karta = {
        id: noweId,
        szablonId: sz.id,
        dane: {},
        ilosc: 1,
      };
      if (dodany.projekt.talie.length === 0) {
        return {
          ...dodany.projekt,
          talie: [{ id: 't-1', nazwa: dodany.projekt.nazwa, karty: [nowaKarta] }],
        };
      }
      const celTalia = dodany.projekt.talie[0]!;
      return {
        ...dodany.projekt,
        talie: dodany.projekt.talie.map((tl) =>
          tl.id === celTalia.id ? { ...tl, karty: [...tl.karty, nowaKarta] } : tl,
        ),
      };
    });
    if (noweId) ustawZaznaczone([noweId]);
  };

  const zmienTyl = (cel: CelRewersu, wartosc: string) => {
    const wpisBiblioteki = wartosc.startsWith('bib:') ? wpisyPoId.get(wartosc.slice(4)) : undefined;
    let id: PrzypisanieRewersu | undefined =
      wartosc === '__domyslny__' ? undefined : wartosc === '__brak__' ? null : wartosc;
    // Talia jest ostatnim poziomem: „brak tyłu” to po prostu brak przypisania.
    if (cel.rodzaj === 'talia' && id === null) id = undefined;
    const rewers = wpisBiblioteki?.rewers ?? projekt.rewersy?.find((r) => r.id === id);
    if (typeof id === 'string' && !rewers) return;

    const przypisz = () =>
      zmien((p) => {
        if (!wpisBiblioteki) return przypiszRewers(p, cel, id);
        const dodany = dodajKopieRewersuDoProjektu(p, wpisBiblioteki);
        return przypiszRewers(dodany.projekt, cel, dodany.rewersId);
      });
    if (cel.rodzaj !== 'karta' && rewers) {
      // Kontrola zgodności rozmiarów dla przodów, których dotyczy przypisanie. Tył talii
      // dotyczy tylko kart bez własnego tyłu i szablonów bez własnego tyłu.
      const dotyczy = (w: WpisKarty) =>
        cel.rodzaj === 'szablon'
          ? w.szablon?.id === cel.id
          : cel.rodzaj === 'talia'
            ? w.talia.id === cel.id &&
              w.karta.rewersId === undefined &&
              w.szablon?.rewersId === undefined
            : true;
      const przody = projekt.szablony.filter((s) =>
        cel.rodzaj === 'szablon'
          ? s.id === cel.id
          : wszystkieWpisy.some((w) => w.szablon === s && dotyczy(w)),
      );
      void potwierdz(przody, rewers).then((tak) => {
        if (tak) przypisz();
      });
    } else {
      przypisz();
    }
  };

  const zmienTylKarty = (wpis: WpisKarty, wartosc: string) =>
    zmienTyl({ rodzaj: 'karta', taliaId: wpis.talia.id, id: wpis.karta.id }, wartosc);

  const eksportujCsv = () => {
    const sz =
      (filtrSzablonu ? szablonyPoId.get(filtrSzablonu) : aktywnyWpis?.szablon) ??
      projekt.szablony[0];
    if (!sz) return;
    const tresc = szablonCsv(sz, {
      separator: ',',
      karty: wszystkieWpisy.filter((w) => w.karta.szablonId === sz.id).map((w) => w.karta),
    });
    zapiszPlik(
      new TextEncoder().encode(tresc),
      'text/csv;charset=utf-8',
      nazwaPliku(sz.nazwa, 'csv'),
    );
  };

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

  const zatwierdzAktualizacje = (zmiana: NowaWersjaSzablonu) => {
    const docelowaWersja = edycja.wersja + 1;
    if (zmiana.rodzaj === 'awers') {
      zmien(
        (p) => aktualizujSzablonWProjekcie(p, zmiana.idWProjekcie, zmiana.wpisBiblioteki).projekt,
      );
    } else {
      zmien((p) => aktualizujRewersWProjekcie(p, zmiana.idWProjekcie, zmiana.wpisBiblioteki));
    }
    ustawAktualizowanyCel(undefined);
    ustawWersjeKomunikatu(docelowaWersja);
    pokazKomunikat({
      tekst:
        zmiana.liczbaKart > 0
          ? t('karty.aktualizacja.zaktualizowano', {
              n: zmiana.liczbaKart,
              nazwa: zmiana.wpisBiblioteki.nazwa,
            })
          : t('karty.aktualizacja.zaktualizowanoSzablon', {
              nazwa: zmiana.wpisBiblioteki.nazwa,
            }),
      akcja: {
        etykieta: t('pasek.cofnij'),
        wykonaj: () => {
          ustawWersjeKomunikatu(undefined);
          edycja.cofnij();
        },
      },
    });
  };

  const przeniesWybraneNaSzablon = (docelowySzablonId: string) => {
    const cel = szablonyPoId.get(docelowySzablonId);
    if (!cel || aktywneIds.length === 0) return;
    const zbior = new Set(aktywneIds);
    const wynik = przeniesKartyNaSzablon(projekt, zbior, docelowySzablonId);
    if (wynik.przeniesioneKarty === 0) {
      ustawOknoPrzeniesienia(false);
      return;
    }
    const docelowaWersja = edycja.wersja + 1;
    zmien((p) => przeniesKartyNaSzablon(p, zbior, docelowySzablonId).projekt);
    ustawOknoPrzeniesienia(false);
    ustawWersjeKomunikatu(docelowaWersja);
    pokazKomunikat({
      tekst: t('karty.przenies.przeniesiono', { n: wynik.przeniesioneKarty, nazwa: cel.nazwa }),
      akcja: {
        etykieta: t('pasek.cofnij'),
        wykonaj: () => {
          ustawWersjeKomunikatu(undefined);
          edycja.cofnij();
        },
      },
    });
  };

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

  const powrotKarty = encodeURIComponent(`/projekt/${idProjektu}/karty`);

  const otworzWMoichSzablonach = async (sz: Szablon) => {
    if (sz.zrodlo?.id && wpisyPoId.has(sz.zrodlo.id)) {
      window.location.hash = `#/szablon/${encodeURIComponent(sz.zrodlo.id)}?powrot=${powrotKarty}`;
      return;
    }
    const byloNiezapisane = edycja.niezapisane;
    const dodany = await baza().dodajSzablonDoBiblioteki(sz, roleSzablonu(sz, projekt.role));
    const wpis = await baza().szablonBiblioteki(dodany.id);
    if (wpis) await zapiszMiniatureWpisuSzablonu(wpis).catch(() => undefined);
    zmien((p) => ({
      ...p,
      szablony: p.szablony.map((x) =>
        x.id === sz.id ? { ...x, zrodlo: { id: dodany.id, hash: dodany.hash } } : x,
      ),
    }));
    if (!byloNiezapisane) {
      await edycja.zapiszTeraz().catch(() => undefined);
    }
    window.location.hash = `#/szablon/${encodeURIComponent(dodany.id)}?powrot=${powrotKarty}`;
  };

  /**
   * „Edytuj tył” w dawnym projekcie samego tyłu (A3): otwiera oryginał w „Moich szablonach”
   * (po źródle kopii), a gdy go nie ma – najpierw zapisuje tam kopię tyłu. Zmiany wracają
   * do projektu przez „Aktualizuj karty”.
   */
  const otworzTylWMoichSzablonach = async (r: Rewers) => {
    // Odczyt z bazy, nie z listy `wpisyPoId` – ta mogła się jeszcze nie wczytać (duplikat tyłu).
    const oryginal = r.zrodlo?.id ? await baza().szablonBiblioteki(r.zrodlo.id) : undefined;
    if (oryginal?.rodzaj === 'rewers') {
      window.location.hash = `#/szablon/${encodeURIComponent(oryginal.id)}?powrot=${powrotKarty}`;
      return;
    }
    const byloNiezapisane = edycja.niezapisane;
    const dodany = await baza().dodajRewersDoBiblioteki(r, projekt.role);
    const wpis = await baza().szablonBiblioteki(dodany.id);
    if (wpis) await zapiszMiniatureWpisuSzablonu(wpis).catch(() => undefined);
    zmien((p) => ({
      ...p,
      rewersy: (p.rewersy ?? []).map((x) =>
        x.id === r.id ? { ...x, zrodlo: { id: dodany.id, hash: dodany.hash } } : x,
      ),
    }));
    if (!byloNiezapisane) {
      await edycja.zapiszTeraz().catch(() => undefined);
    }
    window.location.hash = `#/szablon/${encodeURIComponent(dodany.id)}?powrot=${powrotKarty}`;
  };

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

  const importujKarty = (szablonId: string, wiersze: WartosciImportu[]): boolean => {
    const sz = szablonyPoId.get(szablonId);
    if (!sz || wiersze.length === 0) return false;
    const noweIds: string[] = [];
    const docelowaWersja = edycja.wersja + 1;
    zmien((p) => {
      noweIds.length = 0;
      let aktualneTalie = p.talie;
      const noweKarty: Karta[] = [];
      for (const w of wiersze) {
        const noweId = unikalneIdKarty(
          aktualneTalie.length > 0
            ? aktualneTalie.map((tl, idx) =>
                idx === 0 ? { ...tl, karty: [...tl.karty, ...noweKarty] } : tl,
              )
            : [{ id: 't-1', nazwa: p.nazwa, karty: noweKarty }],
        );
        noweIds.push(noweId);
        noweKarty.push({
          id: noweId,
          szablonId: sz.id,
          dane: { ...w.dane },
          ilosc: w.ilosc,
        });
      }
      if (aktualneTalie.length === 0) {
        aktualneTalie = [{ id: 't-1', nazwa: p.nazwa, karty: noweKarty }];
      } else {
        const celTalia =
          aktualneTalie.find((tl) => tl.karty.some((k) => k.szablonId === sz.id)) ??
          aktualneTalie[0]!;
        aktualneTalie = aktualneTalie.map((tl) =>
          tl.id === celTalia.id ? { ...tl, karty: [...tl.karty, ...noweKarty] } : tl,
        );
      }
      return { ...p, talie: aktualneTalie };
    });
    if (noweIds.length > 0) ustawZaznaczone([noweIds[0]!]);
    ustawWersjeKomunikatu(docelowaWersja);
    pokazKomunikat({
      tekst: t('tabelaImport.zaimportowano', { liczba: wiersze.length }),
      akcja: {
        etykieta: t('pasek.cofnij'),
        wykonaj: () => {
          ustawWersjeKomunikatu(undefined);
          edycja.cofnij();
        },
      },
    });
    return true;
  };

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
    const wynik: { klucz: string; nazwa: string }[] = [];
    const listaSz = filtrSzablonu
      ? [szablonyPoId.get(filtrSzablonu)].filter((x): x is Szablon => !!x)
      : projekt.szablony;
    for (const sz of listaSz) {
      for (const kol of kolumnyPoSzablonie.get(sz.id) ?? []) {
        if (widziane.has(kol.klucz)) continue;
        widziane.add(kol.klucz);
        wynik.push({ klucz: kol.klucz, nazwa: kol.nazwa });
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
          <div className="karty-ui2-pasek">
            <div className="karty-ui2-segmenty" role="tablist" aria-label={t('karty.widok')}>
              <button
                type="button"
                role="tab"
                className="karty-ui2-seg"
                aria-selected={widok === 'podglad'}
                onClick={() => ustawWidok('podglad')}
              >
                {t('karty.widokPodglad')}
              </button>
              <button
                type="button"
                role="tab"
                className="karty-ui2-seg"
                aria-selected={widok === 'tabela'}
                onClick={() => ustawWidok('tabela')}
              >
                {t('karty.widokTabela')}
              </button>
            </div>

            <div className="karty-ui2-segmenty" role="tablist" aria-label={t('karty.strona')}>
              <button
                type="button"
                role="tab"
                className="karty-ui2-seg"
                aria-selected={strona === 'przod'}
                onClick={() => ustawStrona('przod')}
              >
                {t('karty.stronaPrzod')}
              </button>
              <button
                type="button"
                role="tab"
                className="karty-ui2-seg"
                aria-selected={strona === 'tyl'}
                onClick={() => ustawStrona('tyl')}
              >
                {t('karty.stronaTyl')}
              </button>
              <button
                type="button"
                role="tab"
                className="karty-ui2-seg"
                aria-selected={strona === 'obie'}
                onClick={() => ustawStrona('obie')}
              >
                {t('karty.stronaObie')}
              </button>
            </div>

            <input
              type="search"
              className="karty-ui2-szukaj"
              aria-label={t('karty.szukaj')}
              placeholder={t('karty.szukaj')}
              value={szukaj}
              onChange={(e) => ustawSzukaj(e.target.value)}
            />

            <button
              type="button"
              className="karty-ui2-zaznacz-wszystkie"
              disabled={widoczneWpisy.length === 0}
              onClick={zaznaczWszystkie}
              title={t('karty.zaznaczWszystkieSkrot')}
            >
              {t('lista.zaznaczWszystkie')}
            </button>

            {projekt.szablony.length > 1 && (
              <select
                className="karty-ui2-filtr"
                aria-label={t('karty.wszystkieSzablony')}
                value={filtrSzablonu}
                onChange={(e) => ustawFiltrSzablonu(e.target.value)}
              >
                <option value="">{t('karty.wszystkieSzablony')}</option>
                {projekt.szablony.map((sz) => (
                  <option key={sz.id} value={sz.id}>
                    {sz.nazwa}
                  </option>
                ))}
              </select>
            )}
          </div>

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
            {widok === 'podglad' ? (
              <div className={`karty-ui2-siatka${strona === 'obie' ? ' obie' : ''}`}>
                {widoczneWpisy.map((w) => {
                  const wybrany = aktywneIds.includes(w.karta.id);
                  return (
                    <button
                      key={w.karta.id}
                      type="button"
                      className={`karty-ui2-kafelek${wybrany ? ' wybrany' : ''}`}
                      data-testid="kafelek-karty"
                      data-karta-id={w.karta.id}
                      aria-pressed={wybrany}
                      onClick={(e) => wybierzKarte(w.karta.id, e)}
                    >
                      <div className="karty-ui2-kafelek-obrazy">
                        {(strona === 'przod' || strona === 'obie') && (
                          <div
                            className="karty-ui2-svg-box"
                            data-testid="podglad-przod"
                            dangerouslySetInnerHTML={{ __html: svgPrzodu(w, 'g') }}
                          />
                        )}
                        {(strona === 'tyl' || strona === 'obie') && (
                          <div className="karty-ui2-svg-box" data-testid="podglad-tyl">
                            {w.rewers ? (
                              <div dangerouslySetInnerHTML={{ __html: svgTylu(w, 'g') }} />
                            ) : (
                              <span className="karty-ui2-brak-tylu">
                                {t('karty.brakTyluPodglad')}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="karty-ui2-kafelek-stopka">
                        <span className="karty-ui2-kafelek-nazwa">{w.etykieta}</span>
                        {przepelnionePoZmianie(w.szablon, w.karta, renderPrzodu(w)?.polaTekstu) && (
                          <span
                            className="karty-ui2-rozmiar-ostrzezenie"
                            role="img"
                            aria-label={t('karty.rozmiar.nieMiesci')}
                            title={t('karty.rozmiar.nieMiesci')}
                            data-testid="kafelek-ostrzezenie"
                          >
                            ⚠
                          </span>
                        )}
                        {w.karta.ilosc !== 1 && (
                          <span className="karty-ui2-odznaka-kopii" data-testid="odznaka-kopii">
                            ×{w.karta.ilosc}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
                <div
                  className={`karty-ui2-upusc${nadUpuszczaniem ? ' nad' : ''}`}
                  data-testid="strefa-upuszczania-szablonu"
                >
                  {wszystkieWpisy.length === 0
                    ? t('karty.brakKart')
                    : t('karty.przeciagnijSzablon')}
                  {tylSamodzielny && (
                    <p data-testid="tyl-samodzielny">
                      {t('karty.tylkoTyl', { nazwa: tylSamodzielny.nazwa })}{' '}
                      <button
                        type="button"
                        className="karty-ui2-szablon-link"
                        data-testid="edytuj-tyl-samodzielny"
                        onClick={() => void otworzTylWMoichSzablonach(tylSamodzielny)}
                      >
                        {t('karty.edytujTyl')}
                      </button>
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="karty-ui2-tabela-opak">
                <table className="karty-ui2-tabela" data-testid="tabela-kart">
                  <thead>
                    <tr>
                      <th>{t('karty.kolumnaNumer')}</th>
                      <th>{t('karty.kolumnaSzablon')}</th>
                      {kolumnyTabeli.map((kol) => (
                        <th key={kol.klucz}>{kol.nazwa}</th>
                      ))}
                      <th>{t('karty.kolumnaKopie')}</th>
                      <th>{t('karty.kolumnaTyl')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {widoczneWpisy.map((w, idx) => {
                      const wybrany = aktywneIds.includes(w.karta.id);
                      return (
                        <tr
                          key={w.karta.id}
                          className={wybrany ? 'wybrany' : undefined}
                          onClick={(e) => wybierzKarte(w.karta.id, e)}
                        >
                          <td>{idx + 1}</td>
                          <td>{w.szablon?.nazwa ?? '—'}</td>
                          {kolumnyTabeli.map((kol) => {
                            const wspolne = {
                              className: 'karty-ui2-komorka-input',
                              'aria-label': `${w.etykieta} – ${kol.nazwa}`,
                              value: w.karta.dane[kol.klucz] ?? '',
                              onChange: (
                                e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
                              ) => zmienPoleKarty(w, kol.klucz, e.target.value),
                            };
                            const dluga = wielowierszowePoSzablonie
                              .get(w.karta.szablonId)
                              ?.has(kol.klucz);
                            return (
                              <td key={kol.klucz}>
                                {dluga ? (
                                  <textarea rows={1} {...wspolne} />
                                ) : (
                                  <input type="text" {...wspolne} />
                                )}
                              </td>
                            );
                          })}
                          <td>
                            <input
                              type="number"
                              min={0}
                              max={99}
                              className="karty-ui2-komorka-input"
                              aria-label={`${w.etykieta} – ${t('karty.kolumnaKopie')}`}
                              value={w.karta.ilosc}
                              onChange={(e) => zmienKopie(w, Number(e.target.value))}
                            />
                          </td>
                          <td>
                            <select
                              aria-label={`${w.etykieta} – ${t('karty.kolumnaTyl')}`}
                              value={wartoscSelectTylu(w.karta)}
                              onChange={(e) => zmienTylKarty(w, e.target.value)}
                            >
                              {opcjeTylu}
                            </select>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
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

        <aside className="karty-ui2-prawa" aria-label={t('karty.panelTytul')}>
          <div className="karty-ui2-prawa-naglowek">
            <h2 className="karty-ui2-prawa-tytul">
              {wybraneWpisy.length > 1
                ? t('karty.zaznaczonoWiele', { n: wybraneWpisy.length })
                : t('karty.panelTytul')}
            </h2>
            <div className="karty-ui2-prawa-akcje">
              <button
                type="button"
                disabled={wybraneWpisy.length === 0}
                onClick={duplikujWybrane}
                title={t('kartka.duplikuj')}
              >
                ⧉ {t('kartka.duplikuj')}
              </button>
              <button
                type="button"
                className="niebezpieczny"
                disabled={wybraneWpisy.length === 0}
                onClick={usunWybrane}
                title={t('kartka.usun')}
              >
                ✕ {t('kartka.usun')}
              </button>
            </div>
          </div>

          <div className="karty-ui2-prawa-tresc">
            {wszystkieWpisy.length > 1 && (
              <label className="karty-ui2-pole">
                <span>{t('karty.tylWszystkichKart')}</span>
                <select
                  value=""
                  onChange={(e) => zmienTyl({ rodzaj: 'wszystkieKarty' }, e.target.value)}
                >
                  <option value="" disabled>
                    {t('karty.wybierzTyl')}
                  </option>
                  {opcjeTylu}
                </select>
              </label>
            )}
            {/* Tylko przy jawnym zaznaczeniu i bez filtra – inaczej karta zamieniałaby się
                miejscami z ukrytą sąsiadką bez widocznego efektu. */}
            {zaznaczone.length > 0 &&
              wszystkieWpisy.length > 1 &&
              !szukaj.trim() &&
              !filtrSzablonu && (
                <div
                  className="karty-ui2-kolejnosc"
                  role="group"
                  aria-labelledby="karty-kolejnosc-etykieta"
                  title={t('karty.kolejnoscPodpowiedz')}
                >
                  <span id="karty-kolejnosc-etykieta">{t('karty.kolejnosc')}</span>
                  <button
                    type="button"
                    className="karty-ui2-przenies-btn"
                    onClick={() => przesunWybrane(-1)}
                    data-testid="karta-wczesniej"
                  >
                    <span aria-hidden="true">↑</span> {t('karty.wczesniej')}
                  </button>
                  <button
                    type="button"
                    className="karty-ui2-przenies-btn"
                    onClick={() => przesunWybrane(1)}
                    data-testid="karta-pozniej"
                  >
                    <span aria-hidden="true">↓</span> {t('karty.pozniej')}
                  </button>
                </div>
              )}
            {wybraneWpisy.length > 0 && projekt.szablony.length > 1 && (
              <button
                type="button"
                className="karty-ui2-przenies-btn"
                data-testid="przenies-na-szablon-btn"
                onClick={() => ustawOknoPrzeniesienia(true)}
              >
                {t('karty.przeniesNaSzablon')}
              </button>
            )}

            {aktywnyWpis ? (
              <>
                <div className="karty-ui2-podglad-pary">
                  <div
                    className="karty-ui2-svg-box karty-ui2-podglad-przod"
                    dangerouslySetInnerHTML={{ __html: svgPrzodu(aktywnyWpis, 'p') }}
                  />
                  {aktywnyWpis.rewers && (
                    <div
                      className="karty-ui2-svg-box karty-ui2-podglad-tyl"
                      dangerouslySetInnerHTML={{ __html: svgTylu(aktywnyWpis, 'p') }}
                    />
                  )}
                </div>

                {aktywnyWpis.szablon && (
                  <p className="podpis">
                    {t('karty.kolumnaSzablon')}: <strong>{aktywnyWpis.szablon.nazwa}</strong> ·{' '}
                    {aktywnyWpis.szablon.zrodlo?.id &&
                    wpisyPoId.has(aktywnyWpis.szablon.zrodlo.id) ? (
                      <a
                        href={`#/szablon/${encodeURIComponent(aktywnyWpis.szablon.zrodlo.id)}?powrot=${powrotKarty}`}
                        onClick={(e) =>
                          sprawdzWyjscie(
                            e,
                            `#/szablon/${encodeURIComponent(aktywnyWpis.szablon!.zrodlo!.id)}?powrot=${powrotKarty}`,
                          )
                        }
                      >
                        {t('karty.edytujWMoichSzablonach')}
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="karty-ui2-szablon-link"
                        onClick={() => void otworzWMoichSzablonach(aktywnyWpis.szablon!)}
                      >
                        {t('karty.edytujWMoichSzablonach')}
                      </button>
                    )}
                  </p>
                )}

                {rozmiary.naglowek}
                {kolumnyAktywnej.map((kol) => {
                  const pole =
                    kol.typPola === 'obraz'
                      ? poleObrazu(aktywnyWpis.szablon, kol.klucz)
                      : undefined;
                  if (pole) {
                    return (
                      <div key={kol.klucz}>
                        <SekcjaObrazu
                          edycja={edycja}
                          taliaId={aktywnyWpis.talia.id}
                          karty={[aktywnyWpis.karta]}
                          pole={pole}
                          etykieta={kol.nazwa}
                        />
                        {ostrzezeniaDpi
                          .filter((o) => o.pole === pole.id)
                          .map((o, i) => (
                            <p key={i} role="alert" className="uwaga">
                              {tekstOstrzezenia({ ...o, pole: kol.nazwa })}
                            </p>
                          ))}
                      </div>
                    );
                  }
                  if (kol.opcje) {
                    // Przełącznik odmian: wybór z listy jak w dawnym Edytorze kart; wartość spoza
                    // listy (np. literówka z CSV) też widać.
                    const w = aktywnyWpis.karta.dane[kol.klucz] ?? '';
                    const pasujaca = kol.opcje.find(
                      (o) => normalizujOdmiane(o.wartosc) === normalizujOdmiane(w),
                    );
                    const spoza = w && !pasujaca ? w : undefined;
                    return (
                      <label key={kol.klucz} className="karty-ui2-pole">
                        <span>{kol.nazwa}</span>
                        <select
                          data-testid={`wybor-odmiany-${kol.klucz}`}
                          aria-label={kol.nazwa}
                          value={pasujaca?.wartosc ?? w}
                          onChange={(e) => zmienPoleKarty(aktywnyWpis, kol.klucz, e.target.value)}
                        >
                          <option value="">{t('odmiany.domyslnaKarty')}</option>
                          {kol.opcje.map((o) => (
                            <option key={o.wartosc} value={o.wartosc}>
                              {o.nazwa ? `${o.wartosc} – ${o.nazwa}` : o.wartosc}
                            </option>
                          ))}
                          {spoza && <option value={spoza}>{spoza}</option>}
                        </select>
                      </label>
                    );
                  }
                  const wspolne = {
                    value: aktywnyWpis.karta.dane[kol.klucz] ?? '',
                    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                      zmienPoleKarty(aktywnyWpis, kol.klucz, e.target.value),
                  };
                  return (
                    <div key={kol.klucz} className="karty-ui2-pole-z-rozmiarem">
                      <label className="karty-ui2-pole">
                        <span>{kol.nazwa}</span>
                        {wielowierszowa(kol) ? (
                          <PoleWielowierszowe
                            kluczRozmiaru={`karty:${aktywnyWpis.karta.szablonId}:${kol.klucz}`}
                            rows={2}
                            {...wspolne}
                            onPaste={(e) =>
                              obsluzWklejenieZPdf(e, (v) =>
                                zmien((p) =>
                                  ustawDane(
                                    p,
                                    aktywnyWpis.talia.id,
                                    aktywnyWpis.karta.id,
                                    kol.klucz,
                                    v,
                                  ),
                                ),
                              )
                            }
                          />
                        ) : (
                          <input type="text" {...wspolne} />
                        )}
                      </label>
                      {rozmiary.wiersz(kol.klucz)}
                      {kol.typPola === 'tekst' &&
                        renderPrzodu(aktywnyWpis)?.polaTekstu?.[kol.klucz]?.przepelnienie &&
                        aktywnyWpis.szablon &&
                        poleKontynuacji(aktywnyWpis.szablon, aktywnyWpis.karta)?.klucz !==
                          kol.klucz && (
                          <p className="uwaga karty-ui2-ciag-dalszy" data-testid="ciag-dalszy">
                            ⚠ {t('karty.tekstNieMiesci')}{' '}
                            <button
                              type="button"
                              onClick={() => utworzCiagDalszy(aktywnyWpis, kol.klucz)}
                            >
                              {t('karty.utworzCiagDalszy')}
                            </button>
                          </p>
                        )}
                    </div>
                  );
                })}

                <div className="karty-ui2-pole">
                  <span>{t('karty.kopieDoDruku')}</span>
                  <div className="karty-ui2-kopie">
                    <button
                      type="button"
                      aria-label={t('karty.mniejKopii')}
                      data-testid="kopie-minus"
                      onClick={() => zmienKopie(aktywnyWpis, aktywnyWpis.karta.ilosc - 1)}
                    >
                      −
                    </button>
                    <span className="karty-ui2-kopie-liczba" data-testid="kopie-wartosc">
                      {aktywnyWpis.karta.ilosc}
                    </span>
                    <button
                      type="button"
                      aria-label={t('karty.wiecejKopii')}
                      data-testid="kopie-plus"
                      onClick={() => zmienKopie(aktywnyWpis, aktywnyWpis.karta.ilosc + 1)}
                    >
                      +
                    </button>
                  </div>
                </div>

                <label className="karty-ui2-pole">
                  <span>{t('karty.tylKarty')}</span>
                  <select
                    data-testid="wybor-tylu-karty"
                    value={wartoscSelectTylu(aktywnyWpis.karta)}
                    onChange={(e) => zmienTylKarty(aktywnyWpis, e.target.value)}
                  >
                    {opcjeTylu}
                  </select>
                </label>
                {aktywnyWpis.szablon && (
                  <label className="karty-ui2-pole">
                    <span>{t('karty.tylSzablonu', { nazwa: aktywnyWpis.szablon.nazwa })}</span>
                    <select
                      data-testid="wybor-tylu-szablonu"
                      value={wartoscTyluPoziomu(aktywnyWpis.szablon, '__domyslny__')}
                      onChange={(e) =>
                        aktywnyWpis.szablon &&
                        zmienTyl({ rodzaj: 'szablon', id: aktywnyWpis.szablon.id }, e.target.value)
                      }
                    >
                      {opcjeTyluZ(t('karty.tylDomyslnyTalii'))}
                    </select>
                  </label>
                )}
                <label className="karty-ui2-pole">
                  <span>
                    {projekt.talie.length > 1
                      ? t('karty.tylTaliiNazwa', { nazwa: aktywnyWpis.talia.nazwa })
                      : t('karty.tylTalii')}
                  </span>
                  <select
                    data-testid="wybor-tylu-talii"
                    value={wartoscTyluPoziomu(aktywnyWpis.talia, '__brak__')}
                    onChange={(e) =>
                      zmienTyl({ rodzaj: 'talia', id: aktywnyWpis.talia.id }, e.target.value)
                    }
                  >
                    {opcjeTyluZ(null)}
                  </select>
                </label>
                <p className="podpis">{t('karty.tylKolejnosc')}</p>
              </>
            ) : wybraneWpisy.length > 1 ? (
              <>
                {rozmiary.naglowek}
                {rozmiary.lista}
              </>
            ) : (
              <p className="podpis">{t('karty.wybierzKarte')}</p>
            )}
          </div>
        </aside>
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
      {wersjaKomunikatu === edycja.wersja && pasekKomunikatu}
    </div>
  );
}
