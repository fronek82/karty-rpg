import type { Mm } from '../../model/jednostki';
import {
  czyKontener,
  DOMYSLNE_TLO_KARTY,
  type Karta,
  type Kolor,
  korzenKarty,
  type Narozniki,
  type Ozdoba,
  type OzdobaRamka9,
  type PoleTekst,
  rozwinOdstepy,
  type StylTekstu,
  type Szablon,
  type TrybTla,
  type Wezel,
  wymiaryKarty,
  type ZabarwienieTla,
} from '../../model/szablon';
import { kolorZDanych, styleZDanych } from '../styleZDanych';
import { znajdzElement } from '../../ozdobniki/katalog';
import { konturyOzdobnika, konturWlasnegoKsztaltu } from '../../ozdobniki/ksztalt';
import { dopasujNaroznikDoPasa, maCiaglyNaroznik } from '../../ozdobniki/noweMotywy';
import { wpiszProporcje } from '../ksztaltyWartosci';
import { ramkaZMotywu } from '../../ozdobniki/motyw';
import { konturPostrzepiony, szkicujElementy } from '../../ozdobniki/dekoracje';
import { konturProstokata } from '../konturyFigur';
import { elementyWzoruSvg, elementyWzoruTla } from '../wzorTla';
import { MIN_DPI_RAMKI, ramka9ZElementu, type WynikRamki9 } from '../../ozdobniki/ramka9';
import { narozniki as rysujNarozniki, type WynikNarozniki } from '../../ozdobniki/narozniki';
import {
  symboleSceny,
  type DefinicjaGlifu,
  type DefinicjaSymbolu,
  type ElementSceny,
  type Kontur,
} from '../scena';
import { tekstNaScene, ulozDopasowany, ulozTekst } from '../tekst';
import {
  obrocProstokat,
  obrocWektor,
  prostokatPoObrocie,
  rozmiesc,
  type KontekstUkladu,
  type UlozonyWezel,
} from '../uklad';
import {
  type InformacjaOObrazie,
  type KontekstRenderowania,
  type OpcjeRenderowaniaKarty,
  type Ostrzezenie,
  type StanPolaTekstu,
  type WyrenderowanaKarta,
  type Ramka,
} from './typy';
import {
  CZARNY,
  KRESKA_ZASTEPCZA,
  zastepczyProstokat,
  daneZParametrami,
  ukryteOdmianyPrzelacznikow,
  wartoscPola,
  czyPuste,
  podzialWartosci,
} from './dane';
import { obrys, minimalnaSkala, dodajOstrzezenieZnakow, osieLinii } from './pomocnicze';
import {
  rysujRamkeKarty,
  type KsztaltSciezki,
  KSZTALTY_SCIEZKI,
  proporcjeWartosci,
  konturSciezki,
  ksztaltWlasny,
  promienWezla,
  rysujObramowanie,
  konturScietego,
} from './ksztalty';
import { zmierzPole, rysujTekst, rysujPole } from './pole';
import { efektywneDpiObrazu, rysujPoleObrazu, rysujObraz } from './obraz';

/** Budowa sceny karty (`renderujKarte`): układ drzewa, tło, ozdoby, ramka, rysowanie węzłów. */

/** Szerokość skrajnego paska grafiki rozciąganego w spad (mm) – mniej niż piksel przy 300 dpi. */
export const PAS_ROZCIAGANIA = 0.01;

