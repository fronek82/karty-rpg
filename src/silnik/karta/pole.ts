import { type Pole, type PoleTekst, type PoleWartosc } from '../../model/szablon';
import { konturIkony } from '../ikony';
import { znajdzElement } from '../../ozdobniki/katalog';
import { szkicujElementy } from '../../ozdobniki/dekoracje';
import { rysujSeparatorOzdobny, wysokoscOzdobySeparatora } from '../../ozdobniki/separator';
import { symbolZElementu } from '../../ozdobniki/narozniki';
import { type DefinicjaGlifu, type DefinicjaSymbolu, type ElementSceny } from '../scena';
import {
  graniceTekstuPoLuku,
  tekstNaScene,
  tekstPoLukuNaScene,
  ulozDopasowany,
  ulozPoLukuDopasowany,
  ulozTekst,
} from '../tekst';
import { type Ograniczenie, type Wymiary } from '../uklad';
import {
  type KontekstRenderowania,
  type Ostrzezenie,
  type StanPolaTekstu,
  type Ramka,
} from './typy';
import {
  CZARNY,
  zastepczyProstokat,
  napis,
  wartoscPola,
  fragmentyTekstu,
  etykietaWartosci,
  liczbaZnacznikow,
  siatkaZnacznikow,
} from './dane';
import { obrys, pelnaGrubosc, minimalnaSkala, dodajOstrzezenieZnakow } from './pomocnicze';
import { proporcjeWartosci, wnetrzeKsztaltu } from './ksztalty';
import { marginesRombu, ukladTabeli, skalaTabeli, rysujTabele } from './tabela';
import { rysujPoleObrazu } from './obraz';

/** Pomiar i rysowanie pól (tekst, wartość, tabela, obraz) wraz z zawijaniem i dopasowaniem tekstu. */

export function zmierzPole(
  pole: Pole,
  ogr: Ograniczenie,
  dane: Record<string, string>,
  ctx: KontekstRenderowania,
): Wymiary {
  const wartosc = wartoscPola(pole, dane);
  switch (pole.typ) {
    case 'tekst': {
      const fr = fragmentyTekstu(pole, wartosc, dane, ctx);
      if (fr.length === 0) return { szer: 0, wys: 0 };
      const naturalny = ulozTekst(fr, undefined, ctx.czcionki);
      if (pole.luk) {
        const g = graniceTekstuPoLuku(naturalny, pole.luk);
        return { szer: g.szer, wys: g.wys };
      }
      if (
        pole.wieleWierszy === false ||
        ogr.szer === undefined ||
        naturalny.szerokosc <= ogr.szer
      ) {
        return { szer: naturalny.szerokosc, wys: naturalny.wysokosc };
      }
      const zlamany = ulozTekst(fr, ogr.szer, ctx.czcionki, 1, true);
      return { szer: Math.min(ogr.szer, zlamany.szerokosc), wys: zlamany.wysokosc };
    }
    case 'wartosc': {
      const u = ulozTekst([{ tekst: wartosc, styl: pole.styl }], undefined, ctx.czcionki);
      let k: Wymiary = { szer: u.szerokosc, wys: u.wysokosc };
      if (pole.ksztalt === 'kolo' || pole.ksztalt === 'kwadrat') {
        const bok = Math.max(u.szerokosc, u.wysokosc);
        k = { szer: bok, wys: bok };
      } else {
        // Kształt z wnętrzem mniejszym niż obrys: rozmiar taki, żeby tekst (z odsunięciem od
        // obrysu) zmieścił się we wnętrzu – odwrotność `wnetrzeKsztaltu`.
        const w = wnetrzeKsztaltu(pole, ctx);
        if (w) {
          const m = marginesRombu(pole);
          k = { szer: (u.szerokosc + 2 * m) / w.szer, wys: (u.wysokosc + 2 * m) / w.wys };
        }
        // Stałe proporcje: krótszy wymiar wydłużony do proporcji kształtu.
        const p = proporcjeWartosci(pole, ctx);
        if (p && k.wys > 0)
          k =
            k.szer / k.wys < p
              ? { szer: k.wys * p, wys: k.wys }
              : { szer: k.szer, wys: k.szer / p };
      }
      const e = etykietaWartosci(pole, dane, ctx);
      if (!e) return k;
      const obok = pole.etykieta!.pozycja === 'lewo' || pole.etykieta!.pozycja === 'prawo';
      return obok
        ? { szer: k.szer + e.uklad.szerokosc + e.odstep, wys: Math.max(k.wys, e.uklad.wysokosc) }
        : { szer: Math.max(k.szer, e.uklad.szerokosc), wys: k.wys + e.uklad.wysokosc + e.odstep };
    }
    case 'separator': {
      // Długość 0 – linię wydłuża rozciągnięcie w rodzicu; inaczej separator rozpychałby
      // kontenery mierzone wg treści. Ozdoby (zakończenia, środek, motyw) wyznaczają wysokość w poprzek linii.
      const w = Math.max(
        pelnaGrubosc({ ...pole, styl: pole.stylLinii }),
        wysokoscOzdobySeparatora(pole, ctx.elementy),
      );
      return pole.kierunek === 'poziomy' ? { szer: 0, wys: w } : { szer: w, wys: 0 };
    }
    case 'tabela': {
      if (pole.kolumny.length === 0) return { szer: 0, wys: 0 };
      const t = ukladTabeli(pole, dane, ctx, skalaTabeli(pole, dane, ctx, ogr.szer));
      return { szer: Math.min(t.szer, ogr.szer ?? t.szer), wys: t.wys };
    }
    case 'obraz':
      return { szer: ogr.szer ?? 0, wys: ogr.wys ?? 0 };
    case 'znaczniki': {
      const s = siatkaZnacznikow(pole.kolumny, pole.rzedy, liczbaZnacznikow(wartosc));
      return {
        szer: s.kolumny * pole.srednica + Math.max(0, s.kolumny - 1) * pole.odstep,
        wys: s.rzedy * pole.srednica + Math.max(0, s.rzedy - 1) * pole.odstep,
      };
    }
    case 'wpis': {
      const u = ulozTekst(
        [{ tekst: napis(pole.sufiks, dane) || ' ', styl: pole.styl }],
        undefined,
        ctx.czcionki,
      );
      return { szer: ogr.szer ?? u.szerokosc, wys: u.wysokosc };
    }
    case 'ikona': {
      if (pole.element) {
        const e = znajdzElement(pole.element, ctx.elementy);
        if (e && e.kontury.length > 0) {
          const skala = pole.rozmiar / Math.max(e.szer, e.wys);
          return { szer: e.szer * skala, wys: e.wys * skala };
        }
      }
      return { szer: pole.rozmiar, wys: pole.rozmiar };
    }
  }
}

