import type { Karta } from '../../../model/szablon';
import type { KartaNaKartce } from '../../../dane/kartka';
import type { Kartka } from './wspolne';
import type { KontekstKartki } from '../../../dane/kartka';
import type { Ostrzezenie } from '../../../silnik/karta';
import type { ProjektWEdycji } from '../../useProjekt';
import type { Scena } from '../../../silnik/scena';
import type { ZasobyPakietu } from '../../zasoby';
import type { Zaznaczenie } from './wspolne';
import { useCallback } from 'react';
import {
  czyMieszane,
  duplikujKarty,
  duplikujKartyMieszane,
  przesunWKolejnosci,
  przesunKarty,
  usunKarty,
  usunNaglowek,
  ustawKolejnosc,
  type Polozenie,
} from '../../../dane/kartka';
import { nazwaKarty } from '../../../dane/szablon';
import { kolejnoscWidoczna, zbudujArkusz } from '../../../druk/arkusz';
import { t } from '../../../i18n';
import type { Projekt } from '../../../model/projekt';
import { fokusPo } from '../edytorKartki/wspolne';

/** Zmiany układu kartki i akcje na zaznaczonych kartach: usuń, duplikuj, przesuń. */
export function useAkcjeKartki(w: {
  aktywne: Zaznaczenie;
  druk: boolean;
  edycja: ProjektWEdycji;
  kartki: Kartka[];
  kontekst: (arkuszId: string) => KontekstKartki | undefined;
  pamiecKart: WeakMap<Karta, { scena: Scena; ostrzezenia: Ostrzezenie[] }> | undefined;
  projekt: Projekt;
  ustawBladUkladu: (tekst: string | undefined) => void;
  ustawToast: (x: { tekst: string; cofnij?: boolean } | undefined, zmian?: number) => void;
  ustawZazn: (z: Zaznaczenie) => void;
  zasoby: ZasobyPakietu | undefined;
  zaznaczoneKarty: KartaNaKartce[];
  zmien: (f: (p: Projekt) => Projekt, opcje?: { klucz?: string }) => void;
}) {
  const {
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
  } = w;
  /**
   * Zmiana wpływająca na siatkę (tytuł, papier, nagłówki, czcionki): odrzucona, gdy karty
   * przestałyby się mieścić albo zaczęły nachodzić na siebie.
   */
  const zmienUklad = useCallback(
    (f: (p: Projekt) => Projekt, klucz?: string): boolean => {
      if (!zasoby) return false;
      const nowy = f(projekt);
      // Sprawdzenie z NOWYMI rolami czcionek (tymczasowo na wspólnym rejestrze – przywracane).
      const z =
        nowy.role === projekt.role
          ? zasoby
          : edycja.zasoby.zRolami(nowy.role, nowy.szablony).zasoby;
      let ok = true;
      try {
        for (const a of nowy.arkusze) {
          if (
            projekt.arkusze.includes(a) &&
            nowy.talie === projekt.talie &&
            nowy.role === projekt.role
          )
            continue;
          const talia = nowy.talie.find((x) => x.id === a.taliaId)!;
          const w = zbudujArkusz(a, talia, {
            czcionki: z.czcionki,
            szablony: z.szablony,
            obraz: (id) => z.obrazy.get(id)?.info,
            ...(z.elementy ? { elementy: z.elementy } : {}),
            // Zapamiętane karty są wyrenderowane starymi czcionkami – przy zmianie ról bez pamięci.
            ...(nowy.role === projekt.role && pamiecKart ? { pamiecKart } : {}),
          });
          const mieszana = czyMieszane(a);
          const przypietych = mieszana ? 0 : (a.przypiete ?? []).length;
          if (
            w.rozmieszczenie.karty.filter((c) => !c.czesc).length < przypietych ||
            w.ostrzezenia.some((o) =>
              /^(przypiecie-|siatka-za-mala|karta-wieksza-niz-strona)/.test(o.komunikat),
            ) ||
            // Nagłówki grup nie są rysowane przy własnym układzie – nie blokują jego zmian.
            (!a.ustawienia.uklad &&
              !mieszana &&
              (a.naglowki ?? []).some((h) => h.kolumna + h.kolumny > w.siatka.kolumny))
          ) {
            ok = false;
            break;
          }
        }
      } finally {
        if (nowy.role !== projekt.role) edycja.zasoby.zRolami(projekt.role, projekt.szablony);
      }
      if (!ok) {
        ustawBladUkladu(t('kartka.zmianaNieMiesci'));
        return false;
      }
      ustawBladUkladu(undefined);
      zmien(f, klucz ? { klucz: `uklad:${klucz}` } : {});
      return true;
    },
    [projekt, zasoby, zmien, pamiecKart, edycja.zasoby, ustawBladUkladu],
  );

  // --- Akcje na zaznaczeniu.
  const usunZaznaczone = useCallback(() => {
    // Druk nie zmienia kart – tylko ich kolejność (zabezpieczenie poza ukrytymi przyciskami).
    if (druk) return;
    if (aktywne?.rodzaj === 'naglowek') {
      if (zmienUklad((p) => usunNaglowek(p, aktywne.arkuszId, aktywne.id))) {
        ustawZazn(undefined);
        ustawToast({ tekst: t('kartka.usunietoNaglowek'), cofnij: true });
      }
      return;
    }
    if (aktywne?.rodzaj !== 'karty' || zaznaczoneKarty.length === 0) return;
    const n = zaznaczoneKarty.length;
    const k0 = zaznaczoneKarty[0]!.karta;
    const nazwa = nazwaKarty(
      k0.dane,
      projekt.szablony.find((x) => x.id === k0.szablonId),
    );
    zmien((p) => usunKarty(p, aktywne.arkuszId, aktywne.ids));
    ustawZazn(undefined);
    ustawToast({
      tekst:
        n === 1
          ? t('kartka.usunietoKarte', { nazwa: nazwa || t('karta.bezNazwy') })
          : t('kartka.usunietoKarty', { liczba: n }),
      cofnij: true,
    });
  }, [druk, aktywne, zaznaczoneKarty, zmien, zmienUklad, ustawZazn, ustawToast, projekt.szablony]);

  const duplikuj = useCallback(
    (n: number) => {
      if (druk || aktywne?.rodzaj !== 'karty') return;
      const ctx = kontekst(aktywne.arkuszId);
      if (!ctx) return;
      const ids = zaznaczoneKarty.map((k) => k.karta.id);
      const mieszane = projekt.arkusze.some((a) => a.id === aktywne.arkuszId && czyMieszane(a));
      const { kopie } = mieszane
        ? duplikujKartyMieszane(projekt, aktywne.arkuszId, ids, n)
        : duplikujKarty(projekt, aktywne.arkuszId, ids, n, ctx);
      zmien(
        (p) =>
          (mieszane
            ? duplikujKartyMieszane(p, aktywne.arkuszId, ids, n)
            : duplikujKarty(p, aktywne.arkuszId, ids, n, ctx)
          ).projekt,
      );
      if (kopie.length) ustawZazn({ rodzaj: 'karty', arkuszId: aktywne.arkuszId, ids: kopie });
      ustawToast({ tekst: t('kartka.zduplikowano', { liczba: kopie.length }), cofnij: true });
    },
    [druk, aktywne, kontekst, projekt, zaznaczoneKarty, zmien, ustawZazn, ustawToast],
  );

  const przesunZaznaczone = useCallback(
    (o: Polozenie) => {
      if (aktywne?.rodzaj !== 'karty') return;
      const ctx = kontekst(aktywne.arkuszId);
      if (!ctx) return;
      const arkuszK = projekt.arkusze.find((a) => a.id === aktywne.arkuszId);
      if (arkuszK && czyMieszane(arkuszK)) {
        // Mieszane rozmiary: strzałki zmieniają kolejność (lewo / góra – wcześniej).
        const m = kartki.find((x) => x.arkusz.id === arkuszK.id)?.wynik?.mieszane;
        if (!m) return;
        const lista = kolejnoscWidoczna(m);
        const nowa = przesunWKolejnosci(lista, aktywne.ids, o.kolumna + o.rzad < 0 ? -1 : 1);
        if (nowa.join() !== lista.join()) {
          const przelacza = arkuszK.ustawienia.mieszane?.kolejnosc !== 'wlasna';
          zmien((p) => ustawKolejnosc(p, arkuszK.id, nowa));
          if (przelacza) ustawToast({ tekst: t('mieszane.przelaczono'), cofnij: true });
        }
        return;
      }
      const w = przesunKarty(projekt, aktywne.arkuszId, aktywne.ids, o, ctx);
      if ('blad' in w) return;
      zmien((p) => {
        const x = przesunKarty(p, aktywne.arkuszId, aktywne.ids, o, ctx);
        return 'projekt' in x ? x.projekt : p;
      });
      // Przycisk karty jest renderowany od nowa w nowym miejscu – fokus idzie za nią.
      if (document.activeElement?.matches('.karta-na-kartce'))
        fokusPo(`[data-karta="${aktywne.ids[0]}"]`);
    },
    [aktywne, kontekst, projekt, zmien, kartki, ustawToast],
  );
  return { zmienUklad, usunZaznaczone, duplikuj, przesunZaznaczone };
}
