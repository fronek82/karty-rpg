import { czyDwustronnyWlaczony } from '../../../dane/rewers';
import { nazwaKarty } from '../../../dane/szablon';
import { kartyZUcietymTekstem } from '../../../druk/ucietyTekst';
import {
  indeksyKartekWZakresie,
  normalizujZakresArkuszy,
  stronyZZakresu,
  type ZakresArkuszy,
} from '../../../druk/zakresArkuszy';
import { t, tn } from '../../../i18n';
import type { Arkusz } from '../../../model/arkusz';
import type { Projekt } from '../../../model/projekt';
import { czyPrzerwano, pdfWWatku } from '../../pdfWWatku';
import { liczbaKopii, talieBezPominietych } from '../../../druk/pominieteKarty';
import { type Kalibracja } from '../../kalibracja';
import { obrazyScen, scenyKart, scenyStron, spakuj, type FormatObrazu } from '../../eksportObrazow';
import type { ZadaniePdf } from '../../../druk/budowaPdf';
import { nazwaPliku, zapiszPlik } from '../../pliki';
import { niezgodnosciDruku } from '../../zgodnoscTylu';
import { type Kartka } from '../edytorKartki/wspolne';
import type { DecyzjaUcietegoTekstu } from '../OknoUcietegoTekstu';
import type { ZasobyPakietu } from '../../zasoby';
import type { Dispatch, RefObject, SetStateAction } from 'react';

