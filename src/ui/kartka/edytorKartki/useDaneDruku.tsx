import type { ZasobyPakietu } from '../../zasoby';
import { czyMieszane, liczbaStronKartki } from '../../../dane/kartka';
import { nazwaKarty } from '../../../dane/szablon';
import {
  obliczPodsumowanieDruku,
  type DaneArkuszaDoPodsumowania,
} from '../../../druk/podsumowanieDruku';
import { normalizujZakresArkuszy, type ZakresArkuszy } from '../../../druk/zakresArkuszy';
import { t } from '../../../i18n';
import type { Arkusz } from '../../../model/arkusz';
import type { Projekt } from '../../../model/projekt';
import { type GrupaPaskaBocznego } from '../../ui2/PasekBoczny';
import { type Kartka } from '../edytorKartki/wspolne';
import type { Dispatch, RefObject, SetStateAction } from 'react';

/** Dane ekranu Druk (UI2 R12): karty w druku, podsumowanie, liczba stron i przewijanie do strony. */
export function useDaneDruku(w: {
  aktualneKartki: Kartka[];
  arkuszDruku: Arkusz | undefined;
  bezRewersow: boolean;
  druk: boolean;
  kartkiRef: RefObject<HTMLDivElement | null>;
  pokazDruku: 'przody' | 'tyly' | 'oba';
  pominieteKarty: ReadonlySet<string>;
  projekt: Projekt;
  ustawAktywnaStronaDruku: Dispatch<SetStateAction<number>>;
  ustawPominieteKarty: Dispatch<SetStateAction<ReadonlySet<string>>>;
  zakresArkuszy?: ZakresArkuszy;
  zasoby: ZasobyPakietu | undefined;
}) {
  const {
    aktualneKartki,
    arkuszDruku,
    bezRewersow,
    druk,
    kartkiRef,
    pokazDruku,
    pominieteKarty,
    projekt,
    ustawAktywnaStronaDruku,
    ustawPominieteKarty,
    zakresArkuszy,
    zasoby,
  } = w;
  // Dane ekranu Druk UI2 (R12): lista kart do druku, podsumowanie i nawigacja stron.
  const aktywnaKartkaD =
    aktualneKartki.find((k) => k.arkusz.id === arkuszDruku?.id) ?? aktualneKartki[0];
  const dwustronnyAktywny = druk && !bezRewersow && Boolean(aktywnaKartkaD?.svgRewersow?.length);
  const efektywnyPokaz: 'przody' | 'tyly' | 'oba' = dwustronnyAktywny ? pokazDruku : 'przody';
  const taliaDruku = arkuszDruku
    ? projekt.talie.find((x) => x.id === arkuszDruku.taliaId)
    : projekt.talie[0];
  const kartyWDruku = taliaDruku?.karty ?? [];
  const sumaKopiiWDruku = kartyWDruku.reduce(
    (acc, k) => (pominieteKarty.has(k.id) ? acc : acc + k.ilosc),
    0,
  );
  const przelaczKarteWDruku = (idKarty: string) => {
    ustawPominieteKarty((pop) => {
      const nowy = new Set(pop);
      if (nowy.has(idKarty)) nowy.delete(idKarty);
      else nowy.add(idKarty);
      return nowy;
    });
  };
  const grupyDruku: GrupaPaskaBocznego[] = druk
    ? [
        {
          id: 'karty-w-druku',
          pozycje: kartyWDruku.map((k) => {
            const sz = zasoby?.szablony.get(k.szablonId);
            const etykieta = nazwaKarty(k.dane, sz).trim() || sz?.nazwa || t('karty.bezNazwy');
            const wlaczona = !pominieteKarty.has(k.id);
            return {
              id: k.id,
              nazwa: etykieta,
              odznaka: `×${k.ilosc}`,
              podpowiedz: `×${k.ilosc}`,
              aktywna: wlaczona,
              ikona: (
                <span
                  className="druk-ui2-check"
                  data-zaznaczone={wlaczona ? '1' : '0'}
                  aria-hidden="true"
                >
                  {wlaczona ? '✓' : ''}
                </span>
              ),
              onKlik: () => przelaczKarteWDruku(k.id),
            };
          }),
        },
      ]
    : [];
  const wynikDrukuAktywny = aktywnaKartkaD?.wynik;
  const mieszaneDruku = aktywnaKartkaD ? czyMieszane(aktywnaKartkaD.arkusz) : false;
  const liczbaStronDruku = Math.max(
    1,
    aktywnaKartkaD
      ? mieszaneDruku ||
        aktywnaKartkaD.arkusz.ustawienia.drukarnia?.wlaczony ||
        pominieteKarty.size > 0
        ? (wynikDrukuAktywny?.strony.length ?? aktywnaKartkaD.svg.length)
        : Math.max(liczbaStronKartki(projekt, aktywnaKartkaD.arkusz.id), aktywnaKartkaD.svg.length)
      : 1,
  );

  // Podsumowanie druku po wszystkich arkuszach w druku (z aktualną liczbą kopii i formatami papieru).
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
  const podsumowanie = obliczPodsumowanieDruku(daneDoPodsumowania);
  const formatyTekst = podsumowanie.formaty.join(', ') || 'A4';
  const czesciPodsumowania = [
    t('druk.podsumowanie', {
      karty: podsumowanie.liczbaKart,
      arkusze: podsumowanie.liczbaArkuszy,
      format: formatyTekst,
    }),
  ];
  if (podsumowanie.dwustronny) {
    czesciPodsumowania.push(t('druk.podsumowanieStrony', { strony: podsumowanie.liczbaStronPdf }));
  }
  if (podsumowanie.naStrone && podsumowanie.naStrone > 0) {
    czesciPodsumowania.push(t('druk.podsumowanieNaStrone', { naStrone: podsumowanie.naStrone }));
  }
  const normZakres = zakresArkuszy
    ? normalizujZakresArkuszy(zakresArkuszy, podsumowanie.liczbaArkuszy)
    : undefined;
  if (normZakres) {
    czesciPodsumowania.push(t('druk.podsumowanieZakres', { od: normZakres.od, do: normZakres.do }));
  }
  const tekstPodsumowaniaDruku = czesciPodsumowania.join(' ');
  const przewinDoStronyDruku = (nr: number) => {
    ustawAktywnaStronaDruku(nr);
    const selektor = aktywnaKartkaD
      ? `.kartka[data-kartka="${CSS.escape(aktywnaKartkaD.arkusz.id)}"] .strona-opakowanie`
      : '.strona-opakowanie';
    const el = kartkiRef.current?.querySelectorAll<HTMLElement>(selektor)[nr];
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  return {
    dwustronnyAktywny,
    efektywnyPokaz,
    kartyWDruku,
    sumaKopiiWDruku,
    grupyDruku,
    liczbaStronDruku,
    tekstPodsumowaniaDruku,
    przewinDoStronyDruku,
  };
}
