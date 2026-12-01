import { elementyZnacznikowCiecia } from './drukarnia';
import type { Mm } from '../model/jednostki';
import {
  type Arkusz,
  type UstawieniaDrukarni,
  wymiaryUkladu,
  polozenieKarty,
} from '../model/arkusz';
import { wymiaryKarty, type Karta, type Szablon, type Talia } from '../model/szablon';
import {
  polaczGlify,
  type DefinicjaSymbolu,
  type DefinicjaGlifu,
  type ElementSceny,
  type Scena,
  symboleSceny,
} from '../silnik/scena';
import { scalOdcinkiCiecia, type Odcinek } from './pasy';
import { egzemplarze, rozmiescKarty } from './rozmieszczanie';
import { type Prostokat } from '../model/geometria';
import type { UkladArkusza } from '../model/arkusz';
import type {
  KontekstArkusza,
  OstrzezenieArkusza,
  PozycjaKartyNaStronie,
  WynikArkusza,
} from './arkuszTypy';
import { dopasujTytul, napis, poleNapisu, type Napis } from './napisyArkusza';
import { symboleWSzarosci, wSkaliSzarosci, type ScenyKart } from './scenyArkusza';
import {
  liniaCiecia,
  nozyczkiNaScenie,
  odcinkiCiecia,
  przytnijLinieCiecia,
  nozyczkiNaPoczatkach,
  nozyczkiPrzyKartach,
} from './linieCiecia';

/**
 * Arkusz w układzie siatki slotów (`zbudujArkusz` poza mieszanymi rozmiarami i pojedynczą kartą
 * drukarni): plan siatki (grupy, nagłówki, rozmieszczenie, tytuł) i sceny kolejnych stron.
 */

/** Dane wspólne dla planu siatki i budowy stron. */
export interface WejscieSiatki {
  arkusz: Arkusz;
  talia: Talia;
  ctx: KontekstArkusza;
  karty: Karta[];
  szablon: (k: Karta) => Szablon | undefined;
  slot: { szerokosc: Mm; wysokosc: Mm };
  /** Obszar kart: strona minus marginesy i pas tytułu. */
  obszar: { x: Mm; y: Mm; szer: Mm; wys: Mm };
  tytul: Napis | undefined;
  odstepTytulu: Mm;
  /** Własny układ (bez trybu drukarni). */
  uklad: UkladArkusza | undefined;
  drukarnia: UstawieniaDrukarni | undefined;
  rezerwa: Mm;
  odstepDrukarni: Mm;
  margPrawo: Mm;
  margDol: Mm;
  strona: { szer: Mm; wys: Mm };
  granice: Prostokat;
  recznaSiatka: boolean;
  ostrzezenia: OstrzezenieArkusza[];
  scenyKart: ScenyKart;
}