/** Zapamiętuje faktyczny rozmiar i przepełnienie pola z kluczem (kilka pól z kluczem: najmniejszy rozmiar). */
export function zapiszStanPola(
  polaTekstu: Record<string, StanPolaTekstu> | undefined,
  pole: PoleTekst | PoleWartosc,
  uklad: { przepelnienie: boolean; skala: number },
) {
  if (!polaTekstu || !pole.klucz) return;
  const stan = polaTekstu[pole.klucz];
  const rozmiar = pole.styl.rozmiar * uklad.skala;
  polaTekstu[pole.klucz] = stan
    ? {
        rozmiar: Math.min(stan.rozmiar, rozmiar),
        przepelnienie: stan.przepelnienie || uklad.przepelnienie,
      }
    : { rozmiar, przepelnienie: uklad.przepelnienie };
}

export function rysujTekst(
  pole: PoleTekst,
  wartosc: string,
  dane: Record<string, string>,
  ramka: Ramka,
  ctx: KontekstRenderowania,
  glify: Record<string, DefinicjaGlifu>,
  ostrzezenia: Ostrzezenie[],
  polaTekstu?: Record<string, StanPolaTekstu>,
): ElementSceny[] {
  const fr = fragmentyTekstu(pole, wartosc, dane, ctx);
  if (fr.length === 0) return [];
  const minSkala = minimalnaSkala(pole.styl);
  if (pole.luk) {
    const uklad = ulozPoLukuDopasowany(fr, pole.luk, ramka.szer, ramka.wys, ctx.czcionki, minSkala);
    if (uklad.przepelnienie) ostrzezenia.push({ pole: pole.id, komunikat: 'tekst-nie-miesci-sie' });
    zapiszStanPola(polaTekstu, pole, uklad);
    dodajOstrzezenieZnakow(pole.id, fr, ctx, ostrzezenia);
    const elementy = tekstPoLukuNaScene(
      uklad,
      pole.luk,
      ramka,
      pole.styl.wyrownanie ?? 'srodek',
      pole.styl.wyrownaniePionowe ?? 'srodek',
      glify,
      pole.styl.obwodka,
    );
    return uklad.przepelnienie
      ? [{ typ: 'grupa', x: 0, y: 0, przyciecie: ramka, elementy }]
      : elementy;
  }
  const wieleWierszy = pole.wieleWierszy !== false;
  const uklad = ulozDopasowany(
    fr,
    ramka.szer,
    ramka.wys,
    ctx.czcionki,
    wieleWierszy,
    minSkala,
    true,
  );
  if (uklad.przepelnienie) ostrzezenia.push({ pole: pole.id, komunikat: 'tekst-nie-miesci-sie' });
  zapiszStanPola(polaTekstu, pole, uklad);
  dodajOstrzezenieZnakow(pole.id, fr, ctx, ostrzezenia);
  const elementy = tekstNaScene(
    uklad,
    ramka,
    pole.styl.wyrownanie ?? 'lewo',
    pole.styl.wyrownaniePionowe ?? 'poczatek',
    glify,
    pole.styl.obwodka,
  );
  return uklad.przepelnienie
    ? [{ typ: 'grupa', x: 0, y: 0, przyciecie: ramka, elementy }]
    : elementy;
}

