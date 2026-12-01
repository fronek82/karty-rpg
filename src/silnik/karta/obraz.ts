import type { Mm } from '../../model/jednostki';
import { type DopasowanieObrazu, type PoleObraz, type UstawieniaObrazu } from '../../model/szablon';
import { type ElementSceny } from '../scena';
import { obrocProstokat } from '../uklad';
import {
  type InformacjaOObrazie,
  type KontekstRenderowania,
  type Ostrzezenie,
  type Ramka,
} from './typy';
import { zastepczyProstokat, wartoscPola } from './dane';

/** Obrazy: DPI, ustawienia kadrowania, wolny obszar i rysowanie. */

/**
 * Efektywna rozdzielczość obrazu rastrowego (DPI) po dopasowaniu, skalowaniu i kadrowaniu:
 * korzysta z pikseli źródłowych faktycznie użytych w widocznym kadrze i ich wymiaru w mm na wydruku.
 * Zwraca `undefined`, gdy obraz po przycięciu nie ma widocznego obszaru.
 */
export function efektywneDpiObrazu(
  info: InformacjaOObrazie,
  narysowany: { x: Mm; y: Mm; szer: Mm; wys: Mm; obrot?: number },
  przyciecie?: Ramka,
): number | undefined {
  const EPS = 1e-6;
  if (
    !(info.szerokosc > 0) ||
    !(info.wysokosc > 0) ||
    !(narysowany.szer > EPS) ||
    !(narysowany.wys > EPS)
  )
    return undefined;
  if (przyciecie) {
    const obwiednia =
      narysowany.obrot && narysowany.obrot % 360 !== 0
        ? obrocProstokat(
            narysowany,
            narysowany.x + narysowany.szer / 2,
            narysowany.y + narysowany.wys / 2,
            narysowany.obrot,
          )
        : narysowany;
    const visX =
      Math.min(obwiednia.x + obwiednia.szer, przyciecie.x + przyciecie.szer) -
      Math.max(obwiednia.x, przyciecie.x);
    const visY =
      Math.min(obwiednia.y + obwiednia.wys, przyciecie.y + przyciecie.wys) -
      Math.max(obwiednia.y, przyciecie.y);
    if (!(visX > EPS && visY > EPS)) return undefined;
  }
  const dpiX = (info.szerokosc * 25.4) / narysowany.szer;
  const dpiY = (info.wysokosc * 25.4) / narysowany.wys;
  return Math.min(dpiX, dpiY);
}

export function rysujPoleObrazu(
  pole: PoleObraz,
  ramka: Ramka,
  dane: Record<string, string>,
  ctx: KontekstRenderowania,
  ostrzezenia: Ostrzezenie[],
  przeszkody: Ramka[],
  ustawienia: UstawieniaObrazu | undefined,
  minDpi?: number,
): ElementSceny[] {
  const zasob = wartoscPola(pole, dane);
  const info = ctx.obraz?.(zasob);
  if (!info || info.szerokosc <= 0 || info.wysokosc <= 0) {
    ostrzezenia.push({ pole: pole.id, komunikat: 'brak-obrazu', szczegoly: zasob });
    return zasob.trim() !== '' ? zastepczyProstokat(ramka) : [];
  }
  const u = normalizujUstawieniaObrazu(ustawienia);
  const dopasowanie = u.dopasowanie ?? pole.dopasowanie;
  const obszar = wolnyObszar(ramka, przeszkody, pole.odstepOdOmijanych ?? 0.5, info, dopasowanie);
  if (!(obszar.szer > 1e-6 && obszar.wys > 1e-6)) {
    ostrzezenia.push({ pole: pole.id, komunikat: 'brak-miejsca-na-obraz', szczegoly: zasob });
    return [];
  }
  const kadr = pole.kadr ?? { x: 0.5, y: 0.5 };
  const el = rysujObraz(zasob, info, obszar, ramka, dopasowanie, kadr, u);
  if (minDpi && el.typ === 'obraz') {
    const dpi = efektywneDpiObrazu(info, el, el.przyciecie);
    if (dpi !== undefined && dpi < minDpi - 1e-6) {
      ostrzezenia.push({
        pole: pole.id,
        komunikat: 'niska-rozdzielczosc-obrazu',
        szczegoly: String(Math.floor(dpi)),
      });
    }
  }
  return [el];
}

/**
 * Ustawienia obrazu z danych karty (import, edycja) bez wartości niepoprawnych:
 * skala skończona i dodatnia (inaczej 1), przesunięcie i obrót skończone (inaczej 0),
 * obrót sprowadzony do (−360, 360).
 */
export function normalizujUstawieniaObrazu(u: UstawieniaObrazu | undefined): UstawieniaObrazu {
  if (!u) return {};
  const liczba = (v: number | undefined, domyslna: number) =>
    v !== undefined && Number.isFinite(v) ? v : domyslna;
  const skala = liczba(u.skala, 1);
  const obrot = liczba(u.obrot, 0) % 360;
  const DOPASOWANIA: DopasowanieObrazu[] = ['dopasuj', 'wypelnij', 'rozciagnij'];
  return {
    skala: skala > 0 ? skala : 1,
    przesuniecie: { x: liczba(u.przesuniecie?.x, 0), y: liczba(u.przesuniecie?.y, 0) },
    obrot: obrot === 0 ? 0 : obrot,
    ...(u.dopasowanie && DOPASOWANIA.includes(u.dopasowanie) ? { dopasowanie: u.dopasowanie } : {}),
  };
}

