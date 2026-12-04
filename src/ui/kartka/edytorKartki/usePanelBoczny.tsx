import type { Pakiet } from '../../../pakiety/typy';
import type { FormatObrazu } from '../../eksportObrazow';
import type { ZasobyPakietu } from '../../zasoby';
import { useCallback, useEffect } from 'react';
import {
  czyMieszane,
  dodajKartke,
  dodajNaglowek,
  naMieszane,
  zmienNaglowek,
  type KartaNaKartce,
  type KontekstKartki,
} from '../../../dane/kartka';
import { nazwaKarty } from '../../../dane/szablon';
import { wrocDoSiatki } from '../../../druk/normalizacja';
import { t, tn } from '../../../i18n';
import type { Arkusz } from '../../../model/arkusz';
import type { Projekt } from '../../../model/projekt';
import { wymiaryKarty } from '../../../model/szablon';
import { tekstOstrzezeniaArkusza } from '../../ostrzezenia';
import { type Kalibracja } from '../../kalibracja';
import type { ProjektWEdycji } from '../../useProjekt';
import { PanelKart } from '../PanelKart';
import { PanelNaglowka } from '../PanelNaglowka';
import { PanelUstawien } from '../PanelUstawien';
import { zastosujGotowyUklad } from '../../../dane/nowyProjekt';
import { PanelSekcji } from '../../ui2/PanelSekcji';
import { type Kartka, type StanZakresuDruku, type Zaznaczenie } from '../edytorKartki/wspolne';
import type { Dispatch, RefObject, SetStateAction } from 'react';

