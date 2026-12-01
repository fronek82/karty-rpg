import type { WpisAwersuZProjektu } from '../../../dane/baza';
import type { ZasobyPakietu } from '../../zasoby';
import { czyProjektRewersowy } from '../../../dane/baza';
import { opisRozmiaruSzablonu, pasujeDoSlotu } from '../../../dane/wlasneKarty';
import {
  czyMieszane,
  dodajKarteWSlocie,
  dodajStrone,
  liczbaStronKartki,
  usunStrone,
  type KartaNaKartce,
  type KontekstKartki,
  type Polozenie,
} from '../../../dane/kartka';
import { t } from '../../../i18n';
import type { Arkusz } from '../../../model/arkusz';
import type { Projekt } from '../../../model/projekt';
import { wymiaryKarty, type PrzypisanieRewersu } from '../../../model/szablon';
import type { TypKarty } from '../../../pakiety/typy';
import { etykietaAwersuZProjektu, kluczAwersuZProjektu } from '../../awersyZProjektow';
import { WidokKartki } from '../edytorKartki/WidokKartki';
import { type Gest, type Kartka, type Zaznaczenie } from '../edytorKartki/wspolne';

/** Funkcja rysująca jedną kartkę (WidokKartki) z obsługą upuszczania, menu, blokad i akcji kart. */
export function useWidokKartki(w: {
  aktualneKartki: Kartka[];
  aktywne: Zaznaczenie;
  awersyInne: WpisAwersuZProjektu[];
  bezGry: boolean;
  bezRewersow: boolean;
  czyMausritter: boolean;
  dodajZInnegoProjektu: (klucz: string) => Promise<void>;
  dodajZMenu: (typ: TypKarty, wariant: number) => void;
  druk: boolean;
  duplikuj: (n: number) => void;
  gest: Gest | undefined;
  kartyNaKartkach: Map<string, KartaNaKartce[]>;
  kontekst: (arkuszId: string) => KontekstKartki | undefined;
  mausritterEdycja: boolean;
  menu: ({ arkuszId: string } & Polozenie) | undefined;
  nastepnyRozmiar: { etykieta: string; zmien: () => void } | undefined;
  poczatekGestu: (e: React.PointerEvent, k: Kartka, strona: number) => void;
  projekt: Projekt;
  przesunZaznaczone: (o: Polozenie) => void;
  typyDlaKartki: (a: Arkusz) => TypKarty[];
  ustawBladUkladu: (tekst: string | undefined) => void;
  ustawMenu: (dane: ({ arkuszId: string } & Polozenie) | undefined) => void;
  ustawToast: (x: { tekst: string; cofnij?: boolean } | undefined, zmian?: number) => void;
  ustawWybranyArkuszDruku: (arkuszId: string | undefined) => void;
  ustawZazn: (z: Zaznaczenie) => void;
  usunZaznaczone: () => void;
  wybierzRewersKarty: (
    taliaId: string,
    kartaId: string,
    rewersId: PrzypisanieRewersu | undefined,
  ) => void;
  zamknijMenu: () => void;
  zasoby: ZasobyPakietu | undefined;
  zmien: (f: (p: Projekt) => Projekt, opcje?: { klucz?: string }) => void;
}) {
  const {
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
  } = w;
  const renderujWidokKartki = (
    k: Kartka,
    wiele: boolean,
    pokazStron?: 'przody' | 'tyly' | 'oba',
  ) => (
    <WidokKartki
      key={k.arkusz.id}
      podgladDruku={druk}
      {...(pokazStron ? { pokazStron } : {})}
      mausritter={czyMausritter}
      upuscTypNaSlot={
        mausritterEdycja
          ? (typId, celSlot) => {
              const typ = typyDlaKartki(k.arkusz).find((x) => x.id === typId);
              const ctx = kontekst(k.arkusz.id);
              if (!typ || !ctx) return;
              const w = typ.warianty[0]!;
              const opis = {
                szablonId: w.szablonId,
                rozmiary: typ.rozmiary,
                ...(w.dane ? { dane: w.dane } : {}),
              };
              const proba = dodajKarteWSlocie(projekt, k.arkusz.id, celSlot, opis, ctx);
              if ('blad' in proba) {
                ustawToast({ tekst: t('kartka.nieMiesci') });
                return;
              }
              zmien((p) => {
                const x = dodajKarteWSlocie(p, k.arkusz.id, celSlot, opis, ctx);
                return 'projekt' in x ? x.projekt : p;
              });
              ustawZazn({ rodzaj: 'karty', arkuszId: k.arkusz.id, ids: [proba.kartaId] });
            }
          : undefined
      }
      tylkoRewers={czyProjektRewersowy(projekt)}
      bezRewersow={bezRewersow}
      onWybierzKartke={
        druk && aktualneKartki.length > 1
          ? () => {
              ustawWybranyArkuszDruku(k.arkusz.id);
              ustawBladUkladu(undefined);
            }
          : undefined
      }
      szablony={zasoby?.szablony}
      k={k}
      wiele={wiele}
      karty={kartyNaKartkach.get(k.arkusz.id) ?? []}
      liczbaStron={
        czyMieszane(k.arkusz) || k.arkusz.ustawienia.drukarnia?.wlaczony
          ? (k.wynik?.strony.length ?? 1)
          : Math.max(liczbaStronKartki(projekt, k.arkusz.id), k.svg.length)
      }
      zazn={aktywne}
      gest={gest}
      menu={menu?.arkuszId === k.arkusz.id ? menu : undefined}
      typy={typyDlaKartki(k.arkusz)}
      uwaga={(typ) => {
        // Mieszane: typ, który nie zmieści się w klikniętym wolnym miejscu (nadal klikalny).
        const w = menu?.arkuszId === k.arkusz.id && k.wynik?.mieszane?.wolne[menu.kolumna];
        const s = zasoby?.szablony.get(typ.warianty[0]!.szablonId);
        if (!w || !s || !czyMieszane(k.arkusz)) return undefined;
        const r = wymiaryKarty(s);
        return r.szer > w.szer + 1e-6 || r.wys > w.wys + 1e-6
          ? t('mieszane.nieZmiesciSieTu')
          : undefined;
      }}
      przesun={(kierunek) => przesunZaznaczone({ strona: 0, kolumna: kierunek, rzad: 0 })}
      blokada={(typ) => {
        if (czyMieszane(k.arkusz)) return undefined;
        const ctx = kontekst(k.arkusz.id);
        const s = ctx?.szablony.get(typ.warianty[0]!.szablonId);
        // Własne karty: jedna kartka = jeden rozmiar karty.
        const slotK = k.wynik?.slot ?? k.arkusz.ustawienia.slot;
        if (
          (bezGry || k.arkusz.wlasnySzablonId) &&
          s &&
          slotK &&
          !pasujeDoSlotu(s, slotK, k.arkusz.ustawienia.dopasowanie)
        )
          return t('kartka.innyRozmiar', { rozmiar: opisRozmiaruSzablonu(s) });
        const ok =
          !!menu &&
          !!ctx &&
          !(
            'blad' in
            dodajKarteWSlocie(
              projekt,
              k.arkusz.id,
              menu,
              { szablonId: typ.warianty[0]!.szablonId, rozmiary: typ.rozmiary },
              ctx,
            )
          );
        return ok ? undefined : t('kartka.nieMiesci');
      }}
      dodaj={dodajZMenu}
      dodatkoweAwersy={awersyInne.map((a) => ({
        klucz: kluczAwersuZProjektu(a),
        etykieta: etykietaAwersuZProjektu(a),
      }))}
      dodajZInnegoProjektu={(klucz) => void dodajZInnegoProjektu(klucz)}
      rewersyLokalne={projekt.rewersy ?? []}
      wybierzRewersKarty={(kartaId, rid) => wybierzRewersKarty(k.talia.id, kartaId, rid)}
      zamknijMenu={zamknijMenu}
      poczatekGestu={poczatekGestu}
      duplikuj={() => duplikuj(1)}
      usun={usunZaznaczone}
      rozmiar={aktywne?.arkuszId === k.arkusz.id ? nastepnyRozmiar : undefined}
      dodajStrone={() => zmien((p) => dodajStrone(p, k.arkusz.id))}
      otworzMenu={(p) => {
        ustawZazn(undefined);
        ustawMenu({ arkuszId: k.arkusz.id, ...p });
      }}
      wybierzNaglowek={(id) => {
        ustawMenu(undefined);
        ustawZazn({ rodzaj: 'naglowek', arkuszId: k.arkusz.id, id });
      }}
      wybierzKarte={(id, shift) => {
        const obecne =
          aktywne?.rodzaj === 'karty' && aktywne.arkuszId === k.arkusz.id ? aktywne.ids : [];
        const ids = shift
          ? obecne.includes(id)
            ? obecne.filter((x) => x !== id)
            : [...obecne, id]
          : [id];
        ustawZazn(ids.length ? { rodzaj: 'karty', arkuszId: k.arkusz.id, ids } : undefined);
      }}
      usunStrone={(s) =>
        zmien((p) => {
          const w = usunStrone(p, k.arkusz.id, s);
          return 'projekt' in w ? w.projekt : p;
        })
      }
    />
  );
  return { renderujWidokKartki };
}
