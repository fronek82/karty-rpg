import type { Mm } from '../model/jednostki';
import type { LinieCiecia, Nozyczki } from '../model/arkusz';
import { przecinajaSie, type Prostokat } from '../model/geometria';
import { konturIkony } from '../silnik/ikony';
import type { ElementSceny } from '../silnik/scena';
import type { Odcinek } from './pasy';

/** Linie cięcia arkusza: odcinki, wzór kreski, przycinanie do papieru i znaczniki nożyczek. */

/** Odcinki cięcia: każdy bok slotu osobno, wspólne boki sąsiednich kart tylko raz. */
export function odcinkiCiecia(
  karty: {
    x: Mm;
    y: Mm;
    kolumny: number;
    rzedy: number;
    /** Położenie i wymiar samej karty – przy odstępach obrys biegnie wokół niej. */
    karta?: { x: Mm; y: Mm; szer: Mm; wys: Mm };
  }[],
  slot: { szerokosc: Mm; wysokosc: Mm },
  /** Odstępy między kartami własnego układu – karta zajmująca kilka slotów obejmuje też odstępy. */
  odstep: { x: Mm; y: Mm } = { x: 0, y: 0 },
  /** Obrys każdej karty osobno, wokół samej karty (a nie wokół slotu). */
  wokolKarty = false,
): { x1: Mm; y1: Mm; x2: Mm; y2: Mm }[] {
  const mapa = new Map<string, { x1: Mm; y1: Mm; x2: Mm; y2: Mm }>();
  const k = (v: number) => Math.round(v * 1000);
  const dodaj = (x1: Mm, y1: Mm, x2: Mm, y2: Mm) => {
    const klucz = `${k(x1)},${k(y1)},${k(x2)},${k(y2)}`;
    if (!mapa.has(klucz)) mapa.set(klucz, { x1, y1, x2, y2 });
  };
  for (const c of karty) {
    const sz = slot.szerokosc;
    const wy = slot.wysokosc;
    if (wokolKarty || odstep.x > 0 || odstep.y > 0) {
      // Karty z odstępami nie mają wspólnych boków – obrys każdej osobno, wokół samej karty.
      const r = c.karta ?? {
        x: c.x,
        y: c.y,
        szer: c.kolumny * sz + (c.kolumny - 1) * odstep.x,
        wys: c.rzedy * wy + (c.rzedy - 1) * odstep.y,
      };
      dodaj(r.x, r.y, r.x + r.szer, r.y);
      dodaj(r.x, r.y + r.wys, r.x + r.szer, r.y + r.wys);
      dodaj(r.x, r.y, r.x, r.y + r.wys);
      dodaj(r.x + r.szer, r.y, r.x + r.szer, r.y + r.wys);
      continue;
    }
    for (let i = 0; i < c.kolumny; i++) {
      dodaj(c.x + i * sz, c.y, c.x + (i + 1) * sz, c.y);
      dodaj(c.x + i * sz, c.y + c.rzedy * wy, c.x + (i + 1) * sz, c.y + c.rzedy * wy);
    }
    for (let j = 0; j < c.rzedy; j++) {
      dodaj(c.x, c.y + j * wy, c.x, c.y + (j + 1) * wy);
      dodaj(c.x + c.kolumny * sz, c.y + j * wy, c.x + c.kolumny * sz, c.y + (j + 1) * wy);
    }
  }
  return [...mapa.values()].sort(
    (a, b) => a.y1 - b.y1 || a.x1 - b.x1 || a.y2 - b.y2 || a.x2 - b.x2,
  );
}

/** Linia przerywana z wzorem wyśrodkowanym na odcinku (kreski zaczynają i kończą się symetrycznie). */
export function liniaCiecia(o: { x1: Mm; y1: Mm; x2: Mm; y2: Mm }, l: LinieCiecia): ElementSceny {
  const dlugosc = Math.hypot(o.x2 - o.x1, o.y2 - o.y1);
  const okres = l.kreska + l.przerwa;
  if (!(l.kreska > 0) || !(l.przerwa > 0)) {
    // Bez wzoru (np. kreska 0) – linia ciągła.
    return { typ: 'linia', ...o, obrys: { kolor: l.kolor, grubosc: l.grubosc } };
  }
  const n = Math.max(1, Math.floor((dlugosc + l.przerwa) / okres));
  const wzor = n * l.kreska + (n - 1) * l.przerwa;
  const poczatek = (dlugosc - wzor) / 2;
  return {
    typ: 'linia',
    ...o,
    obrys: {
      kolor: l.kolor,
      grubosc: l.grubosc,
      kreska: [l.kreska, l.przerwa],
      fazaKreski: (okres - (poczatek % okres)) % okres,
    },
  };
}
const EPS = 1e-6;
const MARGINES_DRUKARKI: Mm = 5;

