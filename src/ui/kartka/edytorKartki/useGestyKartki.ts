import type { Dispatch, SetStateAction } from 'react';
import type { ZasobyPakietu } from '../../zasoby';
import { useEffect, useRef } from 'react';
import {
  czyMieszane,
  kartyWObszarze,
  przeniesWKolejnosci,
  przesunKarty,
  ustawKolejnosc,
  type KartaNaKartce,
  type KontekstKartki,
  type Polozenie,
} from '../../../dane/kartka';
import { kolejnoscWidoczna } from '../../../druk/arkusz';
import { t } from '../../../i18n';
import type { Projekt } from '../../../model/projekt';
import { celKolejnosci, slotPodPunktem, type Geometria } from '../geometria';
import { skalaZKolka, zmienObrazKarty } from '../obrazKarty';
import { kolejnePowiekszenie } from '../powiekszenie';
import { zaokraglij } from '../../../model/geometria';
import {
  PROG_KOLKA_POWIEKSZENIA,
  PROG_RUCHU,
  PRZYTRZYMANIE_MS,
  poleObrazu,
  type Gest,
  type Kartka,
  type Zaznaczenie,
} from '../edytorKartki/wspolne';
import type { RefObject } from 'react';

/** Gesty myszy i dotyku na kartkach: zaznaczanie, przeciąganie kart i obrazów, kolejność, kółko z Ctrl. */
export function useGestyKartki(w: {
  ustawGest: Dispatch<SetStateAction<Gest | undefined>>;
  aktywne: Zaznaczenie;
  druk: boolean;
  gestRef: RefObject<Gest | undefined>;
  kartki: Kartka[];
  kartkiRef: RefObject<HTMLDivElement | null>;
  kartyNaKartkach: Map<string, KartaNaKartce[]>;
  kontekst: (arkuszId: string) => KontekstKartki | undefined;
  powiekszenieRef: RefObject<number>;
  projekt: Projekt;
  ustawMenu: (dane: ({ arkuszId: string } & Polozenie) | undefined) => void;
  ustawToast: (x: { tekst: string; cofnij?: boolean } | undefined, zmian?: number) => void;
  ustawZazn: (z: Zaznaczenie) => void;
  zasoby: ZasobyPakietu | undefined;
  zaznaczoneKarty: KartaNaKartce[];
  zmien: (f: (p: Projekt) => Projekt, opcje?: { klucz?: string }) => void;
  zmienPowiekszenie: (nowe: number, punkt?: { clientX: number; clientY: number }) => void;
}) {
  const {
    aktywne,
    druk,
    gestRef,
    kartki,
    kartkiRef,
    kartyNaKartkach,
    kontekst,
    powiekszenieRef,
    projekt,
    ustawMenu,
    ustawToast,
    ustawZazn,
    zasoby,
    zaznaczoneKarty,
    zmien,
    zmienPowiekszenie,
    ustawGest,
  } = w;
  // --- Gesty myszy (delegacja zdarzeń na warstwach stron).
  const stronaPod = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('.strona-kartki[data-strona]');
    if (!el || el.dataset.strona === undefined) return undefined;
    return { el, arkuszId: el.dataset.arkusz!, strona: Number(el.dataset.strona) };
  };
  const mmNaStronie = (el: HTMLElement, g: Geometria, x: number, y: number) => {
    const r = el.getBoundingClientRect();
    return { x: ((x - r.left) / r.width) * g.szer, y: ((y - r.top) / r.height) * g.wys };
  };

  // Aktywne nasłuchy gestu na window – zdejmowane także przy odmontowaniu edytora.
  const nasluchy = useRef<
    { ruch: (e: PointerEvent) => void; koniec: () => void; anuluj: () => void } | undefined
  >(undefined);
  useEffect(
    () => () => {
      const n = nasluchy.current;
      if (!n) return;
      window.removeEventListener('pointermove', n.ruch);
      window.removeEventListener('pointerup', n.koniec);
      window.removeEventListener('pointercancel', n.anuluj);
    },
    [],
  );

  const ustawGestOba = (g: Gest | undefined) => {
    gestRef.current = g;
    ustawGest(g);
  };

  const ruchGestu = (e: PointerEvent) => {
    const g = gestRef.current;
    if (!g) return;
    if (g.rodzaj === 'obraz') {
      const dx = (e.clientX - g.x0) * g.mmNaPx;
      const dy = (e.clientY - g.y0) * g.mmNaPx;
      if (Math.abs(dx) + Math.abs(dy) < 0.05) return;
      gestRef.current = { ...g, x0: e.clientX, y0: e.clientY };
      zmien(
        (p) =>
          zmienObrazKarty(p, g.taliaId, g.kartaId, g.poleId, (u) => ({
            ...u,
            przesuniecie: {
              x: zaokraglij((u.przesuniecie?.x ?? 0) + dx),
              y: zaokraglij((u.przesuniecie?.y ?? 0) + dy),
            },
          })),
        { klucz: `obraz:${g.kartaId}:przesun` },
      );
      return;
    }
    const przesuniety = Math.hypot(e.clientX - g.x0, e.clientY - g.y0) > PROG_RUCHU;
    if ((g.rodzaj === 'karty' || g.rodzaj === 'kolejnosc') && g.dotyk && !g.ruch) {
      // Dotyk: ruch przed przytrzymaniem przewija stronę (karta ma touch-action: none).
      if (g.dotyk.przewijanie || (przesuniety && e.timeStamp - g.dotyk.t0 < PRZYTRZYMANIE_MS)) {
        window.scrollBy(g.dotyk.x - e.clientX, g.dotyk.y - e.clientY);
        gestRef.current = {
          ...g,
          dotyk: { ...g.dotyk, x: e.clientX, y: e.clientY, przewijanie: true },
        };
        return;
      }
    }
    if (g.rodzaj === 'obszar' && g.dotyk && przesuniety) {
      // Dotyk na pustym miejscu przewija stronę (przeglądarka) – bez zaznaczania prostokątem.
      zakonczGest(true);
      return;
    }
    const ruch = g.ruch || przesuniety;
    const k = kartki.find((x) => x.arkusz.id === g.arkuszId);
    const s = stronaPod(e.clientX, e.clientY);
    if (g.rodzaj === 'kolejnosc') {
      const m = k?.wynik?.mieszane;
      if (!ruch || !k?.geometria || !m) return ustawGestOba({ ...g, ruch });
      if (!s || s.arkuszId !== g.arkuszId) {
        const { cel: _c, ...bez } = g;
        void _c;
        return ustawGestOba({ ...bez, ruch });
      }
      const pt = mmNaStronie(s.el, k.geometria, e.clientX, e.clientY);
      return ustawGestOba({ ...g, ruch, cel: celKolejnosci(m, g.ids, s.strona, pt) });
    }
    if (g.rodzaj === 'karty') {
      if (!ruch || !k?.geometria) return ustawGestOba({ ...g, ruch });
      if (!s || s.arkuszId !== g.arkuszId) return ustawGestOba({ ...g, ruch, blad: 'poza-siatka' });
      const pt = mmNaStronie(s.el, k.geometria, e.clientX, e.clientY);
      const slot = slotPodPunktem(k.geometria, s.strona, pt.x, pt.y, true)!;
      const o = {
        strona: s.strona - g.stronaStart,
        kolumna: slot.kolumna - g.slotStart.kolumna,
        rzad: slot.rzad - g.slotStart.rzad,
      };
      const ctx = kontekst(g.arkuszId);
      const w = ctx && przesunKarty(projekt, g.arkuszId, g.ids, o, ctx);
      const blad = !w ? 'poza-siatka' : 'blad' in w ? w.blad : undefined;
      ustawGestOba({ ...g, ruch, o, ...(blad ? { blad } : { blad: undefined }) });
    } else {
      if (!k?.geometria) return;
      let koniec = g.koniec;
      if (s && s.arkuszId === g.arkuszId && s.strona === g.strona) {
        const pt = mmNaStronie(s.el, k.geometria, e.clientX, e.clientY);
        koniec = slotPodPunktem(k.geometria, g.strona, pt.x, pt.y, true);
      }
      ustawGestOba({ ...g, ruch, ...(koniec ? { koniec } : {}) });
    }
  };

  /** Zdejmuje nasłuchy gestu; `przerwij` – bez skutków (np. pointercancel, odmontowanie). */
  const zakonczGest = (przerwij = false) => {
    const n = nasluchy.current;
    if (n) {
      window.removeEventListener('pointermove', n.ruch);
      window.removeEventListener('pointerup', n.koniec);
      window.removeEventListener('pointercancel', n.anuluj);
      nasluchy.current = undefined;
    }
    if (przerwij) ustawGestOba(undefined);
  };

  const koniecGestu = () => {
    zakonczGest();
    const g = gestRef.current;
    ustawGestOba(undefined);
    if (!g || g.rodzaj === 'obraz') return;
    if (g.rodzaj === 'kolejnosc') {
      const m = kartki.find((x) => x.arkusz.id === g.arkuszId)?.wynik?.mieszane;
      const arkuszG = projekt.arkusze.find((a) => a.id === g.arkuszId);
      if (g.ruch && g.cel && m && arkuszG) {
        const lista = kolejnoscWidoczna(m);
        const nowa = przeniesWKolejnosci(lista, g.ids, g.cel.przedId);
        if (nowa.join() !== lista.join()) {
          // Pierwsze przeciągnięcie przy „od największych” przełącza na kolejność własną.
          const przelacza = arkuszG.ustawienia.mieszane?.kolejnosc !== 'wlasna';
          zmien((p) => ustawKolejnosc(p, g.arkuszId, nowa));
          if (przelacza) ustawToast({ tekst: t('mieszane.przelaczono'), cofnij: true });
        }
      } else if (!g.ruch && g.ids.length > 1) {
        ustawZazn({ rodzaj: 'karty', arkuszId: g.arkuszId, ids: [g.klik] });
      }
      return;
    }
    if (g.rodzaj === 'karty') {
      if (g.ruch && g.o && !g.blad && (g.o.strona || g.o.kolumna || g.o.rzad)) {
        const ctx = kontekst(g.arkuszId);
        if (ctx) {
          zmien((p) => {
            const x = przesunKarty(p, g.arkuszId, g.ids, g.o!, ctx);
            return 'projekt' in x ? x.projekt : p;
          });
        }
      } else if (!g.ruch && g.ids.length > 1) {
        ustawZazn({ rodzaj: 'karty', arkuszId: g.arkuszId, ids: [g.klik] });
      }
      return;
    }
    if (!g.ruch) {
      // Klik w pusty slot – menu typu karty; obok siatki – odznaczenie.
      ustawZazn(undefined);
      if (g.slot) ustawMenu({ arkuszId: g.arkuszId, strona: g.strona, ...g.slot });
      return;
    }
    if (g.start && g.koniec) {
      const ids = kartyWObszarze(
        kartyNaKartkach.get(g.arkuszId) ?? [],
        g.strona,
        g.start,
        g.koniec,
      );
      const poprzednie =
        g.shift && aktywne?.rodzaj === 'karty' && aktywne.arkuszId === g.arkuszId
          ? aktywne.ids
          : [];
      const wszystkie = [...new Set([...poprzednie, ...ids])];
      ustawZazn(
        wszystkie.length ? { rodzaj: 'karty', arkuszId: g.arkuszId, ids: wszystkie } : undefined,
      );
    }
  };

  const poczatekGestu = (e: React.PointerEvent, k: Kartka, strona: number) => {
    if (e.button !== 0 || !k.geometria || !zasoby) return;
    const cel = e.target as HTMLElement;
    if (cel.closest('.pasek-karty, .menu-typu, .usun-strone, [data-kontynuacja]')) return;
    ustawMenu(undefined);
    const stronaEl = e.currentTarget.closest<HTMLElement>('.strona-kartki')!;
    const pt = mmNaStronie(stronaEl, k.geometria, e.clientX, e.clientY);
    const kartaEl = cel.closest<HTMLElement>('[data-karta]');
    const naglowekEl = cel.closest<HTMLElement>('[data-naglowek]');
    const mieszane = czyMieszane(k.arkusz);
    if (mieszane && !kartaEl) {
      // Mieszane rozmiary: wolne miejsce otwiera menu przez swój przycisk, reszta odznacza.
      if (!cel.closest('[data-wolne]')) ustawZazn(undefined);
      return;
    }
    if (naglowekEl) {
      ustawZazn({ rodzaj: 'naglowek', arkuszId: k.arkusz.id, id: naglowekEl.dataset.naglowek! });
      return;
    }
    if (kartaEl) {
      e.preventDefault();
      const id = kartaEl.dataset.karta!;
      const obecne =
        aktywne?.rodzaj === 'karty' && aktywne.arkuszId === k.arkusz.id ? aktywne.ids : [];
      if (e.shiftKey) {
        const ids = obecne.includes(id) ? obecne.filter((x) => x !== id) : [...obecne, id];
        ustawZazn(ids.length ? { rodzaj: 'karty', arkuszId: k.arkusz.id, ids } : undefined);
        return;
      }
      const ids = obecne.includes(id) ? obecne : [id];
      ustawZazn({ rodzaj: 'karty', arkuszId: k.arkusz.id, ids });
      const karta = (kartyNaKartkach.get(k.arkusz.id) ?? []).find((x) => x.karta.id === id)?.karta;
      const pole = karta && poleObrazu(karta, zasoby);
      if (!druk && e.altKey && karta && pole && ids.length === 1) {
        ustawGestOba({
          rodzaj: 'obraz',
          arkuszId: k.arkusz.id,
          taliaId: k.talia.id,
          kartaId: id,
          poleId: pole.id,
          x0: e.clientX,
          y0: e.clientY,
          mmNaPx: k.geometria.szer / stronaEl.getBoundingClientRect().width,
        });
      } else if (mieszane) {
        ustawGestOba({
          rodzaj: 'kolejnosc',
          arkuszId: k.arkusz.id,
          ids,
          klik: id,
          x0: e.clientX,
          y0: e.clientY,
          ruch: false,
          ...(e.pointerType === 'touch'
            ? { dotyk: { t0: e.timeStamp, x: e.clientX, y: e.clientY, przewijanie: false } }
            : {}),
        });
      } else {
        ustawGestOba({
          rodzaj: 'karty',
          arkuszId: k.arkusz.id,
          stronaStart: strona,
          slotStart: slotPodPunktem(k.geometria, strona, pt.x, pt.y, true)!,
          ids,
          klik: id,
          x0: e.clientX,
          y0: e.clientY,
          ruch: false,
          ...(e.pointerType === 'touch'
            ? { dotyk: { t0: e.timeStamp, x: e.clientX, y: e.clientY, przewijanie: false } }
            : {}),
        });
      }
    } else {
      const slotEl = cel.closest<HTMLElement>('[data-slot]');
      const slot = slotEl ? slotEl.dataset.slot!.split(',').map(Number) : undefined;
      const start = slotPodPunktem(k.geometria, strona, pt.x, pt.y, true);
      ustawGestOba({
        rodzaj: 'obszar',
        arkuszId: k.arkusz.id,
        strona,
        ...(start ? { start, koniec: start } : {}),
        ...(slot ? { slot: { kolumna: slot[0]!, rzad: slot[1]! } } : {}),
        shift: e.shiftKey,
        x0: e.clientX,
        y0: e.clientY,
        ruch: false,
        ...(e.pointerType === 'touch' ? { dotyk: true } : {}),
      });
    }
    zakonczGest();
    nasluchy.current = { ruch: ruchGestu, koniec: koniecGestu, anuluj: () => zakonczGest(true) };
    window.addEventListener('pointermove', ruchGestu);
    window.addEventListener('pointerup', koniecGestu);
    window.addEventListener('pointercancel', nasluchy.current.anuluj);
  };

  // Kółko myszy nad zaznaczoną kartą z ilustracją – skala ilustracji.
  const kolkoRef = useRef<(e: WheelEvent) => void>(() => undefined);
  const sumaKolka = useRef(0);
  useEffect(() => {
    kolkoRef.current = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        // Zawsze blokujemy zoom przeglądarki (także na krańcach zakresu) i w trakcie gestu
        // przeciągania. Szczypanie na gładziku daje wiele małych zdarzeń – sumujemy je do progu.
        e.preventDefault();
        if (nasluchy.current) return;
        const krok = e.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? e.deltaY : e.deltaY * 40;
        sumaKolka.current =
          Math.sign(krok) === Math.sign(sumaKolka.current) ? sumaKolka.current + krok : krok;
        if (Math.abs(sumaKolka.current) < PROG_KOLKA_POWIEKSZENIA) return;
        const kierunek = sumaKolka.current < 0 ? 1 : -1;
        sumaKolka.current = 0;
        zmienPowiekszenie(kolejnePowiekszenie(powiekszenieRef.current, kierunek), e);
        return;
      }
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-karta]');
      if (
        !el ||
        aktywne?.rodzaj !== 'karty' ||
        aktywne.ids.length !== 1 ||
        aktywne.ids[0] !== el.dataset.karta ||
        !zasoby
      )
        return;
      const k = zaznaczoneKarty[0];
      const pole = k && poleObrazu(k.karta, zasoby);
      const talia = projekt.arkusze.find((a) => a.id === aktywne.arkuszId)?.taliaId;
      if (!k || !pole || !talia) return;
      e.preventDefault();
      zmien(
        (p) =>
          zmienObrazKarty(p, talia, k.karta.id, pole.id, (u) => ({
            ...u,
            skala: skalaZKolka(u.skala ?? 1, e.deltaY),
          })),
        {
          klucz: `obraz:${k.karta.id}:skala`,
        },
      );
    };
  });
  useEffect(() => {
    const el = kartkiRef.current;
    if (!el) return;
    const f = (e: WheelEvent) => kolkoRef.current(e);
    el.addEventListener('wheel', f, { passive: false });
    return () => el.removeEventListener('wheel', f);
    // Ref z komponentu jest stały – efekt jak dawniej tylko przy montowaniu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { poczatekGestu };
}