/** Renderuje kartę na scenę (mm). Silnik nie zależy od DOM – działa w testach, workerze i UI. */
export function renderujKarte(
  szablon: Szablon,
  karta: Pick<Karta, 'dane' | 'rozmiar' | 'obrazy' | 'rozmiaryTekstu'>,
  ctx: KontekstRenderowania,
  opcje?: OpcjeRenderowaniaKarty,
): WyrenderowanaKarta {
  const { szer, wys } = wymiaryKarty(szablon, karta);
  const spad = opcje?.spad && opcje.spad > 0 ? opcje.spad : 0;
  const minDpi = opcje?.minDpi && opcje.minDpi > 0 ? opcje.minDpi : undefined;
  const dane = daneZParametrami(szablon, karta.dane);
  const glify: Record<string, DefinicjaGlifu> = {};
  const symbole: Record<string, DefinicjaSymbolu> = {};
  let elementy: ElementSceny[] = [];
  const ostrzezenia: Ostrzezenie[] = [];
  const polaTekstu: Record<string, StanPolaTekstu> = {};
  // Rozmiary tekstu z kroku Karty: ustawienie karty wygrywa z ustawieniem szablonu w projekcie.
  const rozmiaryTekstu =
    szablon.rozmiaryTekstu || karta.rozmiaryTekstu
      ? { ...szablon.rozmiaryTekstu, ...karta.rozmiaryTekstu }
      : undefined;
  const ramkaKarty = { x: 0, y: 0, szer, wys };
  const ramkaBrutto =
    spad > 0 ? { x: -spad, y: -spad, szer: szer + 2 * spad, wys: wys + 2 * spad } : ramkaKarty;
  /** Boki prostokąta `r` leżące na krawędzi karty (każdy osobno); żaden – `undefined`. */
  const naKrawedzi = (r: Ramka) => {
    const e = 0.01;
    const k = {
      lewo: r.x <= e,
      gora: r.y <= e,
      prawo: r.x + r.szer >= szer - e,
      dol: r.y + r.wys >= wys - e,
    };
    return k.lewo || k.gora || k.prawo || k.dol ? k : undefined;
  };
  type Krawedzie = NonNullable<ReturnType<typeof naKrawedzi>>;
  /** Boki ramki `r` na krawędzi karty – tylko one przedłużają się w spad (bez spadu – żaden). */
  const krawedzieKarty = (r: Ramka): Krawedzie | undefined =>
    spad > 0 ? naKrawedzi(r) : undefined;
  /** Pas spadu wzdłuż osi: strona -1 (początek), 0 (zakres ramki), 1 (koniec). */
  const pasOsi = (strona: number, od: Mm, dl: Mm, wymiar: Mm): [Mm, Mm] =>
    strona < 0 ? [-spad, spad] : strona > 0 ? [wymiar, spad] : [od, dl];
  /**
   * Rysunek `tresc` (z ramki `r`) przedłużony w pasy spadu przy bokach `k`: lustrzane odbicie
   * albo (`rozciagnij`) rozciągnięcie skrajnego paska grafiki – skala względem krawędzi karty
   * zamienia pas 0,01 mm przy krawędzi (węższy niż piksel przy 300 dpi) w cały spad; w rogach
   * obie osie, więc róg wypełnia skrajny piksel narożnika.
   */
  const odbijWSpad = (tresc: ElementSceny[], r: Ramka, k: Krawedzie, rozciagnij = false) => {
    const a = rozciagnij ? -spad / PAS_ROZCIAGANIA : -1;
    for (const sx of [-1, 0, 1])
      for (const sy of [-1, 0, 1]) {
        if ((!sx && !sy) || (sx < 0 && !k.lewo) || (sx > 0 && !k.prawo)) continue;
        if ((sy < 0 && !k.gora) || (sy > 0 && !k.dol)) continue;
        const [x, s] = pasOsi(sx, r.x, r.szer, szer);
        const [y, h] = pasOsi(sy, r.y, r.wys, wys);
        elementy.push({
          typ: 'grupa',
          x: 0,
          y: 0,
          // Skala `a` względem krawędzi X: x' = a·x + (1 − a)·X.
          macierz: [
            sx ? a : 1,
            0,
            0,
            sy ? a : 1,
            sx > 0 ? (1 - a) * szer : 0,
            sy > 0 ? (1 - a) * wys : 0,
          ],
          przyciecie: { x, y, szer: s, wys: h },
          elementy: tresc,
        });
      }
  };
  /** Jednolity kolor w pasach spadu przy bokach `k` ramki `r` (pasy pionowe obejmują rogi). */
  const pasySpadu = (r: Ramka, k: Krawedzie, kolor: Kolor) => {
    const g = k.gora ? spad : 0;
    const h = r.wys + g + (k.dol ? spad : 0);
    const pas = (x: Mm, y: Mm, s: Mm, w: Mm) =>
      elementy.push({ typ: 'prostokat', x, y, szer: s, wys: w, wypelnienie: kolor });
    if (k.lewo) pas(-spad, r.y - g, spad, h);
    if (k.prawo) pas(szer, r.y - g, spad, h);
    if (k.gora) pas(r.x, -spad, r.szer, spad);
    if (k.dol) pas(r.x, wys, r.szer, spad);
  };
  /** Widoczny prostokąt obrazu w elementach pola (obwiednia po obrocie, przycięta); brak – `undefined`. */
  const obszarObrazu = (els: ElementSceny[]): Ramka | undefined => {
    const e = els.find((x) => x.typ === 'obraz');
    if (e?.typ !== 'obraz') return undefined;
    const b = obrocProstokat(e, e.x + e.szer / 2, e.y + e.wys / 2, e.obrot ?? 0);
    const p = e.przyciecie ?? b;
    const x = Math.max(b.x, p.x);
    const y = Math.max(b.y, p.y);
    const s = Math.min(b.x + b.szer, p.x + p.szer) - x;
    const h = Math.min(b.y + b.wys, p.y + p.wys) - y;
    return s > 0 && h > 0 ? { x, y, szer: s, wys: h } : undefined;
  };
  const poszarpanaKarta = szablon.postrzepienie?.sila
    ? konturPostrzepiony(ramkaKarty, szablon.postrzepienie)
    : undefined;
  const sprawdzDpi = (
    pole: string,
    info: InformacjaOObrazie,
    narysowany: { x: Mm; y: Mm; szer: Mm; wys: Mm; obrot?: number },
    przyciecie?: Ramka,
  ) => {
    if (!minDpi) return;
    const dpi = efektywneDpiObrazu(info, narysowany, przyciecie);
    if (dpi !== undefined && dpi < minDpi - 1e-6) {
      ostrzezenia.push({
        pole,
        komunikat: 'niska-rozdzielczosc-obrazu',
        szczegoly: String(Math.floor(dpi)),
      });
    }
  };
  const teksturaTla = (
    zasob: string,
    r: Ramka,
    promien: Mm | undefined,
    pole: string,
    tryb: TrybTla = 'wypelnij',
    krycie?: number,
    zabarwienie?: ZabarwienieTla,
  ) => {
    const info = ctx.obraz?.(zasob);
    if (!info || info.szerokosc <= 0 || info.wysokosc <= 0) {
      ostrzezenia.push({ pole, komunikat: 'brak-obrazu', szczegoly: zasob });
      // Tekstura ukryta (krycie 0) nie rysuje nic – także zastępczego prostokąta.
      if (krycie === undefined || krycie > 0) elementy.push(...zastepczyProstokat(r));
      return;
    }
    if (!(r.szer > 0 && r.wys > 0)) return;
    const ukrytaTekstura = krycie !== undefined && krycie <= 0;
    const maKrycieTekstury = krycie !== undefined && krycie < 1;
    if (!ukrytaTekstura) {
      let tresc: ElementSceny[];
      if (tryb === 'kafelki') {
        const MM_NA_PX = 25.4 / 300;
        let tw = Math.max(4, info.szerokosc * MM_NA_PX);
        let th = info.wysokosc * (tw / info.szerokosc);
        const minTw = r.szer / 64;
        const minTh = r.wys / 64;
        if (tw < minTw) {
          th *= minTw / tw;
          tw = minTw;
        }
        if (th < minTh) {
          tw *= minTh / th;
          th = minTh;
        }
        sprawdzDpi(pole, info, { x: r.x, y: r.y, szer: tw, wys: th }, r);
        tresc = [];
        for (let y = r.y; y < r.y + r.wys - 1e-6; y += th) {
          for (let x = r.x; x < r.x + r.szer - 1e-6; x += tw) {
            tresc.push({ typ: 'obraz', zasob, x, y, szer: tw, wys: th });
          }
        }
      } else {
        const el = rysujObraz(zasob, info, r, r, tryb, { x: 0.5, y: 0.5 });
        if (el.typ === 'obraz') sprawdzDpi(pole, info, el, el.przyciecie);
        tresc = [el];
      }
      if (!promien && tryb !== 'kafelki' && !maKrycieTekstury) {
        elementy.push(...tresc);
      } else {
        elementy.push({
          typ: 'grupa',
          x: 0,
          y: 0,
          ...(promien
            ? { przyciecieKonturem: konturProstokata(r.x, r.y, r.szer, r.wys, promien) }
            : tryb === 'kafelki'
              ? { przyciecie: { ...r } }
              : {}),
          ...(maKrycieTekstury ? { krycie } : {}),
          elementy: tresc,
        });
      }
    }
    if (zabarwienie && zabarwienie.krycie > 0) {
      const nakladka: ElementSceny = {
        typ: 'prostokat',
        x: r.x,
        y: r.y,
        szer: r.szer,
        wys: r.wys,
        ...(promien ? { promien } : {}),
        wypelnienie: zabarwienie.kolor,
      };
      elementy.push(
        zabarwienie.krycie < 1
          ? { typ: 'grupa', x: 0, y: 0, krycie: zabarwienie.krycie, elementy: [nakladka] }
          : nakladka,
      );
    }
  };
  /** Narożniki z biblioteki: elementy na scenę, rysunek do słownika symboli, ostrzeżenie o nieznanym. */
  const wypiszNarozniki = (w: WynikNarozniki, id: string) => {
    elementy.push(...w.elementy);
    Object.assign(symbole, w.symbole);
    if (w.nieznany)
      ostrzezenia.push({ pole: id, komunikat: 'nieznany-element-ozdobny', szczegoly: w.nieznany });
  };
  const dodajNarozniki = (n: Narozniki, ramka: Ramka, kolor: Kolor, id: string) =>
    wypiszNarozniki(rysujNarozniki(n, ramka, kolor, ctx.elementy), id);

  /**
   * Ozdoba (motyw) na prostokącie. Nieznany motyw: ostrzeżenie i cienka linia przerywana w kolorze
   * ozdoby. Własne narożniki zastępują kostki narożne motywu tylko wtedy, gdy coś narysują
   * (nieznany element albo rozmiar 0 zostawia kostki – róg nie zostaje pusty).
   * Narożniki leżą na tym samym prostokącie co pas (po odsunięciu), kolor domyślny = kolor motywu.
   */
  const dodajOzdobe = (
    o: Ozdoba,
    obszar: Ramka,
    id: string,
    n: Narozniki | undefined,
    promien = 0,
  ) => {
    if (o.rodzaj === 'ramka9') {
      dodajRamke9(o, obszar, id, n);
      return;
    }
    const pas = Math.min(o.szerokosc, obszar.szer / 2, obszar.wys / 2);
    const dopasowanyNaroznik = dopasujNaroznikDoPasa(o.element, n?.element);
    const poLuku = o.poLuku && !maCiaglyNaroznik(o.element) && promien > pas / 2;
    const rogi =
      n && !dopasowanyNaroznik && !poLuku
        ? rysujNarozniki(n, obszar, o.kolor, ctx.elementy)
        : undefined;
    const w = ramkaZMotywu(o, obszar, {
      bezKostek: !!rogi && rogi.elementy.length > 0,
      ...(dopasowanyNaroznik && n?.kolor !== undefined ? { kolorKostki: n.kolor } : {}),
      promien,
      ...(ctx.elementy ? { wlasne: ctx.elementy } : {}),
    });
    elementy.push(...w.elementy);
    Object.assign(symbole, w.symbole);
    if (w.nieznany) {
      ostrzezenia.push({ pole: id, komunikat: 'nieznany-element-ozdobny', szczegoly: w.nieznany });
      elementy.push({
        typ: 'prostokat',
        x: obszar.x + 0.15,
        y: obszar.y + 0.15,
        szer: Math.max(0, obszar.szer - 0.3),
        wys: Math.max(0, obszar.wys - 0.3),
        obrys: { kolor: o.kolor, grubosc: 0.3, kreska: KRESKA_ZASTEPCZA },
      });
    }
    if (rogi) wypiszNarozniki(rogi, id);
  };

  /**
   * Ramka 9-slice (PNG albo SVG). Brak elementu albo obrazu: ostrzeżenie i cienka linia przerywana.
   * PNG o rogach poniżej 300 dpi: ostrzeżenie `niska-rozdzielczosc-ramki` (rysujemy mimo to).
   * Własne narożniki rysujemy nad ramką.
   */
  const wczesne = new Map<string, WynikRamki9>();
  /** Środek ramki 9-slice rysujemy przed treścią (dzieci, pola) – reszta dochodzi później, na wierzchu. */
  const przygotujRamke9 = (o: OzdobaRamka9, obszar: Ramka, id: string) => {
    const w = ramka9ZElementu(o, obszar, {
      ...(ctx.elementy ? { wlasne: ctx.elementy } : {}),
      maObraz: (zasob) => ctx.obraz?.(zasob) !== undefined,
    });
    elementy.push(...w.srodek);
    wczesne.set(id, w);
  };
  const dodajRamke9 = (o: OzdobaRamka9, obszar: Ramka, id: string, n: Narozniki | undefined) => {
    const w = wczesne.get(id);
    if (!w) return;
    wczesne.delete(id);
    elementy.push(...w.elementy);
    Object.assign(symbole, w.symbole);
    if (w.nieznany || w.brakObrazu) {
      ostrzezenia.push(
        w.nieznany
          ? { pole: id, komunikat: 'nieznany-element-ozdobny', szczegoly: w.nieznany }
          : { pole: id, komunikat: 'brak-obrazu', szczegoly: w.brakObrazu! },
      );
      elementy.push({
        typ: 'prostokat',
        x: obszar.x + 0.15,
        y: obszar.y + 0.15,
        szer: Math.max(0, obszar.szer - 0.3),
        wys: Math.max(0, obszar.wys - 0.3),
        obrys: { kolor: o.kolor ?? CZARNY, grubosc: 0.3, kreska: KRESKA_ZASTEPCZA },
      });
    }
    if (w.dpi !== undefined && w.dpi < MIN_DPI_RAMKI)
      ostrzezenia.push({
        pole: id,
        komunikat: 'niska-rozdzielczosc-ramki',
        szczegoly: String(Math.round(w.dpi)),
      });
    if (n) wypiszNarozniki(rysujNarozniki(n, obszar, o.kolor ?? CZARNY, ctx.elementy), id);
  };

  const ukryteOdmiany = ukryteOdmianyPrzelacznikow(korzenKarty(szablon, karta), dane, ostrzezenia);
  const kontekst: KontekstUkladu = {
    czyUkryty: (w) =>
      ukryteOdmiany.has(w.id) ||
      (!czyKontener(w) && (w.gdyPuste ?? 'pokaz-ramke') === 'ukryj' && czyPuste(w, dane)),
    zmierzPole: (pole, ogr) => zmierzPole(pole, ogr, dane, ctx),
  };

  const tlo = szablon.tloZDanych ? kolorZDanych(szablon.tloZDanych, dane) : szablon.tlo;
  if (tlo) {
    elementy.push({
      typ: 'prostokat',
      x: ramkaBrutto.x,
      y: ramkaBrutto.y,
      szer: ramkaBrutto.szer,
      wys: ramkaBrutto.wys,
      promien: spad > 0 || poszarpanaKarta ? undefined : szablon.promienRogow,
      wypelnienie: tlo,
    });
  }
  const promienTla = spad > 0 || poszarpanaKarta ? 0 : szablon.promienRogow;
  const wzorTla = () => {
    const wzor = szablon.wzorTla;
    if (!wzor || (wzor.krycie !== undefined && wzor.krycie <= 0)) return;
    let tresc: ElementSceny[];
    if (wzor.rodzaj === 'svg') {
      // Grafika z biblioteki: brak wpisu – samo tło kolorem i ostrzeżenie (nie błąd).
      const e = wzor.element ? znajdzElement(wzor.element, ctx.elementy) : undefined;
      if (!e) {
        ostrzezenia.push({
          pole: 'tlo-karty',
          komunikat: 'nieznany-element-ozdobny',
          szczegoly: wzor.element ?? '',
        });
        return;
      }
      const w = elementyWzoruSvg(wzor, ramkaBrutto, e);
      Object.assign(symbole, w.symbole);
      tresc = w.elementy;
    } else tresc = elementyWzoruTla(wzor, ramkaBrutto);
    if (!tresc.length) return;
    elementy.push({
      typ: 'grupa',
      x: 0,
      y: 0,
      ...(promienTla
        ? {
            przyciecieKonturem: konturProstokata(
              ramkaBrutto.x,
              ramkaBrutto.y,
              ramkaBrutto.szer,
              ramkaBrutto.wys,
              promienTla,
            ),
          }
        : { przyciecie: { ...ramkaBrutto } }),
      ...(wzor.krycie !== undefined && wzor.krycie < 1 ? { krycie: wzor.krycie } : {}),
      elementy: tresc,
    });
  };
  if (szablon.wzorTla?.podTekstura) wzorTla();
  if (szablon.teksturaTla) {
    // Obraz tła w obszarze karty jak bez spadu; w spadzie – lustrzane odbicie brzegów.
    const krawedzie = opcje?.teksturaTryb !== 'kafelki' ? krawedzieKarty(ramkaKarty) : undefined;
    const poczatek = elementy.length;
    teksturaTla(
      szablon.teksturaTla,
      krawedzie ? ramkaKarty : ramkaBrutto,
      promienTla,
      'tlo-karty',
      opcje?.teksturaTryb,
      opcje?.teksturaKrycie,
      opcje?.teksturaZabarwienie,
    );
    if (krawedzie) odbijWSpad(elementy.slice(poczatek), ramkaKarty, krawedzie);
  }
  if (!szablon.wzorTla?.podTekstura) wzorTla();
  if (szablon.ramka?.ozdoba?.rodzaj === 'ramka9') {
    const o = szablon.ramka.odsuniecie ?? 0;
    przygotujRamke9(
      szablon.ramka.ozdoba,
      { x: o, y: o, szer: szer - 2 * o, wys: wys - 2 * o },
      'ramka-karty',
    );
  }
  const stylDopisku: StylTekstu = { czcionka: 'tresc', rozmiar: 2.5 };
  const dopisek = ctx.kontynuacja?.dopisek
    ? ulozTekst(
        [{ tekst: ctx.kontynuacja.dopisek, styl: stylDopisku }],
        Math.max(0, szer - 4),
        ctx.czcionki,
      )
    : undefined;
  const pasDopisku = dopisek ? dopisek.wysokosc + 3 : 0;
  const korzen = rozmiesc(
    styleZDanych(szablon, korzenKarty(szablon, karta), dane, rozmiaryTekstu),
    0,
    pasDopisku,
    szer,
    Math.max(0, wys - pasDopisku),
    kontekst,
  );
  // Położenia wszystkich widocznych węzłów – obraz może omijać pola rysowane nad nim.
  const ulozone = new Map<string, UlozonyWezel>();
  const wezly = new Map<string, WyrenderowanaKarta['wezly'][number]>();
  const przycieciaTekstu = new Map<string, Kontur>();
  /** `przodkowie` – obrócone ramki przodków (od najbliższego): prostokąt węzła na karcie obracamy kolejno. */
  const zbierz = (u: UlozonyWezel, przodkowie: UlozonyWezel[]) => {
    ulozone.set(u.wezel.id, u);
    let x = u.x + u.szer / 2;
    let y = u.y + u.wys / 2;
    let kat = u.obrot ?? 0;
    for (const p of przodkowie) {
      const cx = p.x + p.szer / 2;
      const cy = p.y + p.wys / 2;
      const [dx, dy] = obrocWektor(x - cx, y - cy, p.obrot ?? 0);
      x = cx + dx;
      y = cy + dy;
      kat += p.obrot ?? 0;
    }
    const r =
      !kat && !przodkowie.length
        ? u
        : obrocProstokat(
            { x: x - u.szer / 2, y: y - u.wys / 2, szer: u.szer, wys: u.wys },
            x,
            y,
            kat,
          );
    wezly.set(u.wezel.id, {
      id: u.wezel.id,
      x: r.x,
      y: r.y,
      szer: r.szer,
      wys: r.wys,
      lokalne: { x: u.x, y: u.y, szer: u.szer, wys: u.wys },
      ...(u.obrot ? { obrot: u.obrot } : {}),
      ...(kat % 90 ? { obrys: { x, y, kat } } : {}),
    });
    const dalej = u.obrot ? [u, ...przodkowie] : przodkowie;
    if (
      u.wezel.typ === 'tekst' &&
      dalej.length > 0 &&
      (r.x < -1e-6 || r.y < -1e-6 || r.x + r.szer > szer + 1e-6 || r.y + r.wys > wys + 1e-6)
    ) {
      // Kontur papieru we współrzędnych pola, przed obrotem węzła i przodków.
      const odwrotne = dalej.slice().reverse();
      const punkt = (px: Mm, py: Mm): [Mm, Mm] => {
        for (const p of odwrotne) {
          const cx = p.x + p.szer / 2;
          const cy = p.y + p.wys / 2;
          const [dx, dy] = obrocWektor(px - cx, py - cy, -(p.obrot ?? 0));
          px = cx + dx;
          py = cy + dy;
        }
        return [px, py];
      };
      przycieciaTekstu.set(u.wezel.id, [
        ['M', ...punkt(0, 0)],
        ['L', ...punkt(szer, 0)],
        ['L', ...punkt(szer, wys)],
        ['L', ...punkt(0, wys)],
        ['Z'],
      ]);
    }
    u.dzieci.forEach((d) => zbierz(d, dalej));
  };
  zbierz(korzen, []);
  // Wszystkie węzły szablonu (także ukryte) – do sprawdzenia identyfikatorów w `omijaj`.
  const wezlySzablonu = new Set<string>();
  const zbierzSzablon = (w: Wezel) => {
    wezlySzablonu.add(w.id);
    if (czyKontener(w)) w.dzieci.forEach(zbierzSzablon);
  };
  zbierzSzablon(korzen.wezel);

  /**
   * Węzeł obrócony (dziecko kontenera swobodnego): jego rysunek trafia do `grupy` z obrotem wokół
   * środka ramki; współrzędne wewnątrz zostają bezwzględne (macierz przesuwa środek do początku).
   */
  const rysuj = (u: UlozonyWezel, wObrocie = false) => {
    const krycie = u.wezel.krycie;
    if (krycie !== undefined && krycie <= 0) return;
    const maKrycie = krycie !== undefined && krycie < 1;
    const postrzepienie = czyKontener(u.wezel) ? u.wezel.postrzepienie : undefined;
    const obrocony = wObrocie || Boolean(u.obrot);
    if (!u.obrot && !postrzepienie?.sila && !maKrycie) return rysujWezel(u, obrocony);
    const zewnetrzne = elementy;
    elementy = [];
    rysujWezel(u, obrocony);
    const wewnetrzne: ElementSceny[] = postrzepienie?.sila
      ? [
          {
            typ: 'grupa',
            x: 0,
            y: 0,
            przyciecieKonturem: konturPostrzepiony(u, postrzepienie),
            elementy,
          },
        ]
      : elementy;
    elementy = zewnetrzne;
    if (!u.obrot) {
      if (maKrycie) elementy.push({ typ: 'grupa', x: 0, y: 0, krycie, elementy: wewnetrzne });
      else elementy.push(...wewnetrzne);
      return;
    }
    const cx = u.x + u.szer / 2;
    const cy = u.y + u.wys / 2;
    elementy.push({
      typ: 'grupa',
      x: cx,
      y: cy,
      obrot: u.obrot,
      macierz: [1, 0, 0, 1, -cx, -cy],
      ...(maKrycie ? { krycie } : {}),
      elementy: wewnetrzne,
    });
  };
  const rysujWezel = (u: UlozonyWezel, obrocony: boolean) => {
    const w = u.wezel;
    const tekstWPole = (pole: PoleTekst, tekst: string, ramka: Ramka) => {
      const kontur = przycieciaTekstu.get(pole.id);
      const rozmiar = obrocony
        ? ramka
        : {
            ...ramka,
            szer: Math.max(0, Math.min(ramka.szer, szer - ramka.x)),
            wys: Math.max(0, Math.min(ramka.wys, wys - ramka.y)),
          };
      const tresc = rysujTekst(pole, tekst, dane, rozmiar, ctx, glify, ostrzezenia, polaTekstu);
      if (tresc.length === 0) return tresc;
      if (kontur)
        return [{ typ: 'grupa' as const, x: 0, y: 0, przyciecieKonturem: kontur, elementy: tresc }];
      // Zachowujemy punkt odniesienia tekstu ustawiony poza lewą lub górną krawędzią.
      if (!obrocony && (ramka.x < -1e-6 || ramka.y < -1e-6))
        return [{ typ: 'grupa' as const, x: 0, y: 0, przyciecie: ramkaKarty, elementy: tresc }];
      return tresc;
    };
    // Wartość z etykietą: tło, ramka i treść – tylko w obszarze kształtu, etykieta osobno.
    const podzial =
      !czyKontener(w) && w.typ === 'wartosc' ? podzialWartosci(w, u, dane, ctx) : undefined;
    let obszar: Ramka = podzial?.ksztalt ?? u;
    const pole = !czyKontener(w) && w.typ === 'wartosc' ? w : undefined;
    // Kształt o stałych proporcjach (kwadrat, koło, romb, gwiazda…; własny – wg rysunku) skaluje
    // się proporcjonalnie i jest wyśrodkowany w dostępnym miejscu.
    const proporcje = pole ? proporcjeWartosci(pole, ctx) : undefined;
    if (proporcje) obszar = wpiszProporcje(obszar, proporcje);
    const postrzepienie = czyKontener(w) ? w.postrzepienie : undefined;
    const promien = postrzepienie?.sila ? 0 : promienWezla(w, obszar);
    // Własny kształt z biblioteki: brak elementu (albo inny rodzaj) = ostrzeżenie i zwykły prostokąt.
    const wlasny = pole?.ksztalt === 'wlasny' ? ksztaltWlasny(pole, ctx) : undefined;
    if (pole?.ksztalt === 'wlasny' && !wlasny)
      ostrzezenia.push({
        pole: w.id,
        komunikat: 'nieznany-element-ozdobny',
        szczegoly: pole.ksztaltElement ?? '',
      });
    const ksztalt: KsztaltSciezki | undefined = wlasny
      ? 'wlasny'
      : pole && KSZTALTY_SCIEZKI.has(pole.ksztalt)
        ? (pole.ksztalt as KsztaltSciezki)
        : undefined;
    if (w.tlo) {
      elementy.push(
        ksztalt === 'wlasny'
          ? {
              typ: 'sciezka',
              kontur: konturWlasnegoKsztaltu(wlasny!, obszar),
              wypelnienie: w.tlo,
              // Dziury z pliku (fill-rule evenodd) zostają także w tle pola.
              ...(wlasny!.kontury.some((c) => c.evenodd) ? { evenodd: true } : {}),
            }
          : ksztalt === 'sciety'
            ? { typ: 'sciezka', kontur: konturScietego(obszar, promien ?? 0), wypelnienie: w.tlo }
            : ksztalt
              ? {
                  typ: 'sciezka',
                  kontur: konturSciezki(ksztalt, obszar, 0, pole?.ramiona),
                  wypelnienie: w.tlo,
                }
              : {
                  typ: 'prostokat',
                  x: obszar.x,
                  y: obszar.y,
                  szer: obszar.szer,
                  wys: obszar.wys,
                  promien,
                  wypelnienie: w.tlo,
                },
      );
    }
    if (pole && wlasny?.zdobienia) {
      const klucz = `${wlasny.id}:zdobienia`;
      const linia = w.obramowanie && obrys(w.obramowanie);
      const symbol = linia ? klucz : `${klucz}:z-obrysem`;
      symbole[symbol] = {
        kontury: linia ? wlasny.zdobienia : konturyOzdobnika(wlasny),
        szer: wlasny.szer,
        wys: wlasny.wys,
      };
      elementy.push({
        typ: 'symbol',
        klucz: symbol,
        macierz: [obszar.szer / wlasny.szer, 0, 0, obszar.wys / wlasny.wys, obszar.x, obszar.y],
        kolor: linia ? linia.kolor : (pole.styl.kolor ?? CZARNY),
      });
    }
    if (czyKontener(w) && w.teksturaTla)
      teksturaTla(w.teksturaTla, obszar, w.postrzepienie?.sila ? 0 : promien, w.id);
    if (w.ozdoba?.rodzaj === 'ramka9' && !ksztalt) {
      const od = w.ozdoba.odsuniecie ?? 0;
      przygotujRamke9(
        w.ozdoba,
        {
          x: obszar.x + od,
          y: obszar.y + od,
          szer: obszar.szer - 2 * od,
          wys: obszar.wys - 2 * od,
        },
        w.id,
      );
    }
    if (podzial?.etykieta) {
      // Etykieta w jednym wierszu, zmniejszana do `minRozmiar`, gdy jest szersza niż pole.
      const e = podzial.etykieta;
      const uklad = ulozDopasowany(
        e.fragmenty,
        e.ramka.szer,
        e.ramka.wys,
        ctx.czcionki,
        false,
        minimalnaSkala(e.styl),
      );
      if (uklad.przepelnienie) ostrzezenia.push({ pole: w.id, komunikat: 'tekst-nie-miesci-sie' });
      dodajOstrzezenieZnakow(w.id, e.fragmenty, ctx, ostrzezenia);
      elementy.push(
        ...tekstNaScene(
          uklad,
          e.ramka,
          e.styl.wyrownanie ?? 'srodek',
          'srodek',
          glify,
          e.styl.obwodka,
        ),
      );
    }
    // Tabela z pustymi wartościami (i „pokaż ramkę”) rysuje nagłówki i siatkę – do wypełnienia.
    if (!czyKontener(w) && (!czyPuste(w, dane) || w.typ === 'tabela')) {
      const p = rozwinOdstepy(w.padding);
      const ramka = {
        x: obszar.x + p.lewo,
        y: obszar.y + p.gora,
        szer: Math.max(0, obszar.szer - p.lewo - p.prawo),
        wys: Math.max(0, obszar.wys - p.gora - p.dol),
      };
      if (w.typ === 'obraz') {
        for (const id of w.omijaj ?? [])
          if (!wezlySzablonu.has(id) || id === w.id)
            ostrzezenia.push({ pole: w.id, komunikat: 'nieznane-pole-do-omijania', szczegoly: id });
        // Pole ukryte (np. pusta wartość) nie zajmuje miejsca – obraz może wejść na jego miejsce.
        const przeszkody = (w.omijaj ?? [])
          .filter((id) => id !== w.id)
          .map((id) => ulozone.get(id))
          .filter((x): x is UlozonyWezel => x !== undefined)
          // Przeszkoda obrócona (swobodny) zajmuje prostokąt po obrocie, w układzie swojego rodzica.
          .map(prostokatPoObrocie);
        let ostrzezeniaObrazu: Ostrzezenie[] = [];
        const rysujW = (r: Ramka) => {
          ostrzezeniaObrazu = [];
          return rysujPoleObrazu(
            w,
            r,
            dane,
            ctx,
            ostrzezeniaObrazu,
            przeszkody,
            karta.obrazy?.[w.id],
            minDpi,
          );
        };
        let obraz = rysujW(ramka);
        // Spad z obrazu tylko przy krawędziach karty, których dotyka narysowany obraz (każda osobno);
        // w obrocie przodka obraz nie leży na osiach karty – bez spadu.
        const widoczny = obrocony ? undefined : obszarObrazu(obraz);
        const dotyka = widoczny && naKrawedzi(widoczny);
        const wpis = wezly.get(w.id);
        // Panel edytora: bez obrazu (np. puste pole w podglądzie) decyduje ramka pola.
        if (wpis && (widoczny ? dotyka : !obrocony && naKrawedzi(ramka)))
          wpis.obrazNaKrawedzi = true;
        const krawedzie = spad > 0 ? dotyka : undefined;
        const trybSpadu = w.wypelnienieSpadu ?? 'odbicie';
        if (krawedzie && trybSpadu === 'powieksz')
          obraz = rysujW({
            x: ramka.x - (krawedzie.lewo ? spad : 0),
            y: ramka.y - (krawedzie.gora ? spad : 0),
            szer: ramka.szer + (krawedzie.lewo ? spad : 0) + (krawedzie.prawo ? spad : 0),
            wys: ramka.wys + (krawedzie.gora ? spad : 0) + (krawedzie.dol ? spad : 0),
          });
        ostrzezenia.push(...ostrzezeniaObrazu);
        elementy.push(...obraz);
        if (krawedzie && widoczny && (trybSpadu === 'odbicie' || trybSpadu === 'rozciagnij'))
          odbijWSpad(obraz, widoczny, krawedzie, trybSpadu === 'rozciagnij');
        if (krawedzie && widoczny && trybSpadu === 'kolor')
          pasySpadu(widoczny, krawedzie, w.kolorSpadu ?? DOMYSLNE_TLO_KARTY);
      } else if (w.typ === 'tekst') elementy.push(...tekstWPole(w, wartoscPola(w, dane), ramka));
      else
        elementy.push(...rysujPole(w, ramka, dane, ctx, glify, ostrzezenia, symbole, polaTekstu));
    } else if (!czyKontener(w) && w.typ === 'tekst' && w.etykieta) {
      // Pusta wartość z „pokaż pustą ramkę”: etykieta (np. „Usunięcie:”) zostaje.
      const p = rozwinOdstepy(w.padding);
      const ramka = {
        x: u.x + p.lewo,
        y: u.y + p.gora,
        szer: Math.max(0, u.szer - p.lewo - p.prawo),
        wys: Math.max(0, u.wys - p.gora - p.dol),
      };
      elementy.push(...tekstWPole(w, '', ramka));
    }
    u.dzieci.forEach((d) => rysuj(d, obrocony));
    // Motyw rysuje się na prostokącie; kształty ścieżkowe (romb, tarcza…) go pomijają – zostaje
    // linia obramowania (jeśli jest).
    if (w.ozdoba && !ksztalt) {
      const od = w.ozdoba.odsuniecie ?? 0;
      dodajOzdobe(
        w.ozdoba,
        {
          x: obszar.x + od,
          y: obszar.y + od,
          szer: obszar.szer - 2 * od,
          wys: obszar.wys - 2 * od,
        },
        w.id,
        w.narozniki,
        Math.max(0, (promien ?? 0) - od),
      );
    } else {
      if (w.obramowanie) {
        const linia = obrys(w.obramowanie);
        if (
          linia &&
          postrzepienie?.sila &&
          !w.obramowanie.krawedzie &&
          w.obramowanie.styl !== 'podwojna'
        )
          elementy.push(
            ...szkicujElementy(
              [
                {
                  typ: 'sciezka',
                  kontur: konturPostrzepiony(obszar, postrzepienie),
                  obrys: linia,
                },
              ],
              w.obramowanie.szkic,
            ),
          );
        else
          elementy.push(
            ...rysujObramowanie(w.obramowanie, obszar, promien, ksztalt, wlasny, pole?.ramiona),
          );
      }
      if (w.narozniki) dodajNarozniki(w.narozniki, obszar, w.obramowanie?.kolor ?? CZARNY, w.id);
    }
  };
  rysuj(korzen);
  if (dopisek)
    elementy.push(
      ...tekstNaScene(
        dopisek,
        { x: 2, y: 1.5, szer: Math.max(0, szer - 4), wys: dopisek.wysokosc },
        'srodek',
        'poczatek',
        glify,
      ),
    );
  if (szablon.ramka) {
    const r = szablon.ramka;
    // Ramka na krawędzi karty: spad w jej kolorze. Pas sięga od brzegu spadu do osi zewnętrznej
    // linii (ozdoba – do krawędzi karty), więc położenie ramki i wnętrze karty się nie zmieniają.
    const kolorSpadu = r.ozdoba ? r.ozdoba.kolor : r.grubosc > 0 ? r.kolor : undefined;
    const ramka9 = r.ozdoba?.rodzaj === 'ramka9' ? wczesne.get('ramka-karty') : undefined;
    const krawedzieRamki =
      !r.odsuniecie && !poszarpanaKarta ? krawedzieKarty(ramkaKarty) : undefined;
    if (krawedzieRamki && ramka9 && !kolorSpadu)
      // 9-slice bez koloru (np. PNG): skrajny piksel grafiki ramki rozciągnięty na cały spad (boki
      // w jednej osi, rogi w obu) – odbicie wnosiłoby w spad wewnętrzne ornamenty.
      odbijWSpad([...ramka9.srodek, ...ramka9.elementy], ramkaKarty, krawedzieRamki, true);
    else if (krawedzieRamki && kolorSpadu) {
      const o = r.ozdoba ? 0 : (osieLinii(r)[0] ?? 0);
      const promien = r.promien ?? Math.max(0, (szablon.promienRogow ?? 0) - o);
      elementy.push({
        typ: 'sciezka',
        evenodd: true,
        wypelnienie: kolorSpadu,
        kontur: [
          ...konturProstokata(ramkaBrutto.x, ramkaBrutto.y, ramkaBrutto.szer, ramkaBrutto.wys),
          ...konturProstokata(o, o, szer - 2 * o, wys - 2 * o, promien),
        ],
      });
    }
    if (r.ozdoba) {
      const o = r.odsuniecie ?? 0;
      const promienObrysu = Math.max(0, (szablon.promienRogow ?? 0) - o);
      const promienRamki = r.promien ?? promienObrysu;
      dodajOzdobe(
        r.ozdoba,
        { x: o, y: o, szer: szer - 2 * o, wys: wys - 2 * o },
        'ramka-karty',
        r.narozniki,
        r.ozdoba.rodzaj === 'motyw' && maCiaglyNaroznik(r.ozdoba.element)
          ? Math.max(promienRamki, promienObrysu)
          : promienRamki,
      );
    } else {
      const linia = obrys(r);
      if (linia && poszarpanaKarta && !r.odsuniecie && r.styl !== 'podwojna')
        elementy.push(
          ...szkicujElementy([{ typ: 'sciezka', kontur: poszarpanaKarta, obrys: linia }], r.szkic),
        );
      else elementy.push(...rysujRamkeKarty(r, szer, wys, szablon.promienRogow));
    }
    if (r.narozniki && !r.ozdoba) {
      // Narożniki na zewnętrznej krawędzi ramki (po odsunięciu), nad linią.
      const o = r.odsuniecie ?? 0;
      dodajNarozniki(
        r.narozniki,
        { x: o, y: o, szer: szer - 2 * o, wys: wys - 2 * o },
        r.kolor,
        'ramka-karty',
      );
    }
  }

  const promienKarty = Math.min(szablon.promienRogow ?? 0, szer / 2, wys / 2);
  return {
    scena: {
      szer,
      wys,
      elementy:
        spad > 0
          ? [{ typ: 'grupa', x: 0, y: 0, przyciecie: { ...ramkaBrutto }, elementy }]
          : poszarpanaKarta
            ? [{ typ: 'grupa', x: 0, y: 0, przyciecieKonturem: poszarpanaKarta, elementy }]
            : promienKarty > 0
              ? // Zaokrąglone rogi: cała zawartość (tło kontenerów, obrazy, pola) przycięta do karty.
                [
                  {
                    typ: 'grupa',
                    x: 0,
                    y: 0,
                    przyciecieKonturem: konturProstokata(0, 0, szer, wys, promienKarty),
                    elementy,
                  },
                ]
              : elementy,
      glify,
      ...symboleSceny(symbole),
    },
    ostrzezenia,
    wezly: [...wezly.values()],
    polaTekstu,
  };
}