export function graniceCiecia(
  papier: { szer: Mm; wys: Mm },
  kalibracja = { x: 0, y: 0 },
): Prostokat {
  // Część wspólna bezpiecznych obszarów podglądu i PDF przesuniętego przez kalibrację.
  return {
    x: MARGINES_DRUKARKI + Math.max(0, -kalibracja.x),
    y: MARGINES_DRUKARKI + Math.max(0, -kalibracja.y),
    szer: papier.szer - 2 * MARGINES_DRUKARKI - Math.abs(kalibracja.x),
    wys: papier.wys - 2 * MARGINES_DRUKARKI - Math.abs(kalibracja.y),
  };
}

function przytnijOdcinek(o: Odcinek, granice: Prostokat, polKreski: Mm): Odcinek | undefined {
  const x1 = Math.max(granice.x + polKreski, o.x1);
  const x2 = Math.min(granice.x + granice.szer - polKreski, o.x2);
  const y1 = Math.max(granice.y + polKreski, o.y1);
  const y2 = Math.min(granice.y + granice.wys - polKreski, o.y2);
  if (x1 <= x2 && y1 <= y2 && (x1 < x2 || y1 < y2)) return { x1, y1, x2, y2 };
  return undefined;
}

export function przytnijLinieCiecia(odcinki: Odcinek[], granice: Prostokat, linie: LinieCiecia) {
  return odcinki.flatMap((o) => {
    const widoczny = przytnijOdcinek(o, granice, linie.grubosc / 2);
    return widoczny ? [widoczny] : [];
  });
}

export function nozyczkiNaPoczatkach(
  n: Nozyczki,
  odcinki: Odcinek[],
  karty: Prostokat[],
  napisy: Prostokat[],
  granice: Prostokat,
  linie: LinieCiecia,
): ElementSceny[] {
  const przeszkody = [...karty, ...napisy];
  const zajete = [...przeszkody];
  const polaIkon: Prostokat[] = [];
  const r = n.rozmiar / 2;
  const polKreski = Math.max(2 * EPS, linie.grubosc / 2);
  const wynik: ElementSceny[] = [];
  for (const o of odcinki) {
    if (!przytnijOdcinek(o, granice, linie.grubosc / 2)) continue;
    const pion = o.x1 === o.x2;
    const poczatek = pion ? o.y1 : o.x1;
    const brzeg = pion ? granice.y : granice.x;
    const stala = pion ? o.x1 : o.y1;
    if (poczatek - brzeg < n.rozmiar - EPS) continue;

    // Tnąc od brzegu, nie można przejść przez wcześniejszą kartę ani napis.
    const dojscie = pion
      ? { x: stala - polKreski, y: brzeg, szer: 2 * polKreski, wys: poczatek - brzeg }
      : { x: brzeg, y: stala - polKreski, szer: poczatek - brzeg, wys: 2 * polKreski };
    if (przeszkody.some((z) => przecinajaSie(z, dojscie))) continue;

    const odstep = Math.max(0, Math.min(n.odstep, poczatek - brzeg - n.rozmiar));
    for (const d of [odstep, 0]) {
      const srodek = poczatek - d - r;
      const pole = pion
        ? { x: stala - r, y: srodek - r, szer: n.rozmiar, wys: n.rozmiar }
        : { x: srodek - r, y: stala - r, szer: n.rozmiar, wys: n.rozmiar };
      if (!wolneNaZnacznik(pole, zajete, granice)) continue;
      if (d > linie.kreska) {
        const koniec = poczatek - d;
        const kreska = pion
          ? { x: stala - polKreski, y: koniec, szer: 2 * polKreski, wys: d }
          : { x: koniec, y: stala - polKreski, szer: d, wys: 2 * polKreski };
        if (polaIkon.some((i) => przecinajaSie(i, kreska))) continue;
        zajete.push(kreska);
        wynik.push(
          liniaCiecia(
            pion ? { ...o, y1: koniec, y2: poczatek } : { ...o, x1: koniec, x2: poczatek },
            linie,
          ),
        );
      }
      wynik.push(
        symbolNozyczek(
          pion ? stala : srodek,
          pion ? srodek : stala,
          pion ? 90 : 0,
          n.rozmiar,
          linie,
        ),
      );
      zajete.push(pole);
      polaIkon.push(pole);
      break;
    }
  }
  return wynik;
}

