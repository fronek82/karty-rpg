import type { Pakiet } from '../../../pakiety/typy';
import type { WpisAwersuZProjektu } from '../../../dane/baza';
import { dodajSzablon } from '../../../dane/archiwum';
import { przypiszRewers } from '../../../dane/rewers';
import {
  czyMieszane,
  dodajKarteMieszane,
  dodajKarteWSlocie,
  mozliweRozmiary,
  zmienRozmiarKarty,
  type KartaNaKartce,
  type KontekstKartki,
  type Polozenie,
} from '../../../dane/kartka';
import { t } from '../../../i18n';
import type { Arkusz } from '../../../model/arkusz';
import type { Projekt } from '../../../model/projekt';
import { kluczTresciSzablonu, type PrzypisanieRewersu } from '../../../model/szablon';
import type { TypKarty } from '../../../pakiety/typy';
import { kluczAwersuZProjektu, wczytajPaczkeAwersuBezRewersu } from '../../awersyZProjektow';
import { przodyDoPrzypisania, useZgodnoscTylu } from '../../zgodnoscTylu';
import type { ProjektWEdycji } from '../../useProjekt';
import { typDlaSzablonu } from '../PanelKart';
import { fokusPo, type Kartka, type Zaznaczenie } from '../edytorKartki/wspolne';