/** Plan siatki: pas nagłówków, odstępy, początek i wymiar siatki, rozmieszczenie kart, tytuł. */
export function planujSiatke(w: WejscieSiatki) {
  const {
    arkusz,
    talia,
    ctx,
    karty,
    szablon,
    slot,
    obszar,
    uklad,
    drukarnia,
    rezerwa,
    odstepDrukarni,
    margPrawo,
    margDol,
    strona,
    ostrzezenia,
    scenyKart,
  } = w;
  let { tytul } = w;
  const u = arkusz.ustawienia;

  // Grupy: wysokość pasa nagłówków zależy od szerokości grup, a ta od liczby rzędów – dwa przybliżenia.
  const grupy =
    !uklad && u.grupy && talia.grupy && talia.grupy.length > 0 ? talia.grupy : undefined;
  const lista = egzemplarze(
    karty,
    (k) => {
      if (szablon(k)!.rozmiar.tryb === 'mm') return { kolumny: 1, rzedy: 1 };
      const { szer, wys } = wymiaryKarty(szablon(k)!, k);
      // Karta mniejsza niż slot zajmuje cały slot (inaczej rozmiar 0 dałby nakładanie).
      return {
        kolumny: Math.max(1, Math.round(szer / slot.szerokosc)),
        rzedy: Math.max(1, Math.round(wys / slot.wysokosc)),
      };
    },
    scenyKart.liczba,
  );
  const odstep = drukarnia
    ? { x: odstepDrukarni, y: odstepDrukarni }
    : { x: uklad?.odstepPoziomy ?? 0, y: uklad?.odstepPionowy ?? 0 };
  let pas = 0;
  if (grupy && u.grupy) {
    const odstepOdKart = Math.max(u.grupy.odstepOdKart, rezerwa);
    for (let i = 0; i < 2; i++) {
      const rzedy = Math.max(
        1,
        Math.floor((obszar.wys - pas + odstep.y) / (slot.wysokosc + odstep.y) + 1e-6),
      );
      pas = 0;
      for (const g of grupy) {
        const sloty = lista
          .filter((e) => g.karty.includes(e.karta.id))
          .reduce((s, e) => s + e.kolumny * e.rzedy, 0);
        const szer = Math.max(1, Math.ceil(sloty / rzedy)) * slot.szerokosc;
        const h =
          napis(g.naglowek, u.grupy.styl, szer, ctx.czcionki).wys +
          napis(g.opis ?? '', u.grupy.stylOpisu, szer, ctx.czcionki).wys;
        pas = Math.max(pas, h + odstepOdKart);
      }
    }
  }

  // Ręczne nagłówki grup (edytor kartki): pas nad siatką i odstępy przesuwające kolumny.
  const naglowki =
    !uklad && !grupy && u.grupy && arkusz.naglowki && arkusz.naglowki.length > 0
      ? arkusz.naglowki
      : undefined;
  const stylGrup = u.grupy;
  if (naglowki && stylGrup) {
    const odstepOdKart = Math.max(stylGrup.odstepOdKart, rezerwa);
    // Nagłówek bez tekstu i opisu to sam odstęp przed grupą – nie zajmuje pasa nad siatką.
    for (const h of naglowki.filter((x) => x.naglowek.trim() || x.opis?.trim())) {
      const szer = h.kolumny * slot.szerokosc;
      const wys =
        napis(h.naglowek, stylGrup.styl, szer, ctx.czcionki).wys +
        napis(h.opis ?? '', stylGrup.stylOpisu, szer, ctx.czcionki).wys;
      pas = Math.max(pas, wys + odstepOdKart);
    }
  }
  const odstepKolumny = (s: number, kolumna: number): Mm =>
    kolumna * odstep.x +
    (naglowki ?? [])
      .filter((h) => h.strona === s && h.kolumna <= kolumna)
      .reduce((suma, h) => suma + (h.odstepPrzed ?? 0), 0);
  const odstepRzedu = (rzad: number): Mm => rzad * odstep.y;
  const najwiekszyOdstep = Math.max(
    0,
    ...(naglowki ?? []).map((h) =>
      (naglowki ?? [])
        .filter((x) => x.strona === h.strona)
        .reduce((suma, x) => suma + (x.odstepPrzed ?? 0), 0),
    ),
  );

  const poczatek = uklad
    ? { x: uklad.lewo, y: uklad.gora }
    : drukarnia
      ? { x: obszar.x, y: obszar.y + pas }
      : (u.poczatekSiatki ?? { x: obszar.x, y: obszar.y + pas });
  // Własny układ – siatka dokładnie kolumny × rzędy; tryb drukarni – uwzględnia odstępy między kartami.
  const dostepnaSzer = strona.szer - margPrawo - poczatek.x - najwiekszyOdstep;
  const dostepnaWys = strona.wys - margDol - poczatek.y;
  const siatka = uklad
    ? {
        szer: uklad.kolumny * slot.szerokosc,
        wys: uklad.rzedy * slot.wysokosc,
        slot,
      }
    : drukarnia
      ? {
          szer:
            Math.max(
              0,
              Math.floor((dostepnaSzer + odstep.x) / (slot.szerokosc + odstep.x) + 1e-6),
            ) * slot.szerokosc,
          wys:
            Math.max(0, Math.floor((dostepnaWys + odstep.y) / (slot.wysokosc + odstep.y) + 1e-6)) *
            slot.wysokosc,
          slot,
        }
      : {
          // Odstępy między grupami zabierają miejsce w poziomie (najwięcej na którejkolwiek stronie).
          szer: dostepnaSzer,
          wys: dostepnaWys,
          slot,
        };
  if (uklad) {
    const w = wymiaryUkladu(uklad, slot, strona);
    if (w.prawo < -1e-6 || w.dol < -1e-6) ostrzezenia.push({ komunikat: 'uklad-poza-papierem' });
  }
  const siatkaDlaRozmieszczenia =
    drukarnia && grupy
      ? {
          szer: Math.max(0, dostepnaSzer + odstep.x),
          wys: Math.max(0, dostepnaWys + odstep.y),
          slot: {
            szerokosc: slot.szerokosc + odstep.x,
            wysokosc: slot.wysokosc + odstep.y,
          },
        }
      : siatka;
  const rozmieszczenie = rozmiescKarty(lista, siatkaDlaRozmieszczenia, {
    ...(!drukarnia && arkusz.przypiete ? { przypiete: arkusz.przypiete } : {}),
    ...(grupy && u.grupy
      ? {
          grupy: {
            lista: grupy.map((g) => ({ id: g.id, kartyIds: g.karty })),
            odstep: drukarnia ? Math.max(0, u.grupy.odstep - odstep.x) : u.grupy.odstep,
          },
        }
      : {}),
  });
  for (const o of rozmieszczenie.ostrzezenia) ostrzezenia.push({ komunikat: o });
  const rzedySiatki = Math.max(0, Math.floor(siatka.wys / slot.wysokosc + 1e-6));
  const kolumnySiatki = Math.max(0, Math.floor(siatka.szer / slot.szerokosc + 1e-6));
  // Strona za mała na choćby jeden slot (np. karta ze spadem większa niż papier) – ostrzeżenie kartki.
  if (rzedySiatki < 1 || kolumnySiatki < 1)
    ostrzezenia.push({
      komunikat: drukarnia ? 'papier-za-maly-na-spad' : 'brak-slotow-na-stronie',
    });

  let rozmiarTytulu = u.tytul?.styl.rozmiar ?? 0;
  // Tytuł nie dłuższy niż bok siatki (minus miejsce na nożyczki na tej samej krawędzi).
  if (u.tytul && tytul && tytul.szer > 0) {
    const n = drukarnia ? undefined : u.nozyczki;
    const zapas = n ? n.rozmiar / 2 + 1 : 0;
    let limit: Mm;
    if (u.tytul.polozenie === 'lewo') {
      limit = rzedySiatki * slot.wysokosc + Math.max(0, rzedySiatki - 1) * odstep.y;
      if (n?.linia === 'pozioma' && n.strona === 'poczatek' && n.indeks <= rzedySiatki)
        limit = Math.min(limit, (rzedySiatki - n.indeks) * slot.wysokosc - zapas);
    } else {
      limit = kolumnySiatki * slot.szerokosc + Math.max(0, kolumnySiatki - 1) * odstep.x;
      if (n?.linia === 'pionowa' && n.strona === 'poczatek' && n.indeks <= kolumnySiatki)
        limit = Math.min(limit, n.indeks * slot.szerokosc - zapas);
    }
    const d = dopasujTytul(u.tytul, tytul, limit, ctx.czcionki);
    tytul = d.tytul;
    rozmiarTytulu = d.rozmiar;
    if (!d.miesci) ostrzezenia.push({ komunikat: 'tytul-nie-miesci-sie' });
  }
  return {
    grupy,
    odstep,
    pas,
    naglowki,
    stylGrup,
    odstepKolumny,
    odstepRzedu,
    poczatek,
    siatka,
    rozmieszczenie,
    rzedySiatki,
    tytul,
    rozmiarTytulu,
  };
}