/**
 * Jeden znacznik arkusza. Na wskazanej linii najpierw próbujemy przedłużenie
 * skrajnego odcinka, potem kolejne wolne przedłużenia i linie dalej. Na koniec próbujemy drugiego końca.
 */
export function nozyczkiNaScenie(
  n: Nozyczki,
  odcinki: { x1: Mm; y1: Mm; x2: Mm; y2: Mm }[],
  pasNaglowkow: Mm,
  linie: LinieCiecia,
  zajete: Prostokat[],
  granice: Prostokat,
): ElementSceny[] | undefined {
  const pion = n.linia === 'pionowa';
  const preferowanyPoczatek = n.strona === 'poczatek';
  const promien = n.rozmiar / 2;
  const goraCiec = odcinki.reduce((gora, o) => Math.min(gora, o.y1, o.y2), Infinity);

  const odcinkiPoLinii = new Map<number, { od: Mm; do: Mm }[]>();
  for (const o of odcinki) {
    if (pion ? o.x1 !== o.x2 : o.y1 !== o.y2) continue;
    const stala = Math.round((pion ? o.x1 : o.y1) * 1000) / 1000;
    const a = pion ? o.y1 : o.x1;
    const b = pion ? o.y2 : o.x2;
    const naLinii = odcinkiPoLinii.get(stala) ?? [];
    naLinii.push({ od: Math.min(a, b), do: Math.max(a, b) });
    odcinkiPoLinii.set(stala, naLinii);
  }
  const wspolrzedne = [...odcinkiPoLinii.keys()].sort((a, b) => a - b);
  if (wspolrzedne[n.indeks] === undefined) return undefined;

  for (const poczatek of [preferowanyPoczatek, !preferowanyPoczatek]) {
    const kierunek = poczatek ? -1 : 1;
    const obrot = pion ? (poczatek ? 90 : -90) : poczatek ? 0 : 180;
    for (const stala of wspolrzedne.slice(n.indeks)) {
      const spojne: { od: Mm; do: Mm }[] = [];
      for (const o of odcinkiPoLinii.get(stala)!.sort((a, b) => a.od - b.od)) {
        const ostatni = spojne.at(-1);
        if (ostatni && o.od <= ostatni.do + EPS) ostatni.do = Math.max(ostatni.do, o.do);
        else spojne.push({ ...o });
      }
      if (!poczatek) spojne.reverse();
      for (const o of spojne) {
        const ciecie = pion
          ? { x1: stala, y1: o.od, x2: stala, y2: o.do }
          : { x1: o.od, y1: stala, x2: o.do, y2: stala };
        if (!przytnijOdcinek(ciecie, granice, linie.grubosc / 2)) continue;
        // Na początku pionowej siatki linia prowadząca kończy się nad nagłówkami.
        const nadSiatka = pion && Math.abs(o.od - goraCiec) < EPS;
        const koniec = poczatek ? o.od - (nadSiatka ? pasNaglowkow : 0) : o.do;
        const brzeg = pion ? granice.y : granice.x;
        const dlugosc = pion ? granice.wys : granice.szer;
        const miejsce = poczatek ? koniec - brzeg : brzeg + dlugosc - koniec;
        if (miejsce < n.rozmiar - EPS) continue;
        const odstepMax = Math.max(0, Math.min(n.odstep, miejsce - n.rozmiar));
        for (const odstep of [odstepMax, 0]) {
          const srodek = koniec + kierunek * (odstep + promien);
          const x = pion ? stala : srodek;
          const y = pion ? srodek : stala;
          const polSzer = odstep > linie.kreska ? Math.max(promien, linie.grubosc / 2) : promien;
          const pole = {
            x: pion ? x - polSzer : Math.min(x - promien, koniec),
            y: pion ? Math.min(y - promien, koniec) : y - polSzer,
            szer: pion ? 2 * polSzer : n.rozmiar + odstep,
            wys: pion ? n.rozmiar + odstep : 2 * polSzer,
          };
          if (!wolneNaZnacznik(pole, zajete, granice)) continue;
          const elementy: ElementSceny[] = [];
          const drugi = koniec + kierunek * odstep;
          const a = Math.min(drugi, koniec);
          const b = Math.max(drugi, koniec);
          if (odstep > linie.kreska)
            elementy.push(
              liniaCiecia(
                pion
                  ? { x1: stala, y1: a, x2: stala, y2: b }
                  : { x1: a, y1: stala, x2: b, y2: stala },
                linie,
              ),
            );
          elementy.push(symbolNozyczek(x, y, obrot, n.rozmiar, linie));
          return elementy;
        }
      }
    }
  }
  return [];
}