/** Pobieranie z ekranu Druk: PDF (w wątku), wydruki testowe i obrazy stron lub kart. */
export function useEksportDruku(w: {
  bezRewersow: boolean;
  druk: boolean;
  kalibracja: Kalibracja;
  kalibracjaRewersu: Kalibracja;
  kartki: Kartka[];
  lacznaLiczbaArkuszy: number;
  pominieteKarty: ReadonlySet<string>;
  projekt: Projekt;
  przerwaniePdf: RefObject<AbortController | undefined>;
  pytajUcietyTekst: (nazwyKart: string[]) => Promise<DecyzjaUcietegoTekstu>;
  pytajZgodnosc: (opis: string, pary: string[], tak: string) => Promise<boolean>;
  trwaPdf: RefObject<boolean>;
  ustawStatusPdf: Dispatch<SetStateAction<string>>;
  warstwaTekstowaPdf: boolean;
  zakresArkuszy?: ZakresArkuszy;
  zasoby: ZasobyPakietu | undefined;
}) {
  const {
    bezRewersow,
    druk,
    kalibracja,
    kalibracjaRewersu,
    kartki,
    lacznaLiczbaArkuszy,
    pominieteKarty,
    projekt,
    przerwaniePdf,
    pytajUcietyTekst,
    pytajZgodnosc,
    trwaPdf,
    ustawStatusPdf,
    warstwaTekstowaPdf,
    zakresArkuszy,
    zasoby,
  } = w;
  const zadaniePdf = (z: NonNullable<typeof zasoby>, dodatki: Partial<ZadaniePdf> = {}) => {
    const taliePdf = druk ? talieBezPominietych(projekt.talie, pominieteKarty) : projekt.talie;
    return {
      tytul: projekt.nazwa,
      dopisekKontynuacji: t('kartka.ciagDalszy'),
      arkusze: projekt.arkusze,
      talie: taliePdf,
      szablony: [...z.szablony.values()],
      ...(projekt.rewersy?.length ? { rewersy: projekt.rewersy } : {}),
      czcionki: z.plikiCzcionek,
      ...(z.elementy ? { elementy: [...z.elementy] } : {}),
      role: z.role,
      ...(z.zapasowa !== undefined ? { zapasowa: z.zapasowa } : {}),
      obrazy: [...z.obrazy].map(([id, o]) => ({
        id,
        info: o.info,
        dane: o.dane,
        format: o.format,
      })),
      // Kalibracja przesuwa wydruk PDF. Margines znaczników uwzględnia ją także w podglądzie.
      ...(kalibracja.x || kalibracja.y ? { przesuniecie: kalibracja } : {}),
      ...(kalibracjaRewersu.x || kalibracjaRewersu.y
        ? { przesuniecieRewersu: kalibracjaRewersu }
        : {}),
      ...(warstwaTekstowaPdf ? { warstwaTekstowa: true } : {}),
      ...dodatki,
    };
  };
  /** Liczba kart w strefie przycięcia (formaty zdjęciowe) – ostrzeżenie przy eksporcie. */
  const wStrefie = () =>
    kartki.reduce(
      (n, k) =>
        n +
        (k.wynik?.ostrzezenia.filter((o) => o.komunikat === 'karta-w-strefie-przyciecia').length ??
          0),
      0,
    );
  const zStrefa = (tekst: string) => {
    const n = wStrefie();
    return n > 0 ? `${tekst} ${t('pobierz.ostrzezenieStrefy', { liczba: n })}` : tekst;
  };

  /** Dopisek o obrazach, których nie dało się osadzić w PDF (np. uszkodzone pliki). */
  const zPominietymi = (tekst: string, pominiete: readonly string[]) =>
    pominiete.length > 0
      ? `${tekst} ${t('pobierz.pominieteObrazy', { liczba: pominiete.length, lista: pominiete.join(', ') })}`
      : tekst;
  /**
   * Jedno generowanie PDF naraz; zamknięcie ekranu przerywa budowę (worker jest zatrzymywany),
   * a przerwany wynik nie jest pobierany.
   */
  const generujPdf = async (praca: (sygnal: AbortSignal) => Promise<string>) => {
    const sygnal = przerwaniePdf.current?.signal;
    if (trwaPdf.current || !sygnal) return;
    trwaPdf.current = true;
    ustawStatusPdf(t('arkusze.generowanie'));
    try {
      const status = await praca(sygnal);
      if (!sygnal.aborted) ustawStatusPdf(status);
    } catch (e) {
      if (czyPrzerwano(e) || sygnal.aborted) return;
      ustawStatusPdf(
        t('kartka.bladPdf', { szczegoly: e instanceof Error ? e.message : String(e) }),
      );
    } finally {
      trwaPdf.current = false;
    }
  };

  /** Zbiera nazwy kart w druku (z kartek przecinających zakres), dla których silnik zgłosił ucięty tekst (`tekst-nie-miesci-sie`). */
  const nazwyKartZUcietymTekstem = (zakres?: ZakresArkuszy): string[] => {
    const liczbyStron = kartki.map((k) => k.wynik?.strony.length ?? k.svg.length);
    const indeksy = indeksyKartekWZakresie(liczbyStron, zakres);
    const lista = kartyZUcietymTekstem(indeksy.map((i) => kartki[i]?.wynik));
    if (lista.length === 0) return [];
    const kartyMapa = new Map(
      projekt.talie.flatMap((tl) => tl.karty.map((k) => [k.id, k] as const)),
    );
    return lista.map(({ kartaId, tyl }) => {
      const k = kartyMapa.get(kartaId);
      const sz = k ? zasoby?.szablony.get(k.szablonId) : undefined;
      const nazwa = (k ? nazwaKarty(k.dane, sz).trim() : '') || sz?.nazwa || t('karty.bezNazwy');
      return tyl ? t('druk.ucietyTekst.tyl', { nazwa }) : nazwa;
    });
  };

  /** Pyta o ucięty tekst przed eksportem; zwraca `true`, gdy wolno kontynuować eksport. */
  const sprawdzUcietyTekst = async (zakres?: ZakresArkuszy): Promise<boolean> => {
    const nazwy = nazwyKartZUcietymTekstem(zakres);
    if (nazwy.length === 0) return true;
    const decyzja = await pytajUcietyTekst(nazwy);
    if (decyzja === 'pokaz') {
      window.location.hash = `#/projekt/${encodeURIComponent(projekt.id)}/karty/problemy`;
      return false;
    }
    return decyzja === 'drukuj';
  };

  const pobierzPdf = async () => {
    if (!zasoby || trwaPdf.current) return;
    const projektPdf = druk
      ? { ...projekt, talie: talieBezPominietych(projekt.talie, pominieteKarty) }
      : projekt;
    // Wszystkie karty odznaczone w kroku Druk – nie generujemy pustego PDF.
    if (druk && pominieteKarty.size > 0 && liczbaKopii(projektPdf.talie) === 0) {
      ustawStatusPdf(t('pobierz.brakKartDoDruku'));
      return;
    }
    const normZakres = zakresArkuszy
      ? normalizujZakresArkuszy(zakresArkuszy, lacznaLiczbaArkuszy)
      : undefined;
    if (zakresArkuszy && !normZakres) {
      ustawStatusPdf(t('pobierz.nicDoEksportu'));
      return;
    }
    if (!(await sprawdzUcietyTekst(normZakres))) return;
    // Druk dwustronny z niezgodnymi rozmiarami przodu i tyłu – wyraźne pytanie przed generowaniem.
    const rewersyMapa = new Map((projekt.rewersy ?? []).map((r) => [r.id, r] as const));
    const niezgodne = bezRewersow
      ? []
      : [
          ...new Set(
            projektPdf.arkusze.flatMap((a) =>
              czyDwustronnyWlaczony(
                a,
                projektPdf.talie.find((x) => x.id === a.taliaId),
                zasoby.szablony,
                rewersyMapa,
              )
                ? niezgodnosciDruku(projektPdf, a.taliaId)
                : [],
            ),
          ),
        ];
    if (!(await pytajZgodnosc(t('zgodnosc.druk'), niezgodne, t('zgodnosc.generujMimo')))) return;
    await generujPdf(async (sygnal) => {
      const { bajty, pominieteObrazy } = await pdfWWatku(
        zadaniePdf(zasoby, normZakres ? { zakresArkuszy: normZakres } : {}),
        sygnal,
      );
      const bazaNazwy = normZakres
        ? `${projekt.nazwa}-${t('pobierz.plikArkusze', { od: normZakres.od, do: normZakres.do })}`
        : projekt.nazwa;
      zapiszPlik(bajty, 'application/pdf', nazwaPliku(bazaNazwy, '.pdf'));
      const gotowyTekst = normZakres
        ? tn('arkusze.pdfGotowyZakres', normZakres.do - normZakres.od + 1)
        : t('arkusze.pdfGotowy');
      return zPominietymi(zStrefa(gotowyTekst), pominieteObrazy);
    });
  };

  const wydrukTestowy = async (arkusz: Arkusz) => {
    if (!zasoby) return;
    await generujPdf(async (sygnal) => {
      const { bajty } = await pdfWWatku(zadaniePdf(zasoby, { testowy: arkusz.id }), sygnal);
      zapiszPlik(
        bajty,
        'application/pdf',
        nazwaPliku(`${arkusz.nazwa}-${t('pobierz.plikTestowy')}`, '.pdf'),
      );
      return t('pobierz.wydrukTestowyGotowy');
    });
  };

  const wydrukTestowyDwustronny = async (arkusz: Arkusz) => {
    if (!zasoby) return;
    await generujPdf(async (sygnal) => {
      const { bajty } = await pdfWWatku(
        zadaniePdf(zasoby, {
          testowyDwustronny: arkusz.id,
          etykietyTestowe: { przod: t('dwustronny.testPrzod'), tyl: t('dwustronny.testTyl') },
        }),
        sygnal,
      );
      zapiszPlik(
        bajty,
        'application/pdf',
        nazwaPliku(`${arkusz.nazwa}-${t('dwustronny.plikProbny')}`, '.pdf'),
      );
      return t('dwustronny.probnyGotowy');
    });
  };

  const pobierzObrazy = async (rodzaj: 'strony' | 'karty', format: FormatObrazu) => {
    if (!zasoby) return;
    if (
      rodzaj === 'strony' &&
      druk &&
      pominieteKarty.size > 0 &&
      liczbaKopii(talieBezPominietych(projekt.talie, pominieteKarty)) === 0
    ) {
      ustawStatusPdf(t('pobierz.brakKartDoDruku'));
      return;
    }
    const postep = (gotowe: number, razem: number) =>
      ustawStatusPdf(t('pobierz.rasteryzacja', { gotowe, razem }));
    try {
      const wszystkieSceny =
        rodzaj === 'strony' ? scenyStron(kartki, format) : scenyKart(kartki, zasoby, format);
      const normZakres =
        rodzaj === 'strony' && zakresArkuszy
          ? normalizujZakresArkuszy(zakresArkuszy, wszystkieSceny.length)
          : undefined;
      const sceny =
        rodzaj === 'strony' && zakresArkuszy
          ? stronyZZakresu(wszystkieSceny, zakresArkuszy, 1)
          : wszystkieSceny;
      if (sceny.length === 0) {
        ustawStatusPdf(t('pobierz.nicDoEksportu'));
        return;
      }
      if (rodzaj === 'strony' && !(await sprawdzUcietyTekst(normZakres))) return;
      postep(0, 1);
      const pliki = await obrazyScen(sceny, zasoby.obrazy, format, postep);
      const dopisekZakresu = normZakres
        ? `-${t('pobierz.plikArkusze', { od: normZakres.od, do: normZakres.do })}`
        : '';
      const wynik = spakuj(
        pliki,
        nazwaPliku(
          `${projekt.nazwa}-${t(rodzaj === 'strony' ? 'pobierz.plikStrony' : 'pobierz.plikKarty')}${dopisekZakresu}`,
          '.zip',
        ),
      );
      zapiszPlik(wynik.bajty, wynik.typ, wynik.nazwa);
      const gotoweTekst = normZakres
        ? tn('pobierz.obrazyGotoweZakres', normZakres.do - normZakres.od + 1)
        : t('pobierz.obrazyGotowe');
      ustawStatusPdf(zStrefa(gotoweTekst));
    } catch (e) {
      ustawStatusPdf(
        t('pobierz.bladObrazow', { szczegoly: e instanceof Error ? e.message : String(e) }),
      );
    }
  };
  return { pobierzPdf, wydrukTestowy, wydrukTestowyDwustronny, pobierzObrazy };
}
