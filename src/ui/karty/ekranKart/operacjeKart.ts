import {
  aktualizujRewersWProjekcie,
  aktualizujSzablonWProjekcie,
  dodajKopieRewersuDoProjektu,
  dodajKopieSzablonuDoProjektu,
  przeniesKartyNaSzablon,
  type NowaWersjaSzablonu,
} from '../../../dane/aktualizacjaSzablonu';
import { przesunWKolejnosci } from '../../../dane/kartka';
import { podzielNaCiagDalszy } from '../../../dane/ciagDalszy';
import { roleSzablonu, type WpisSzablonu } from '../../../dane/bibliotekaSzablonow';
import { ustawDane } from '../../../dane/edycja';
import { szablonCsv, type WartosciImportu } from '../../../dane/importTabeli';
import { przypiszRewers, type CelRewersu } from '../../../dane/rewers';
import { t } from '../../../i18n';
import {
  type Karta,
  type PrzypisanieRewersu,
  type Rewers,
  type Szablon,
} from '../../../model/szablon';
import { type KontekstRenderowania } from '../../../silnik/karta';
import { baza } from '../../bazaUI';
import { zapiszMiniatureWpisuSzablonu } from '../../miniaturaRewersu';
import { nazwaPliku, zapiszPlik } from '../../pliki';
import type { ProjektWEdycji } from '../../useProjekt';
import { czyWklejanieWToku } from '../../wklejaniePdfUI';
import type { Projekt } from '../../../model/projekt';
import type { WpisSzablonu as WpisMoichSzablonow } from '../../../dane/bibliotekaSzablonow';
import type { usePasekKomunikatu as UsePasek } from '../../PasekKomunikatu';
import type { useZgodnoscTylu as UseZgodnosc } from '../../zgodnoscTylu';
import { unikalneIdKarty, type WpisKarty } from './pamiec';

/** Operacje kroku Karty na danych projektu: dodawanie, kopie, kolejność, tyły, import, przenoszenie. */
export function operacjeKart(p: {
  projekt: Projekt;
  edycja: ProjektWEdycji;
  zmien: ProjektWEdycji['zmien'];
  aktywneIds: string[];
  aktywnyWpis: WpisKarty | undefined;
  wybraneWpisy: WpisKarty[];
  wszystkieWpisy: WpisKarty[];
  ctxRenderu: KontekstRenderowania;
  filtrSzablonu: string;
  pokazKomunikat: ReturnType<typeof UsePasek>['pokaz'];
  potwierdz: ReturnType<typeof UseZgodnosc>['potwierdz'];
  powrotKarty: string;
  szablonyPoId: Map<string, Szablon>;
  wpisyPoId: Map<string, WpisMoichSzablonow>;
  ustawAktualizowanyCel: React.Dispatch<
    React.SetStateAction<{ rodzaj: 'awers' | 'rewers'; idWProjekcie: string } | undefined>
  >;
  ustawOknoPrzeniesienia: (v: boolean) => void;
  ustawWersjeKomunikatu: (v: number | undefined) => void;
  ustawZaznaczone: React.Dispatch<React.SetStateAction<string[]>>;
}) {
  const {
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
  } = p;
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
  return {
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
  };
}
