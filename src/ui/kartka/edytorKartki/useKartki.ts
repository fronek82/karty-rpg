import type { Jezyk } from '../../../i18n';
import type { Projekt } from '../../../model/projekt';
import { useDeferredValue, useMemo } from 'react';
import { czyProjektRewersowy } from '../../../dane/baza';
import { czyDwustronnyWlaczony } from '../../../dane/rewers';
import { zbudujArkusz, zSzarymiObrazami } from '../../../druk/arkusz';
import { zbudujStronyRewersow } from '../../../druk/dwustronny';
import type { WyrenderowanaKarta } from '../../../silnik/karta';
import type { Arkusz } from '../../../model/arkusz';
import { type Karta, type Rewers, type Talia } from '../../../model/szablon';
import type { Ostrzezenie } from '../../../silnik/karta';
import type { Scena } from '../../../silnik/scena';
import { scenaDoSvg } from '../../../silnik/svg';
import { talieBezPominietych } from '../../../druk/pominieteKarty';
import { type Kalibracja } from '../../kalibracja';
import { geometria } from '../geometria';
import { type Kartka } from '../edytorKartki/wspolne';
import type { ZasobyPakietu } from '../../zasoby';

/** Budowa kartek: arkusze z kartami, SVG stron i tyłów (ta sama scena co w PDF), z pamięcią kart i kartek. */
export function useKartki(w: {
  bezRewersow: boolean;
  druk: boolean;
  jezykUi: Jezyk;
  kalibracja: Kalibracja;
  pamiecKart: WeakMap<Karta, { scena: Scena; ostrzezenia: Ostrzezenie[] }> | undefined;
  pamiecKartek: Map<
    string,
    {
      arkusz: Arkusz;
      talia: Talia;
      rewersy: readonly Rewers[] | undefined;
      zasoby: unknown;
      jezyk: string;
      kalibracja: Kalibracja;
      k: Kartka;
    }
  >;
  pamiecKontynuacji: { dopisek: string; sceny: WeakMap<Karta, WyrenderowanaKarta[]> } | undefined;
  pominieteKarty: ReadonlySet<string>;
  projekt: Projekt;
  zasoby: ZasobyPakietu | undefined;
}) {
  const {
    bezRewersow,
    druk,
    jezykUi,
    kalibracja,
    pamiecKart,
    pamiecKartek,
    pamiecKontynuacji,
    pominieteKarty,
    projekt,
    zasoby,
  } = w;
  const arkusze = useDeferredValue(projekt.arkusze);
  const talie = useDeferredValue(projekt.talie);
  const talieDoDruku = useMemo(
    () => (druk ? talieBezPominietych(talie, pominieteKarty) : talie),
    [druk, pominieteKarty, talie],
  );
  const rewersy = useDeferredValue(projekt.rewersy);
  const projektRewersowy = czyProjektRewersowy(projekt);
  const pierwszySzablonId = projekt.szablony[0]?.id;
  const kartki = useMemo((): Kartka[] => {
    if (!zasoby || !pamiecKart) return [];
    const rewersyMapa = new Map((rewersy ?? []).map((r) => [r.id, r] as const));
    return arkusze.map((arkusz) => {
      const talia = talieDoDruku.find((x) => x.id === arkusz.taliaId)!;
      // Gry z kartami jednostronnymi: bez stron rewersów, nawet gdy dane mają przypisania.
      const dwustronny =
        !bezRewersow && czyDwustronnyWlaczony(arkusz, talia, zasoby.szablony, rewersyMapa);
      const z = pamiecKartek.get(arkusz.id);
      if (
        z &&
        z.arkusz === arkusz &&
        z.talia === talia &&
        (!dwustronny || z.rewersy === rewersy) &&
        Boolean(z.k.svgRewersow) === dwustronny &&
        z.zasoby === zasoby &&
        z.jezyk === jezykUi &&
        z.kalibracja === kalibracja
      )
        return z.k;
      let k: Kartka;
      try {
        const ctxArkusza = {
          czcionki: zasoby.czcionki,
          szablony: zasoby.szablony,
          obraz: (id: string) => zasoby.obrazy.get(id)?.info,
          ...(zasoby.elementy ? { elementy: zasoby.elementy } : {}),
          pamiecKart,
          kalibracja,
          ...(pamiecKontynuacji
            ? {
                dopisekKontynuacji: pamiecKontynuacji.dopisek,
                pamiecKontynuacji: pamiecKontynuacji.sceny,
              }
            : {}),
        };
        const taliaDoBudowy =
          projektRewersowy && talia.karty.length === 0 && pierwszySzablonId
            ? {
                ...talia,
                karty: [
                  {
                    id: '__podglad-rewersu__',
                    szablonId: pierwszySzablonId,
                    dane: {},
                    ilosc: 1,
                  },
                ],
              }
            : talia;
        const wynik = zbudujArkusz(arkusz, taliaDoBudowy, ctxArkusza);
        let svgRewersow: string[] | undefined;
        let pusteRewersy: boolean[] | undefined;
        if (dwustronny) {
          const wRev = zbudujStronyRewersow(arkusz, taliaDoBudowy, wynik, {
            ...ctxArkusza,
            rewersy: rewersyMapa,
          });
          if (wRev.ostrzezenia.length > 0) wynik.ostrzezenia.push(...wRev.ostrzezenia);
          svgRewersow = wRev.strony.map((s, i) =>
            scenaDoSvg(arkusz.ustawienia.czarnoBialy ? zSzarymiObrazami(s) : s, {
              adresObrazu: (id) => zasoby.obrazy.get(id)?.adres,
              przedrostekId: `${arkusz.id}-r${i}-`,
              atrybuty: { 'aria-hidden': 'true', class: 'svg-strony' },
            }),
          );
          pusteRewersy = wRev.puste;
        }
        k = {
          arkusz,
          talia,
          wynik,
          ...(geometria(wynik) ? { geometria: geometria(wynik)! } : {}),
          svg: wynik.strony.map((s, i) =>
            scenaDoSvg(arkusz.ustawienia.czarnoBialy ? zSzarymiObrazami(s) : s, {
              adresObrazu: (id) => zasoby.obrazy.get(id)?.adres,
              przedrostekId: `${arkusz.id}-s${i}-`,
              atrybuty: { 'aria-hidden': 'true', class: 'svg-strony' },
            }),
          ),
          ...(svgRewersow ? { svgRewersow } : {}),
          ...(pusteRewersy ? { pusteRewersy } : {}),
        };
      } catch (e) {
        k = { arkusz, talia, svg: [], blad: e instanceof Error ? e.message : String(e) };
      }
      pamiecKartek.set(arkusz.id, {
        arkusz,
        talia,
        rewersy,
        zasoby,
        jezyk: jezykUi,
        kalibracja,
        k,
      });
      return k;
    });
  }, [
    arkusze,
    talieDoDruku,
    rewersy,
    projektRewersowy,
    pierwszySzablonId,
    bezRewersow,
    zasoby,
    pamiecKart,
    pamiecKartek,
    pamiecKontynuacji,
    jezykUi,
    kalibracja,
  ]);
  return { kartki };
}