/**
 * Największy prostokąt ramki wolny od przeszkód (powiększonych o odstęp). Dla „dopasuj”
 * liczy się powierzchnia obrazu po dopasowaniu (proporcje), dla innych trybów – prostokąta.
 */
export function wolnyObszar(
  ramka: Ramka,
  przeszkody: Ramka[],
  odstep: Mm,
  info: InformacjaOObrazie,
  dopasowanie: DopasowanieObrazu,
): Ramka {
  const EPS = 1e-6;
  let kandydaci: Ramka[] = [ramka];
  for (const q of przeszkody) {
    const l = q.x - odstep;
    const g = q.y - odstep;
    const p = q.x + q.szer + odstep;
    const d = q.y + q.wys + odstep;
    const nowi: Ramka[] = [];
    for (const c of kandydaci) {
      const cp = c.x + c.szer;
      const cd = c.y + c.wys;
      if (l >= cp - EPS || p <= c.x + EPS || g >= cd - EPS || d <= c.y + EPS) {
        nowi.push(c);
        continue;
      }
      nowi.push(
        { x: c.x, y: c.y, szer: l - c.x, wys: c.wys },
        { x: p, y: c.y, szer: cp - p, wys: c.wys },
        { x: c.x, y: c.y, szer: c.szer, wys: g - c.y },
        { x: c.x, y: d, szer: c.szer, wys: cd - d },
      );
    }
    // Bez prostokątów pustych i zawartych w innych (jak w MaxRects) – lista nie rośnie 4^k.
    const niepuste = nowi.filter((c) => c.szer > EPS && c.wys > EPS);
    const zawiera = (a: Ramka, b: Ramka) =>
      a.x <= b.x + EPS &&
      a.y <= b.y + EPS &&
      a.x + a.szer >= b.x + b.szer - EPS &&
      a.y + a.wys >= b.y + b.wys - EPS;
    kandydaci = niepuste.filter(
      (c, i) => !niepuste.some((d, j) => j !== i && zawiera(d, c) && (!zawiera(c, d) || j < i)),
    );
  }
  const ocena = (c: Ramka) => {
    if (dopasowanie !== 'dopasuj') return c.szer * c.wys;
    const s = Math.min(c.szer / info.szerokosc, c.wys / info.wysokosc);
    return s * s * info.szerokosc * info.wysokosc;
  };
  let najlepszy: Ramka | undefined;
  for (const c of kandydaci) if (!najlepszy || ocena(c) > ocena(najlepszy) + EPS) najlepszy = c;
  return najlepszy ?? { ...ramka, szer: 0, wys: 0 };
}

/** Czy ustawienia karty zmieniają położenie obrazu względem dopasowania. */
export function czyPrzeksztalcony(u: UstawieniaObrazu | undefined): boolean {
  if (!u) return false;
  return (
    (u.skala !== undefined && u.skala !== 1) ||
    (u.obrot !== undefined && u.obrot % 360 !== 0) ||
    (u.przesuniecie !== undefined && (u.przesuniecie.x !== 0 || u.przesuniecie.y !== 0))
  );
}

/**
 * Obraz dopasowany do obszaru, potem przekształcony ustawieniami karty: skala wokół środka,
 * przesunięcie, obrót. Przycięcie do ramki pola – po przekształceniu albo gdy obraz z niej wychodzi.
 */
export function rysujObraz(
  zasob: string,
  info: InformacjaOObrazie,
  obszar: Ramka,
  ramkaPola: Ramka,
  dopasowanie: DopasowanieObrazu,
  kadr: { x: number; y: number },
  ustawienia?: UstawieniaObrazu,
): ElementSceny {
  let { x, y, szer, wys } = obszar;
  if (dopasowanie !== 'rozciagnij') {
    const skalaX = obszar.szer / info.szerokosc;
    const skalaY = obszar.wys / info.wysokosc;
    const skala = dopasowanie === 'dopasuj' ? Math.min(skalaX, skalaY) : Math.max(skalaX, skalaY);
    szer = info.szerokosc * skala;
    wys = info.wysokosc * skala;
    x = obszar.x + (obszar.szer - szer) * kadr.x;
    y = obszar.y + (obszar.wys - wys) * kadr.y;
  }
  const przeksztalcony = czyPrzeksztalcony(ustawienia);
  if (przeksztalcony && ustawienia) {
    const k = ustawienia.skala ?? 1;
    const cx = x + szer / 2 + (ustawienia.przesuniecie?.x ?? 0);
    const cy = y + wys / 2 + (ustawienia.przesuniecie?.y ?? 0);
    szer *= k;
    wys *= k;
    x = cx - szer / 2;
    y = cy - wys / 2;
  }
  const obrot = ustawienia?.obrot ? ustawienia.obrot % 360 : 0;
  // Przycięcie: po przekształceniu z karty – do ramki pola (użytkownik kadruje świadomie);
  // bez przekształcenia – do wolnego obszaru, gdy obraz z niego wychodzi (np. „wypełnij”).
  const przyciecie = przeksztalcony ? ramkaPola : obszar;
  const T = 1e-6;
  const wychodzi =
    x < przyciecie.x - T ||
    y < przyciecie.y - T ||
    x + szer > przyciecie.x + przyciecie.szer + T ||
    y + wys > przyciecie.y + przyciecie.wys + T;
  return {
    typ: 'obraz',
    zasob,
    x,
    y,
    szer,
    wys,
    ...(obrot !== 0 ? { obrot } : {}),
    ...(przeksztalcony || wychodzi ? { przyciecie: { ...przyciecie } } : {}),
  };
}