export type PlanSiatki = ReturnType<typeof planujSiatke>;

/** Sceny stron siatki z położeniami kart, liniami cięcia, tytułem, nagłówkami i nożyczkami. */
export function zbudujStronySiatki(w: WejscieSiatki, plan: PlanSiatki) {
  const {
    arkusz,
    ctx,
    szablon,
    slot,
    odstepTytulu,
    uklad,
    drukarnia,
    strona,
    granice,
    recznaSiatka,
    ostrzezenia,
    scenyKart,
  } = w;
  const {
    grupy,
    odstep,
    pas,
    naglowki,
    stylGrup,
    odstepKolumny,
    odstepRzedu,
    poczatek,
    rozmieszczenie,
    rzedySiatki,
    tytul,
  } = plan;
  const u = arkusz.ustawienia;
  const dop = u.dopasowanie;

  const strony: Scena[] = [];
  const pozycjeKart: PozycjaKartyNaStronie[] = [];
  const odcinkiStron: Odcinek[][] = [];
  const geometriaNaglowkow: WynikArkusza['naglowki'] = [];
  const liczbaStron = Math.max(
    rozmieszczenie.liczbaStron,
    drukarnia ? 1 : (arkusz.liczbaStron ?? 0),
  );
  for (let n = 0; n < liczbaStron; n++) {
    const elementy: ElementSceny[] = [];
    const polaNapisow: Prostokat[] = [];
    const glify: Record<string, DefinicjaGlifu>[] = [];
    const symbole: (Record<string, DefinicjaSymbolu> | undefined)[] = [];
    const naStronie = rozmieszczenie.karty.filter((c) => c.strona === n);
    const prostokaty = naStronie.map((c) => {
      const x = poczatek.x + c.xRegionu + odstepKolumny(n, c.kolumna) + c.kolumna * slot.szerokosc;
      const y = poczatek.y + c.rzad * slot.wysokosc + odstepRzedu(c.rzad);
      // Karta na środku obszaru swoich slotów (z odstępami między nimi) – bez skalowania:
      // karta w mm mniejsza niż slot albo karta wieloslotowa przy odstępach własnego układu.
      const { szer, wys } = wymiaryKarty(szablon(c.karta)!, c.karta);
      const obszarX = c.kolumny * slot.szerokosc + (c.kolumny - 1) * odstep.x;
      const obszarY = c.rzedy * slot.wysokosc + (c.rzedy - 1) * odstep.y;
      return {
        x,
        y,
        kolumny: c.kolumny,
        rzedy: c.rzedy,
        karta: {
          ...polozenieKarty({ x, y, szer: obszarX, wys: obszarY }, { szer, wys }, dop),
          szer,
          wys,
        },
        obszar: { x, y, szer: obszarX, wys: obszarY },
      };
    });
    // Tło do krawędzi slotu: przy przesunięciu druku względem perforacji nie widać papieru.
    // Wszystkie tła przed kartami – tło sąsiedniego slotu nie zakryje wystającej (≤ 0,5 mm) karty.
    if (!drukarnia && dop?.tloDoSlotu)
      naStronie.forEach((c, i) => {
        const sz = szablon(c.karta)!;
        const ob = prostokaty[i]!.obszar;
        if (sz.tlo)
          elementy.push({
            typ: 'prostokat',
            x: ob.x,
            y: ob.y,
            szer: ob.szer,
            wys: ob.wys,
            ...(sz.promienRogow ? { promien: sz.promienRogow } : {}),
            wypelnienie: sz.tlo,
          });
      });
    naStronie.forEach((c, i) => {
      const s = scenyKart.scena(c.karta, c.numer);
      glify.push(s.glify);
      symbole.push(s.symbole);
      const k = prostokaty[i]!.karta;
      pozycjeKart.push({
        strona: n,
        karta: c.karta,
        numer: c.numer,
        ...(c.czesc !== undefined ? { czesc: c.czesc } : {}),
        x: k.x,
        y: k.y,
        szer: k.szer,
        wys: k.wys,
        obszar: prostokaty[i]!.obszar,
        obrot: 0,
      });
      elementy.push({ typ: 'grupa', x: k.x, y: k.y, elementy: s.elementy });
    });
    // Strefa bezpieczeństwa (np. przycięcie w punkcie foto): karta nie powinna w nią wchodzić.
    const mb = u.marginesBezpieczenstwa ?? 0;
    if (mb > 0) {
      naStronie.forEach((c, i) => {
        const k = prostokaty[i]!.karta;
        if (
          k.x < mb - 1e-6 ||
          k.y < mb - 1e-6 ||
          k.x + k.szer > strona.szer - mb + 1e-6 ||
          k.y + k.wys > strona.wys - mb + 1e-6
        )
          ostrzezenia.push({ kartaId: c.karta.id, komunikat: 'karta-w-strefie-przyciecia' });
      });
    }
    const odcinki = drukarnia
      ? []
      : uklad && !uklad.linieCiecia
        ? []
        : odcinkiCiecia(prostokaty, slot, odstep, dop?.linie === 'karta');
    if (drukarnia) {
      if (drukarnia.znacznikiCiecia) {
        elementy.push(
          ...elementyZnacznikowCiecia(
            prostokaty.map((p) => p.karta),
            drukarnia.spad,
          ),
        );
      }
    } else {
      const widoczne = przytnijLinieCiecia(odcinki, granice, u.linie);
      odcinkiStron[strony.length] = widoczne;
      for (const o of widoczne) elementy.push(liniaCiecia(o, u.linie));
    }

    const dolSiatki = poczatek.y + rzedySiatki * slot.wysokosc + odstepRzedu(rzedySiatki - 1);
    if (u.tytul && tytul) {
      glify.push(tytul.glify);
      const pion = u.tytul.polozenie === 'lewo';
      const x = pion ? poczatek.x - odstepTytulu - tytul.wys : poczatek.x;
      const y = pion ? dolSiatki : poczatek.y - pas - odstepTytulu - tytul.wys;
      elementy.push({
        typ: 'grupa',
        x,
        y,
        ...(pion ? { obrot: -90 } : {}),
        elementy: tytul.elementy,
      });
      polaNapisow.push(poleNapisu(tytul, x, y, pion));
    }
    if (grupy && u.grupy) {
      for (const r of rozmieszczenie.regiony.filter((r) => r.strona === n)) {
        const g = grupy.find((x) => x.id === r.grupaId);
        if (!g) continue;
        const szer = r.kolumny * slot.szerokosc;
        const naglowek = napis(g.naglowek, u.grupy.styl, szer, ctx.czcionki);
        const opis = napis(g.opis ?? '', u.grupy.stylOpisu, szer, ctx.czcionki);
        glify.push(naglowek.glify, opis.glify);
        if (naglowek.wys + opis.wys + u.grupy.odstepOdKart > pas + 1e-6) {
          ostrzezenia.push({ komunikat: `naglowek-grupy-nie-miesci-sie:${g.id}` });
        }
        const x = poczatek.x + r.x;
        const y = poczatek.y - pas;
        elementy.push({ typ: 'grupa', x, y, elementy: naglowek.elementy });
        elementy.push({ typ: 'grupa', x, y: y + naglowek.wys, elementy: opis.elementy });
        polaNapisow.push(poleNapisu(naglowek, x, y), poleNapisu(opis, x, y + naglowek.wys));
      }
    }
    if (naglowki && stylGrup) {
      for (const h of naglowki.filter((x) => x.strona === n)) {
        const szer = h.kolumny * slot.szerokosc;
        const naglowek = napis(h.naglowek, stylGrup.styl, szer, ctx.czcionki);
        const opis = napis(h.opis ?? '', stylGrup.stylOpisu, szer, ctx.czcionki);
        const x = poczatek.x + odstepKolumny(n, h.kolumna) + h.kolumna * slot.szerokosc;
        const y = poczatek.y - pas;
        if (h.naglowek.trim() || h.opis?.trim()) {
          glify.push(naglowek.glify, opis.glify);
          elementy.push({ typ: 'grupa', x, y, elementy: naglowek.elementy });
          elementy.push({ typ: 'grupa', x, y: y + naglowek.wys, elementy: opis.elementy });
          polaNapisow.push(poleNapisu(naglowek, x, y), poleNapisu(opis, x, y + naglowek.wys));
        }
        geometriaNaglowkow.push({
          id: h.id,
          strona: n,
          x,
          y,
          szer,
          wys: Math.max(pas - stylGrup.odstepOdKart, naglowek.wys + opis.wys),
        });
      }
    }
    if (!uklad && !drukarnia && u.nozyczki && odcinki.length > 0) {
      const zajete = prostokaty.flatMap((p) => (dop?.tloDoSlotu ? [p.karta, p.obszar] : [p.karta]));
      if (u.poczatekSiatki) {
        const znacznik = nozyczkiNaScenie(
          u.nozyczki,
          odcinki,
          pas,
          u.linie,
          [...zajete, ...polaNapisow],
          granice,
        );
        if (znacznik) elementy.push(...znacznik);
        else
          ostrzezenia.push({
            komunikat: `nozyczki-poza-siatka:${u.nozyczki.linia}:${u.nozyczki.indeks}`,
          });
      } else if (recznaSiatka) {
        elementy.push(
          ...nozyczkiNaPoczatkach(
            u.nozyczki,
            scalOdcinkiCiecia(odcinki),
            zajete,
            polaNapisow,
            granice,
            u.linie,
          ),
        );
      } else {
        const ciecie = prostokaty.map((p) => (dop?.linie === 'karta' ? p.karta : p.obszar));
        elementy.push(
          ...nozyczkiPrzyKartach(u.nozyczki, ciecie, [...zajete, ...polaNapisow], granice, u.linie),
        );
      }
    }
    strony.push({
      szer: strona.szer,
      wys: strona.wys,
      elementy: u.czarnoBialy ? wSkaliSzarosci(elementy) : elementy,
      glify: polaczGlify(...glify),
      ...symboleSceny(...(u.czarnoBialy ? symbole.map(symboleWSzarosci) : symbole)),
    });
  }
  return { strony, pozycjeKart, odcinkiStron, geometriaNaglowkow };
}