/** Dodawanie kart z menu slotu (także z innych projektów), wybór tyłu karty i zamykanie menu. */
export function useDodawanieKart(w: {
  aktywne: Zaznaczenie;
  awersyInne: WpisAwersuZProjektu[];
  edycja: ProjektWEdycji;
  kartki: Kartka[];
  kontekst: (arkuszId: string) => KontekstKartki | undefined;
  menu: ({ arkuszId: string } & Polozenie) | undefined;
  pakietDlaKartki: (a: Arkusz | undefined) => Pakiet | undefined;
  projekt: Projekt;
  ustawMenu: (dane: ({ arkuszId: string } & Polozenie) | undefined) => void;
  ustawToast: (x: { tekst: string; cofnij?: boolean } | undefined, zmian?: number) => void;
  ustawZazn: (z: Zaznaczenie) => void;
  zaznaczoneKarty: KartaNaKartce[];
  zmien: (f: (p: Projekt) => Projekt, opcje?: { klucz?: string }) => void;
  zmienUklad: (f: (p: Projekt) => Projekt, klucz?: string) => boolean;
}) {
  const {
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
  } = w;
  // --- Dodawanie karty z menu.
  const dodajZMenu = (typ: TypKarty, wariant: number) => {
    if (!menu) return;
    const ctx = kontekst(menu.arkuszId);
    if (!ctx) return;
    const w = typ.warianty[wariant]!;
    const arkuszM = projekt.arkusze.find((a) => a.id === menu.arkuszId);
    if (arkuszM && czyMieszane(arkuszM)) {
      // Mieszane: kliknięte wolne miejsce wskazuje kartę, za którą wstawiamy (kolejność własna).
      const wolne = kartki.find((x) => x.arkusz.id === arkuszM.id)?.wynik?.mieszane?.wolne[
        menu.kolumna
      ];
      const po = wolne?.poKluczu?.slice(0, wolne.poKluczu.lastIndexOf('#'));
      const typKarty = { szablonId: w.szablonId, ...(w.dane ? { dane: w.dane } : {}) };
      const { kartaId } = dodajKarteMieszane(projekt, arkuszM.id, typKarty, po);
      if (!zmienUklad((p) => dodajKarteMieszane(p, arkuszM.id, typKarty, po).projekt)) {
        ustawToast({ tekst: t('kartka.nieMiesci') });
        return;
      }
      ustawZazn({ rodzaj: 'karty', arkuszId: arkuszM.id, ids: [kartaId] });
      ustawMenu(undefined);
      fokusPo(`[data-karta="${kartaId}"]`);
      return;
    }
    const opis = {
      szablonId: w.szablonId,
      rozmiary: typ.rozmiary,
      ...(w.dane ? { dane: w.dane } : {}),
    };
    const proba = dodajKarteWSlocie(projekt, menu.arkuszId, menu, opis, ctx);
    if ('blad' in proba) return;
    zmien((p) => {
      const x = dodajKarteWSlocie(p, menu.arkuszId, menu, opis, ctx);
      return 'projekt' in x ? x.projekt : p;
    });
    ustawZazn({ rodzaj: 'karty', arkuszId: menu.arkuszId, ids: [proba.kartaId] });
    ustawMenu(undefined);
    fokusPo(`[data-karta="${proba.kartaId}"]`);
  };

  const dodajZInnegoProjektu = async (klucz: string) => {
    if (!menu) return;
    const polozenie = menu;
    const wpis = awersyInne.find((a) => kluczAwersuZProjektu(a) === klucz);
    if (!wpis) return;
    ustawMenu(undefined);
    try {
      const paczka = await wczytajPaczkeAwersuBezRewersu(wpis);
      let dodanaKartaId: string | undefined;
      await edycja.zmienZZasobami((p, d) => {
        const istniejacy = p.szablony.find(
          (s) => s.korzen.dzieci.length > 0 && kluczTresciSzablonu(s) === wpis.kluczTresci,
        );
        const dodany = istniejacy
          ? { projekt: p, szablonId: istniejacy.id, zasoby: d }
          : dodajSzablon(p, d, paczka);
        const nowySzablon = dodany.projekt.szablony.find((s) => s.id === dodany.szablonId);
        if (!nowySzablon) return { projekt: p, dane: d };
        const arkuszM = dodany.projekt.arkusze.find((a) => a.id === polozenie.arkuszId);
        if (arkuszM && czyMieszane(arkuszM)) {
          const wolne = kartki.find((x) => x.arkusz.id === arkuszM.id)?.wynik?.mieszane?.wolne[
            polozenie.kolumna
          ];
          const po = wolne?.poKluczu?.slice(0, wolne.poKluczu.lastIndexOf('#'));
          const w = dodajKarteMieszane(
            dodany.projekt,
            arkuszM.id,
            { szablonId: nowySzablon.id },
            po,
          );
          dodanaKartaId = w.kartaId;
          return { projekt: w.projekt, dane: dodany.zasoby };
        }
        const bazaCtx = kontekst(polozenie.arkuszId);
        if (!bazaCtx) return { projekt: p, dane: d };
        const szablonyZNowym = new Map(bazaCtx.szablony);
        szablonyZNowym.set(nowySzablon.id, nowySzablon);
        const domyslnyRozmiar =
          nowySzablon.rozmiar.tryb === 'sloty'
            ? { kolumny: nowySzablon.rozmiar.kolumny, rzedy: nowySzablon.rozmiar.rzedy }
            : { kolumny: 1, rzedy: 1 };
        const x = dodajKarteWSlocie(
          dodany.projekt,
          polozenie.arkuszId,
          polozenie,
          { szablonId: nowySzablon.id, rozmiary: [domyslnyRozmiar] },
          { ...bazaCtx, szablony: szablonyZNowym },
        );
        if ('blad' in x) return { projekt: p, dane: d };
        dodanaKartaId = x.kartaId;
        return { projekt: x.projekt, dane: dodany.zasoby };
      });
      if (dodanaKartaId) {
        ustawZazn({ rodzaj: 'karty', arkuszId: polozenie.arkuszId, ids: [dodanaKartaId] });
        fokusPo(`[data-karta="${dodanaKartaId}"]`);
      } else {
        ustawToast({ tekst: t('kartka.nieMiesci') });
      }
    } catch (e) {
      ustawToast({ tekst: e instanceof Error ? e.message : String(e) });
    }
  };

  const {
    okno: oknoZgodnosci,
    potwierdz: potwierdzZgodnosc,
    pytaj: pytajZgodnosc,
  } = useZgodnoscTylu();
  const wybierzRewersKarty = (
    taliaId: string,
    kartaId: string,
    rewersId: PrzypisanieRewersu | undefined,
  ) => {
    const r = projekt.rewersy?.find((x) => x.id === rewersId);
    const przody = przodyDoPrzypisania(projekt, taliaId, [kartaId]);
    void (r ? potwierdzZgodnosc(przody, r) : Promise.resolve(true)).then(
      (tak) =>
        tak && zmien((p) => przypiszRewers(p, { rodzaj: 'karta', taliaId, id: kartaId }, rewersId)),
    );
  };

  // Przycisk „Rozmiar” na pasku nad kartą: następny (cyklicznie) rozmiar typu, który się mieści.
  const nastepnyRozmiar = (() => {
    const jedna = aktywne?.rodzaj === 'karty' && zaznaczoneKarty.length === 1 && zaznaczoneKarty[0];
    if (!jedna) return undefined;
    const arkusz = projekt.arkusze.find((a) => a.id === aktywne.arkuszId);
    const rozmiary =
      typDlaSzablonu(pakietDlaKartki(arkusz), jedna.karta.szablonId)?.typ.rozmiary ?? [];
    const ctx = kontekst(aktywne.arkuszId);
    if (!rozmiary.length || !ctx) return undefined;
    const mozliwe = mozliweRozmiary(projekt, aktywne.arkuszId, jedna.karta.id, rozmiary, ctx);
    const i = rozmiary.findIndex((r) => r.kolumny === jedna.kolumny && r.rzedy === jedna.rzedy);
    // Wczytana karta może mieć rozmiar spoza listy typu. Wtedy sprawdzamy całą listę.
    for (let d = 1; d <= rozmiary.length; d++) {
      const j = (i + d) % rozmiary.length;
      const r = rozmiary[j]!;
      if (j === i || !mozliwe[j]) continue;
      return {
        etykieta: t('kartka.rozmiarNastepny', {
          rozmiar: `${r.kolumny}×${r.rzedy}${r.nazwa ? ` ${r.nazwa}` : ''}`,
        }),
        zmien: () =>
          zmien((p) => {
            const x = zmienRozmiarKarty(p, aktywne.arkuszId, jedna.karta.id, r, ctx);
            return 'projekt' in x ? x.projekt : p;
          }),
      };
    }
    return undefined;
  })();
  const zamknijMenu = () => {
    if (!menu) return;
    ustawMenu(undefined);
    fokusPo(
      `[data-arkusz="${menu.arkuszId}"][data-strona="${menu.strona}"] [data-slot="${menu.kolumna},${menu.rzad}"]`,
    );
  };
  return {
    dodajZMenu,
    dodajZInnegoProjektu,
    oknoZgodnosci,
    pytajZgodnosc,
    wybierzRewersKarty,
    nastepnyRozmiar,
    zamknijMenu,
  };
}