/** Prawy panel: ustawienia druku, zaznaczone karty lub nagłówek, a w Mausritterze ustawienia arkusza; także wybór startu i nowa kartka. */
export function usePanelBoczny(w: {
  aktualneKartki: Kartka[];
  aktywne: Zaznaczenie;
  aktywnyArkuszMausritter: string | undefined;
  bezGry: boolean;
  bezRewersow: boolean;
  bladUkladu: string | undefined;
  druk: boolean;
  duplikuj: (n: number) => void;
  edycja: ProjektWEdycji;
  kalibracja: Kalibracja;
  kalibracjaRewersu: Kalibracja;
  kartki: Kartka[];
  kontekst: (arkuszId: string) => KontekstKartki | undefined;
  mausritterEdycja: boolean;
  pakiet: Pakiet | undefined;
  pakietDlaKartki: (a: Arkusz | undefined) => Pakiet | undefined;
  pakietGry: Pakiet | undefined;
  pasekStanuRef: RefObject<HTMLDivElement | null>;
  pobierzObrazy: (rodzaj: 'strony' | 'karty', format: FormatObrazu) => Promise<void>;
  pobierzPdf: () => Promise<void>;
  pokazKartke: string | undefined;
  projekt: Projekt;
  skrotyOtwarte: boolean;
  ustawAktywnyArkuszMausritter: Dispatch<SetStateAction<string | undefined>>;
  ustawBladUkladu: (tekst: string | undefined) => void;
  ustawSkrotyOtwarte: Dispatch<SetStateAction<boolean>>;
  ustawToast: (x: { tekst: string; cofnij?: boolean } | undefined, zmian?: number) => void;
  ustawWyborStartuOtwarty: Dispatch<SetStateAction<boolean>>;
  ustawWybranyArkuszDruku: (arkuszId: string | undefined) => void;
  ustawZazn: (z: Zaznaczenie) => void;
  usunZaznaczone: () => void;
  wTle: (f: () => Promise<void>) => void;
  warstwaTekstowaPdf: boolean;
  wybranyArkuszDruku: string | undefined;
  wydrukTestowy: (arkusz: Arkusz) => Promise<void>;
  wydrukTestowyDwustronny: (arkusz: Arkusz) => Promise<void>;
  zakresDruku: StanZakresuDruku;
  zmienZakresDruku: Dispatch<SetStateAction<StanZakresuDruku>>;
  liczbaArkuszyDruku: number;
  zajete: boolean;
  zasoby: ZasobyPakietu | undefined;
  zaznaczoneKarty: KartaNaKartce[];
  zmien: (f: (p: Projekt) => Projekt, opcje?: { klucz?: string }) => void;
  zmienKalibracje: (k: Kalibracja) => void;
  zmienKalibracjeRewersu: (k: Kalibracja) => void;
  zmienUklad: (f: (p: Projekt) => Projekt, klucz?: string) => boolean;
  zmienWarstweTekstowaPdf: (wlaczona: boolean) => void;
}) {
  const {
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
    zmienZakresDruku,
    liczbaArkuszyDruku,
    zajete,
    zasoby,
    zaznaczoneKarty,
    zmien,
    zmienKalibracje,
    zmienKalibracjeRewersu,
    zmienUklad,
    zmienWarstweTekstowaPdf,
  } = w;
  // --- Panel boczny.
  const arkuszZazn = aktywne && projekt.arkusze.find((a) => a.id === aktywne.arkuszId);
  const arkuszDruku =
    projekt.arkusze.find((a) => a.id === (wybranyArkuszDruku ?? pokazKartke)) ?? projekt.arkusze[0];
  const arkuszBiezacy = druk ? arkuszDruku : arkuszZazn;
  const aktywnaKartkaM =
    aktualneKartki.find((k) => k.arkusz.id === aktywnyArkuszMausritter) ?? aktualneKartki[0];

  const zamknijWyborStartu = useCallback(() => {
    ustawWyborStartuOtwarty(false);
    const docelowy = `#/projekt/${encodeURIComponent(projekt.id)}`;
    if (window.location.hash !== docelowy) {
      window.history.replaceState(null, '', docelowy);
    }
    // Settery stanu i refy z komponentu są stałe – zależności jak dawniej.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projekt.id]);

  const wybierzGotowyUklad = useCallback(
    (ukladId: string) => {
      if (!pakietGry || !zasoby) return;
      const nowy = zastosujGotowyUklad(projekt, pakietGry, ukladId, {
        czcionki: zasoby.czcionki,
        obraz: (id) => zasoby.obrazy.get(id)?.info,
      });
      zmien(() => nowy);
      ustawAktywnyArkuszMausritter(nowy.arkusze[0]?.id);
      ustawZazn(undefined);
      zamknijWyborStartu();
      void edycja.zapiszTeraz().catch(() => undefined);
    },
    // Settery stanu i refy z komponentu są stałe – zależności jak dawniej.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pakietGry, zasoby, projekt, zmien, ustawZazn, zamknijWyborStartu, edycja],
  );

  useEffect(() => {
    if (!skrotyOtwarte) return;
    const klikPoza = (e: globalThis.MouseEvent) => {
      if (pasekStanuRef.current && !pasekStanuRef.current.contains(e.target as Node)) {
        ustawSkrotyOtwarte(false);
      }
    };
    const klawisz = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        ustawSkrotyOtwarte(false);
      }
    };
    document.addEventListener('mousedown', klikPoza);
    window.addEventListener('keydown', klawisz, true);
    return () => {
      document.removeEventListener('mousedown', klikPoza);
      window.removeEventListener('keydown', klawisz, true);
    };
    // Settery stanu i refy z komponentu są stałe – zależności jak dawniej.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [skrotyOtwarte]);

  const nowaKartka = pakiet
    ? () => {
        const nazwa = mausritterEdycja
          ? t('mausritter.arkuszNumer', { numer: projekt.arkusze.length + 1 })
          : t('kartka.nazwaKartki', { numer: projekt.arkusze.length + 1 });
        // Własne karty: nowa kartka bez tytułu, z ustawieniami zaznaczonej (ten sam rozmiar kart).
        const wzor =
          bezGry && arkuszBiezacy
            ? { nazwa, ustawienia: arkuszBiezacy.ustawienia }
            : pakiet.nowaKartka;
        const w = dodajKartke(projekt, wzor, nazwa, !bezGry);
        zmien((p) => dodajKartke(p, wzor, nazwa, !bezGry).projekt);
        ustawWybranyArkuszDruku(w.arkuszId);
        if (mausritterEdycja) {
          ustawAktywnyArkuszMausritter(w.arkuszId);
          ustawZazn(undefined);
        }
      }
    : undefined;
  /** Karty kartki pogrupowane wg szablonu i wymiaru – lista „Na kartce” w trybie mieszanym. */
  const naKartce = (a: Arkusz) => {
    const talia = projekt.talie.find((x) => x.id === a.taliaId);
    const grupy = new Map<
      string,
      { id: string; nazwa: string; kolor?: string; szer: number; wys: number; liczba: number }
    >();
    for (const kt of talia?.karty ?? []) {
      const sz = zasoby?.szablony.get(kt.szablonId);
      if (!sz || kt.ilosc < 1) continue;
      const { szer, wys } = wymiaryKarty(sz, kt);
      const klucz = `${sz.id}|${szer}|${wys}`;
      const g = grupy.get(klucz);
      if (g) g.liczba += kt.ilosc;
      else
        grupy.set(klucz, {
          id: klucz,
          nazwa: sz.nazwa,
          ...(sz.tlo ? { kolor: sz.tlo } : {}),
          szer,
          wys,
          liczba: kt.ilosc,
        });
    }
    return [...grupy.values()];
  };

  let panel: React.ReactNode;
  if (druk) {
    if (arkuszDruku) {
      const wynikDruku = kartki.find((k) => k.arkusz.id === arkuszDruku.id)?.wynik;
      panel = (
        <PanelUstawien
          bezRewersow={bezRewersow}
          kalibracja={kalibracja}
          zmienKalibracje={zmienKalibracje}
          kalibracjaRewersu={kalibracjaRewersu}
          zmienKalibracjeRewersu={zmienKalibracjeRewersu}
          warstwaTekstowaPdf={warstwaTekstowaPdf}
          zmienWarstweTekstowaPdf={zmienWarstweTekstowaPdf}
          zakresDruku={zakresDruku}
          zmienZakresDruku={zmienZakresDruku}
          liczbaArkuszy={liczbaArkuszyDruku}
          pobierz={(co) =>
            wTle(() => (co.rodzaj === 'pdf' ? pobierzPdf() : pobierzObrazy(co.rodzaj, co.format)))
          }
          pobierzWylaczone={!zasoby || zajete}
          key={arkuszDruku.id}
          edycja={edycja}
          arkusz={arkuszDruku}
          arkusze={projekt.arkusze.map((a) => ({ id: a.id, nazwa: a.nazwa }))}
          wybierzArkusz={(id) => {
            ustawWybranyArkuszDruku(id);
            ustawBladUkladu(undefined);
          }}
          zmienUklad={zmienUklad}
          {...(wynikDruku ? { wynik: wynikDruku } : {})}
          wydrukTestowy={() => wTle(() => wydrukTestowy(arkuszDruku))}
          wydrukTestowyDwustronny={() => wTle(() => wydrukTestowyDwustronny(arkuszDruku))}
          przelaczRozmiary={(trybRozm) => {
            if (trybRozm === 'mieszane') zmienUklad((p) => naMieszane(p, arkuszDruku.id));
            else if (zasoby) {
              const ctxSiatki = {
                czcionki: zasoby.czcionki,
                obraz: (id: string) => zasoby.obrazy.get(id)?.info,
              };
              const { odlozone } = wrocDoSiatki(projekt, arkuszDruku.id, ctxSiatki);
              zmien((p) => wrocDoSiatki(p, arkuszDruku.id, ctxSiatki).projekt);
              if (odlozone > 0)
                ustawToast({ tekst: tn('mieszane.odlozono', odlozone), cofnij: true });
            }
          }}
          naKartce={naKartce(arkuszDruku)}
          {...(bladUkladu ? { blad: bladUkladu } : {})}
        />
      );
    }
  } else if (aktywne?.rodzaj === 'karty' && arkuszZazn && kontekst(arkuszZazn.id)) {
    const ctx = kontekst(arkuszZazn.id)!;
    const naStronie = zaznaczoneKarty.filter((k) => k.strona === zaznaczoneKarty[0]?.strona);
    const od = Math.min(...naStronie.map((k) => k.kolumna));
    const do_ = Math.max(...naStronie.map((k) => k.kolumna + k.kolumny));
    const mozeNaglowek =
      !!arkuszZazn.ustawienia.grupy &&
      !arkuszZazn.ustawienia.uklad &&
      !czyMieszane(arkuszZazn) &&
      naStronie.length > 0;
    panel = (
      <PanelKart
        key={aktywne.ids.join(',')}
        bezRewersu={bezRewersow}
        mausritterUi2={mausritterEdycja}
        edycja={edycja}
        arkusz={arkuszZazn}
        karty={zaznaczoneKarty}
        pakiet={pakietDlaKartki(arkuszZazn)}
        ctx={ctx}
        duplikuj={duplikuj}
        usun={usunZaznaczone}
        zamknij={() => ustawZazn(undefined)}
        {...((bezGry || arkuszZazn.wlasnySzablonId === zaznaczoneKarty[0]?.karta.szablonId) &&
        zaznaczoneKarty[0]
          ? {
              edytujSzablon: `#/projekt/${encodeURIComponent(projekt.id)}/szablon/${encodeURIComponent(zaznaczoneKarty[0].karta.szablonId)}`,
            }
          : {})}
        ostrzezenia={(kartki.find((x) => x.arkusz.id === arkuszZazn.id)?.wynik?.ostrzezenia ?? [])
          .filter((o) => o.kartaId && aktywne.ids.includes(o.kartaId))
          .map((o) =>
            // Jedna karta – bez jej nazwy przed treścią; kilka – z nazwą zamiast identyfikatora.
            aktywne.ids.length === 1
              ? tekstOstrzezeniaArkusza({ komunikat: o.komunikat })
              : tekstOstrzezeniaArkusza(
                  o,
                  (() => {
                    const k = zaznaczoneKarty.find((x) => x.karta.id === o.kartaId)?.karta;
                    return k && nazwaKarty(k.dane, zasoby?.szablony.get(k.szablonId));
                  })(),
                ),
          )}
        {...(mozeNaglowek
          ? {
              dodajNaglowek: () => {
                const strona = naStronie[0]!.strona;
                const w = dodajNaglowek(
                  projekt,
                  arkuszZazn.id,
                  { strona, kolumna: od, kolumny: do_ - od, naglowek: t('kartka.nowaGrupa') },
                  ctx,
                );
                if ('blad' in w) {
                  ustawToast({ tekst: t('kartka.naglowekKoliduje') });
                  return;
                }
                const opis = {
                  strona,
                  kolumna: od,
                  kolumny: do_ - od,
                  naglowek: t('kartka.nowaGrupa'),
                };
                const ok = zmienUklad((p) => {
                  const x = dodajNaglowek(p, arkuszZazn.id, opis, ctx);
                  return 'projekt' in x ? x.projekt : p;
                });
                if (ok) ustawZazn({ rodzaj: 'naglowek', arkuszId: arkuszZazn.id, id: w.id });
                else ustawToast({ tekst: t('kartka.zmianaNieMiesci') });
              },
            }
          : {})}
      />
    );
  } else if (aktywne?.rodzaj === 'naglowek' && arkuszZazn) {
    const h = arkuszZazn.naglowki?.find((x) => x.id === aktywne.id);
    const ctx = kontekst(arkuszZazn.id);
    if (h && ctx)
      panel = (
        <PanelNaglowka
          key={h.id}
          arkusz={arkuszZazn}
          naglowek={h}
          maksKolumn={ctx.siatka.kolumny}
          {...(bladUkladu ? { blad: bladUkladu } : {})}
          zmien={(z, klucz) => {
            const w = zmienNaglowek(projekt, arkuszZazn.id, h.id, z, ctx);
            if ('blad' in w) return ustawBladUkladu(t('kartka.naglowekKoliduje'));
            zmienUklad(
              (p) => {
                const x = zmienNaglowek(p, arkuszZazn.id, h.id, z, ctx);
                return 'projekt' in x ? x.projekt : p;
              },
              klucz ? `naglowek:${h.id}:${klucz}` : undefined,
            );
          }}
          usun={usunZaznaczone}
          zamknij={() => ustawZazn(undefined)}
        />
      );
  }
  const biezacyArkuszM = aktywnaKartkaM
    ? (projekt.arkusze.find((a) => a.id === aktywnaKartkaM.arkusz.id) ?? aktywnaKartkaM.arkusz)
    : undefined;
  panel ??= mausritterEdycja ? (
    <PanelSekcji tytul={t('mausritter.panelArkusz')}>
      <div className="mausritter-ui2-panel-cialo">
        {biezacyArkuszM && (
          <div className="mausritter-ui2-pole">
            <label htmlFor="mausritter-tytul-arkusza">{t('mausritter.tytulArkusza')}</label>
            <input
              id="mausritter-tytul-arkusza"
              type="text"
              value={biezacyArkuszM.ustawienia.tytul?.tekst ?? biezacyArkuszM.nazwa}
              onChange={(e) => {
                const tekst = e.target.value;
                const arkuszId = biezacyArkuszM.id;
                zmienUklad(
                  (p) => ({
                    ...p,
                    zmieniono: new Date().toISOString(),
                    arkusze: p.arkusze.map((a) =>
                      a.id !== arkuszId
                        ? a
                        : {
                            ...a,
                            nazwa: tekst,
                            ustawienia: {
                              ...a.ustawienia,
                              tytul: a.ustawienia.tytul
                                ? { ...a.ustawienia.tytul, tekst }
                                : pakiet?.nowaKartka.ustawienia.tytul
                                  ? { ...pakiet.nowaKartka.ustawienia.tytul, tekst }
                                  : {
                                      tekst,
                                      polozenie: 'lewo' as const,
                                      styl: {
                                        czcionka: 'tytul',
                                        rozmiar: 11,
                                        waga: 'pogrubiona' as const,
                                      },
                                      odstep: 4,
                                    },
                            },
                          },
                    ),
                  }),
                  `tytul-arkusza:${arkuszId}`,
                );
              }}
            />
            {bladUkladu && (
              <p role="alert" className="blad-pola">
                {bladUkladu}
              </p>
            )}
          </div>
        )}
        <p className="mausritter-ui2-podpowiedz-arkusz">{t('mausritter.podpowiedzArkusz')}</p>
      </div>
    </PanelSekcji>
  ) : null;
  return { arkuszDruku, aktywnaKartkaM, zamknijWyborStartu, wybierzGotowyUklad, nowaKartka, panel };
}
