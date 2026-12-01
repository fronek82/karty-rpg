import { luminancja, skladoweRgb } from '../model/kolory';
import type { Mm } from '../model/jednostki';
import type { Karta, Szablon } from '../model/szablon';
import { kartyZKontynuacja, poleKontynuacji } from '../silnik/kontynuacja';
import { renderujKarte, type Ostrzezenie, type WyrenderowanaKarta } from '../silnik/karta';
import {
  kolorSceny,
  type DefinicjaSymbolu,
  type KolorSymbolu,
  type ElementSceny,
  type Scena,
} from '../silnik/scena';
import type { KontekstArkusza, OstrzezenieArkusza } from './arkuszTypy';

/** Sceny kart na arkuszu: renderowanie z pamięcią, skala szarości, przesunięcie kalibracji. */

/** Pierwsza scena i generowane dalsze części należą do tej samej karty talii. */
export function fabrykaScenKart(
  ctx: KontekstArkusza,
  szablon: (k: Karta) => Szablon | undefined,
  ostrzezenia: OstrzezenieArkusza[],
  opcje?: { spad?: Mm; minDpi?: number },
) {
  const pliki = {
    czcionki: ctx.czcionki,
    ...(ctx.obraz ? { obraz: ctx.obraz } : {}),
    ...(ctx.elementy ? { elementy: ctx.elementy } : {}),
  };
  const uzyjPamieci = !opcje?.spad && !opcje?.minDpi;
  const podzial = new Map<Karta, WyrenderowanaKarta[] | undefined>();
  const czesci = (k: Karta) => {
    if (!podzial.has(k)) {
      const s = szablon(k)!;
      const pole = ctx.pomijajKontynuacje ? undefined : poleKontynuacji(s, k);
      let wynik: WyrenderowanaKarta[] | undefined;
      if (pole) {
        wynik =
          (uzyjPamieci ? ctx.pamiecKontynuacji?.get(k) : undefined) ??
          kartyZKontynuacja(s, k, pliki, ctx.dopisekKontynuacji ?? 'Ciąg dalszy', pole, opcje);
        if (uzyjPamieci) ctx.pamiecKontynuacji?.set(k, wynik);
      }
      podzial.set(k, wynik);
    }
    return podzial.get(k);
  };
  const pamiec = new Map<Karta, { scena: Scena; ostrzezenia: Ostrzezenie[] }[]>();
  const scena = (k: Karta, numer: number) => {
    let w = pamiec.get(k);
    if (!w) {
      w = czesci(k);
      if (!w) {
        const karta =
          (uzyjPamieci ? ctx.pamiecKart?.get(k) : undefined) ??
          renderujKarte(szablon(k)!, k, pliki, opcje);
        if (uzyjPamieci) ctx.pamiecKart?.set(k, karta);
        w = [karta];
      }
      const unikalne = new Map(w.flatMap((c) => c.ostrzezenia).map((o) => [JSON.stringify(o), o]));
      for (const o of unikalne.values()) ostrzezenia.push(ostrzezenieKarty(k, o));
      pamiec.set(k, w);
    }
    return w[numer % w.length]!.scena;
  };
  return { scena, liczba: (k: Karta) => czesci(k)?.length ?? 1 };
}

/** Fabryka scen kart jednego arkusza. */
export type ScenyKart = ReturnType<typeof fabrykaScenKart>;

/**
 * Stałe kolory w definicjach symboli na szarości (kolor `'kolor'` zostaje – szarzy go element
 * `symbol` przy wstawieniu).
 */
export function symboleWSzarosci(
  slownik: Record<string, DefinicjaSymbolu> | undefined,
): Record<string, DefinicjaSymbolu> | undefined {
  if (!slownik) return slownik;
  const szary = (k: KolorSymbolu): KolorSymbolu =>
    k === 'kolor'
      ? k
      : wSkaliSzarosci([{ typ: 'sciezka', kontur: [], wypelnienie: k }]).map(
          (e) => (e as { wypelnienie: string }).wypelnienie,
        )[0]!;
  return Object.fromEntries(
    Object.entries(slownik).map(([k, d]) => [
      k,
      {
        ...d,
        kontury: d.kontury.map((c) => ({
          ...c,
          ...(c.wypelnienie ? { wypelnienie: szary(c.wypelnienie) } : {}),
          ...(c.obrys ? { obrys: { ...c.obrys, kolor: szary(c.obrys.kolor) } } : {}),
        })),
      },
    ]),
  );
}

/** Zamienia kolory sceny na szarości (luminancja). */
export function wSkaliSzarosci(elementy: ElementSceny[]): ElementSceny[] {
  const szary = (k: string) => {
    const v = Math.round(luminancja(skladoweRgb(kolorSceny(k)) ?? [0, 0, 0]));
    const h = v.toString(16).padStart(2, '0');
    return `#${h}${h}${h}`;
  };
  const obr = <T extends { kolor: string } | undefined>(o: T): T =>
    o ? { ...o, kolor: szary(o.kolor) } : o;
  return elementy.map((e): ElementSceny => {
    switch (e.typ) {
      case 'grupa':
      case 'wzor':
        return { ...e, elementy: wSkaliSzarosci(e.elementy) };
      case 'tekst':
        return { ...e, kolor: szary(e.kolor), ...(e.obwodka ? { obwodka: obr(e.obwodka) } : {}) };
      case 'linia':
        return { ...e, obrys: obr(e.obrys) };
      case 'obraz':
        return e;
      case 'symbol':
        return e.kolor ? { ...e, kolor: szary(e.kolor) } : e;
      default:
        return {
          ...e,
          ...(e.wypelnienie ? { wypelnienie: szary(e.wypelnienie) } : {}),
          ...(e.obrys ? { obrys: obr(e.obrys) } : {}),
        };
    }
  });
}

function ostrzezenieKarty(k: Karta, o: Ostrzezenie): OstrzezenieArkusza {
  return {
    kartaId: k.id,
    komunikat: `${o.komunikat}:${o.pole}${o.szczegoly ? `:${o.szczegoly}` : ''}`,
  };
}

/** Sufiks zasobu obrazu w skali szarości (tryb czarno-biały arkusza). */
export const SUFIKS_SZARY = '#szary';

/**
 * Scena arkusza czarno-białego: obrazy wskazują szare wersje zasobów (`id#szary`), które
 * przygotowuje warstwa wczytująca zasoby. Wektory zamienia na szarości już `zbudujArkusz`.
 */
export function zSzarymiObrazami(scena: Scena): Scena {
  const zmien = (elementy: ElementSceny[]): ElementSceny[] =>
    elementy.map((e) =>
      e.typ === 'obraz'
        ? { ...e, zasob: e.zasob + SUFIKS_SZARY }
        : e.typ === 'grupa' || e.typ === 'wzor'
          ? { ...e, elementy: zmien(e.elementy) }
          : e,
    );
  return { ...scena, elementy: zmien(scena.elementy) };
}

/**
 * Kalibracja drukarki: przesunięcie zawartości strony o (x, y) mm (+ w prawo / w dół). Tylko PDF –
 * podgląd zostaje bez przesunięcia.
 */
export function przesunScene(scena: Scena, p: { x: Mm; y: Mm }): Scena {
  if (!p.x && !p.y) return scena;
  return { ...scena, elementy: [{ typ: 'grupa', x: p.x, y: p.y, elementy: scena.elementy }] };
}