export function rysujPole(
  pole: Exclude<Pole, PoleTekst>,
  ramkaPola: Ramka,
  dane: Record<string, string>,
  ctx: KontekstRenderowania,
  glify: Record<string, DefinicjaGlifu>,
  ostrzezenia: Ostrzezenie[],
  symbole: Record<string, DefinicjaSymbolu>,
  polaTekstu?: Record<string, StanPolaTekstu>,
): ElementSceny[] {
  const wartosc = wartoscPola(pole, dane);
  let ramka = ramkaPola;
  switch (pole.typ) {
    case 'wartosc': {
      const fr = [{ tekst: wartosc, styl: pole.styl }];
      const minSkala = minimalnaSkala(pole.styl);
      const w = wnetrzeKsztaltu(pole, ctx);
      if (w) {
        // Treść w prostokącie wpisanym w kształt, odsunięta od obrysu.
        const m = marginesRombu(pole);
        ramka = {
          x: ramka.x + ramka.szer * w.x + m,
          y: ramka.y + ramka.wys * w.y + m,
          szer: Math.max(0, ramka.szer * w.szer - 2 * m),
          wys: Math.max(0, ramka.wys * w.wys - 2 * m),
        };
      }
      const uklad = ulozDopasowany(fr, ramka.szer, ramka.wys, ctx.czcionki, false, minSkala);
      if (uklad.przepelnienie)
        ostrzezenia.push({ pole: pole.id, komunikat: 'tekst-nie-miesci-sie' });
      zapiszStanPola(polaTekstu, pole, uklad);
      dodajOstrzezenieZnakow(pole.id, fr, ctx, ostrzezenia);
      return tekstNaScene(
        uklad,
        ramka,
        pole.styl.wyrownanie ?? 'srodek',
        pole.styl.wyrownaniePionowe ?? 'srodek',
        glify,
        pole.styl.obwodka,
      );
    }
    case 'obraz':
      return rysujPoleObrazu(pole, ramka, dane, ctx, ostrzezenia, [], undefined);
    case 'znaczniki': {
      const s = siatkaZnacznikow(pole.kolumny, pole.rzedy, liczbaZnacznikow(wartosc));
      const liczba = liczbaZnacznikow(wartosc);
      const kolor = pole.kolor ?? CZARNY;
      const wynik: ElementSceny[] = [];
      for (let i = 0; i < liczba; i++) {
        const kol = i % s.kolumny;
        const rz = Math.floor(i / s.kolumny);
        const x = ramka.x + kol * (pole.srednica + pole.odstep);
        const y = ramka.y + rz * (pole.srednica + pole.odstep);
        const o = { kolor, grubosc: pole.grubosc };
        if (pole.ksztalt === 'kolo') {
          const r = pole.srednica / 2;
          wynik.push({ typ: 'okrag', cx: x + r, cy: y + r, r: r - pole.grubosc / 2, obrys: o });
        } else {
          const g = pole.grubosc;
          wynik.push({
            typ: 'prostokat',
            x: x + g / 2,
            y: y + g / 2,
            szer: pole.srednica - g,
            wys: pole.srednica - g,
            obrys: o,
          });
        }
      }
      return wynik;
    }
    case 'wpis': {
      const wynik: ElementSceny[] = [];
      const sufiks = napis(pole.sufiks, dane);
      if (sufiks) {
        const u = ulozTekst([{ tekst: sufiks, styl: pole.styl }], undefined, ctx.czcionki);
        wynik.push(
          ...tekstNaScene(
            u,
            ramka,
            'prawo',
            pole.styl.wyrownaniePionowe ?? 'srodek',
            glify,
            pole.styl.obwodka,
          ),
        );
      }
      // Tekst wpisany w danych (np. stan sakiewki); bez klucza ramka zostaje pusta.
      const wpisany = pole.klucz !== undefined ? (dane[pole.klucz] ?? '').trim() : '';
      if (wpisany !== '') {
        const u = ulozTekst([{ tekst: wpisany, styl: pole.styl }], undefined, ctx.czcionki);
        wynik.push(
          ...tekstNaScene(
            u,
            ramka,
            'lewo',
            pole.styl.wyrownaniePionowe ?? 'srodek',
            glify,
            pole.styl.obwodka,
          ),
        );
      }
      return wynik;
    }
    case 'separator': {
      const kolor = pole.kolor ?? CZARNY;
      const s = obrys({ grubosc: pole.grubosc, kolor, styl: pole.stylLinii });
      // Linia podwójna: dwie linie symetrycznie względem środka pola.
      const polowa = (pelnaGrubosc({ ...pole, styl: pole.stylLinii }) - pole.grubosc) / 2;
      const w = rysujSeparatorOzdobny(
        pole,
        ramka,
        { obrys: s, odsuniecia: pole.stylLinii === 'podwojna' ? [-polowa, polowa] : [0] },
        kolor,
        ctx.elementy,
      );
      Object.assign(symbole, w.symbole);
      for (const id of w.nieznane)
        ostrzezenia.push({ pole: pole.id, komunikat: 'nieznany-element-ozdobny', szczegoly: id });
      return szkicujElementy(w.elementy, pole.szkic);
    }
    case 'tabela':
      return rysujTabele(pole, ramka, dane, ctx, glify, ostrzezenia);
    case 'ikona': {
      if (pole.element) {
        const e = znajdzElement(pole.element, ctx.elementy);
        if (!e || e.kontury.length === 0) {
          ostrzezenia.push({
            pole: pole.id,
            komunikat: 'nieznany-element-ozdobny',
            szczegoly: pole.element,
          });
          const bok = Math.min(pole.rozmiar, ramka.szer, ramka.wys);
          return zastepczyProstokat({
            x: ramka.x + (ramka.szer - bok) / 2,
            y: ramka.y + (ramka.wys - bok) / 2,
            szer: bok,
            wys: bok,
          });
        }
        const wypelniaj = pole.szerokosc !== undefined && pole.wysokosc !== undefined;
        const maxSzer = wypelniaj ? ramka.szer : Math.min(pole.rozmiar, ramka.szer);
        const maxWys = wypelniaj ? ramka.wys : Math.min(pole.rozmiar, ramka.wys);
        const skala = Math.min(maxSzer / e.szer, maxWys / e.wys);
        if (!(skala > 0)) return [];
        const w = e.szer * skala;
        const h = e.wys * skala;
        const dx = ramka.x + (ramka.szer - w) / 2;
        const dy = ramka.y + (ramka.wys - h) / 2;
        symbole[e.id] = symbolZElementu(e);
        return [
          {
            typ: 'symbol',
            klucz: e.id,
            macierz: [skala, 0, 0, skala, dx, dy],
            kolor: pole.kolor ?? CZARNY,
          },
        ];
      }
      const bok = Math.min(pole.rozmiar, ramka.szer, ramka.wys);
      const x = ramka.x + (ramka.szer - bok) / 2;
      const y = ramka.y + (ramka.wys - bok) / 2;
      return [
        {
          typ: 'sciezka',
          kontur: konturIkony(pole.ikona, x, y, bok),
          wypelnienie: pole.kolor ?? CZARNY,
        },
      ];
    }
  }
}