function wolneNaZnacznik(pole: Prostokat, zajete: Prostokat[], granice: Prostokat): boolean {
  return (
    pole.x >= granice.x - EPS &&
    pole.y >= granice.y - EPS &&
    pole.x + pole.szer <= granice.x + granice.szer + EPS &&
    pole.y + pole.wys <= granice.y + granice.wys + EPS &&
    !zajete.some((z) => przecinajaSie(z, pole))
  );
}

function symbolNozyczek(x: Mm, y: Mm, obrot: number, r: Mm, linie: LinieCiecia): ElementSceny {
  return {
    typ: 'grupa',
    x,
    y,
    obrot,
    elementy: [
      {
        typ: 'sciezka',
        kontur: konturIkony('nozyczki', -r / 2, -r / 2, r),
        wypelnienie: linie.kolor,
      },
    ],
  };
}

/** Na automatycznej kartce każda ikona leży na przedłużeniu krawędzi własnej karty. */
export function nozyczkiPrzyKartach(
  n: Nozyczki,
  karty: Prostokat[],
  zajeteKarty: Prostokat[],
  granice: Prostokat,
  linie: LinieCiecia,
): ElementSceny[] {
  const wynik: ElementSceny[] = [];
  const zajete = [...zajeteKarty];
  const polowa = n.rozmiar / 2;
  const poczatek = n.strona === 'poczatek';
  const blizsza = n.indeks === 0;
  const ustawienia = [n.linia === 'pionowa', n.linia !== 'pionowa'].flatMap((pion) =>
    [poczatek, !poczatek].flatMap((odPoczatku) =>
      [blizsza, !blizsza].map((blisko) => ({ pion, odPoczatku, blisko })),
    ),
  );
  for (const karta of karty) {
    // Najpierw pełny ustawiony odstęp. Przy ciasnym układzie druga próba z samą ikoną.
    [n.odstep, 0].some((odstep) => {
      for (const { pion, odPoczatku, blisko } of ustawienia) {
        const x = karta.x + ((pion ? blisko : odPoczatku) ? 0 : karta.szer);
        const y = karta.y + ((pion ? odPoczatku : blisko) ? 0 : karta.wys);
        const ciecie = pion
          ? { x1: x, y1: karta.y, x2: x, y2: karta.y + karta.wys }
          : { x1: karta.x, y1: y, x2: karta.x + karta.szer, y2: y };
        if (!przytnijOdcinek(ciecie, granice, linie.grubosc / 2)) continue;
        const kierunek = odPoczatku ? -1 : 1;
        const dx = pion ? 0 : kierunek;
        const dy = pion ? kierunek : 0;
        const cx = x + dx * (odstep + polowa);
        const cy = y + dy * (odstep + polowa);
        const polSzer = odstep > linie.kreska ? Math.max(polowa, linie.grubosc / 2) : polowa;
        const pole = {
          x: pion ? cx - polSzer : Math.min(cx - polowa, x),
          y: pion ? Math.min(cy - polowa, y) : cy - polSzer,
          szer: pion ? 2 * polSzer : n.rozmiar + odstep,
          wys: pion ? n.rozmiar + odstep : 2 * polSzer,
        };
        if (!wolneNaZnacznik(pole, zajete, granice)) continue;
        zajete.push(pole);
        if (odstep > linie.kreska)
          wynik.push(
            liniaCiecia({ x1: x, y1: y, x2: x + dx * odstep, y2: y + dy * odstep }, linie),
          );
        wynik.push(
          symbolNozyczek(
            cx,
            cy,
            pion ? (odPoczatku ? 90 : -90) : odPoczatku ? 0 : 180,
            n.rozmiar,
            linie,
          ),
        );
        return true;
      }
      return false;
    });
  }
  return wynik;
}
