import type { Mm } from '../model/jednostki';
import {
  MIESZANE_DOMYSLNE,
  wymiaryStrony,
  type Arkusz,
  type UstawieniaDrukarni,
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
import { rezerwaZnacznika, elementyZnacznikowCiecia } from './drukarnia';
import { odcinkiCieciaProstokatow, type Odcinek, ulozPasy, type KartaDoPasow } from './pasy';
import { ulozMaxRects } from './maxrects';
import { egzemplarze } from './rozmieszczanie';
import { type Prostokat } from '../model/geometria';
import type {
  KontekstArkusza,
  OstrzezenieArkusza,
  PozycjaKartyNaStronie,
  WynikArkusza,
  WynikMieszane,
} from './arkuszTypy';
import { dopasujTytul, napis, poleNapisu, type Napis } from './napisyArkusza';
import { symboleWSzarosci, wSkaliSzarosci, type ScenyKart } from './scenyArkusza';
import {
  graniceCiecia,
  liniaCiecia,
  przytnijLinieCiecia,
  nozyczkiNaPoczatkach,
} from './linieCiecia';

/** Identyfikatory kart w kolejności widocznej na kartce (strony, pasy, od lewej) – bez powtórzeń. */
export function kolejnoscWidoczna(m: Pick<WynikMieszane, 'karty'>): string[] {
  return [...new Set(m.karty.map((k) => k.kartaId))];
}

/** Karty kartki w kolejności rozmieszczania własnego: `kolejnosc` arkusza, potem reszta talii. */
export function kolejnoscKart(arkusz: Pick<Arkusz, 'kolejnosc'>, karty: Karta[]): Karta[] {
  const mapa = new Map(karty.map((k) => [k.id, k]));
  const wynik: Karta[] = [];
  for (const id of arkusz.kolejnosc ?? []) {
    const k = mapa.get(id);
    if (k) {
      wynik.push(k);
      mapa.delete(id);
    }
  }
  for (const k of karty) if (mapa.has(k.id)) wynik.push(k);
  return wynik;
}
/**
 * Arkusz w trybie mieszanych rozmiarów: karty o własnych wymiarach ułożone w pasach (`pasy.ts`),
 * wspólne linie cięcia scalone. Tło do slotu i luz nie mają tu zastosowania (karta zajmuje
 * dokładnie swój wymiar), przypięcia slotów, nagłówki ręczne i własny układ są ignorowane.
 */
export function zbudujMieszane(w: {
  arkusz: Arkusz;
  talia: Talia;
  ctx: KontekstArkusza;
  karty: Karta[];
  szablon: (k: Karta) => Szablon | undefined;
  slot: { szerokosc: Mm; wysokosc: Mm };
  obszar: { x: Mm; y: Mm; szer: Mm; wys: Mm };
  tytul: Napis | undefined;
  odstepTytulu: Mm;
  ostrzezenia: OstrzezenieArkusza[];
  scenyKart: ScenyKart;
  drukarnia?: UstawieniaDrukarni;
  odstepDrukarni: Mm;
}): WynikArkusza {
  const {
    arkusz,
    talia,
    ctx,
    szablon,
    slot,
    obszar,
    odstepTytulu,
    ostrzezenia,
    scenyKart,
    drukarnia,
    odstepDrukarni,
  } = w;
  let { tytul } = w;
  const u = arkusz.ustawienia;
  const strona = wymiaryStrony(u);
  const opcje = u.mieszane ?? MIESZANE_DOMYSLNE;
  const stylGrup = u.grupy;
  const rezerwa = drukarnia ? rezerwaZnacznika(drukarnia.spad, drukarnia.znacznikiCiecia) : 0;

  // Grupy talii: każda zaczyna nowy pas, nagłówek nad nim (styl jak w układzie siatki).
  const grupy = stylGrup && talia.grupy && talia.grupy.length > 0 ? talia.grupy : undefined;
  const naglowekGrupy = (g: { naglowek: string; opis?: string }) => ({
    naglowek: napis(g.naglowek, stylGrup!.styl, obszar.szer, ctx.czcionki),
    opis: napis(g.opis ?? '', stylGrup!.stylOpisu, obszar.szer, ctx.czcionki),
  });
  const wysNaglowka = new Map<string, number>();
  for (const g of grupy ?? []) {
    const n = naglowekGrupy(g);
    wysNaglowka.set(g.id, n.naglowek.wys + n.opis.wys + Math.max(stylGrup!.odstepOdKart, rezerwa));
  }
  const grupaKarty = new Map<string, string>();
  for (const g of grupy ?? []) for (const id of g.karty) grupaKarty.set(id, g.id);

  // Egzemplarze w kolejności rozmieszczania (przy „najwięksi” pasy.ts sortuje je sam).
  const uporzadkowane = opcje.kolejnosc === 'wlasna' ? kolejnoscKart(arkusz, w.karty) : w.karty;
  const wejscie: KartaDoPasow[] = egzemplarze(
    uporzadkowane,
    () => ({ kolumny: 1, rzedy: 1 }),
    scenyKart.liczba,
  ).map((e) => {
    const { szer, wys } = wymiaryKarty(szablon(e.karta)!, e.karta);
    const grupaId = grupaKarty.get(e.karta.id);
    return {
      klucz: `${e.karta.id}#${e.numer}`,
      kartaId: e.karta.id,
      numer: e.numer,
      ...(e.czesc ? { czesc: e.czesc } : {}),
      szer,
      wys,
      ...(grupaId ? { grupaId } : {}),
    };
  });
  const pakuj = opcje.pakowanie === 'maxrects' ? ulozMaxRects : ulozPasy;
  const uklad = pakuj(wejscie, {
    obszar,
    odstep: Math.max(opcje.odstep, odstepDrukarni),
    obracaj: opcje.obracaj,
    grupujRozmiary: opcje.grupujRozmiary,
    kolejnosc: opcje.kolejnosc,
    ...(grupy
      ? { grupy: grupy.map((g) => ({ id: g.id, naglowek: wysNaglowka.get(g.id) ?? 0 })) }
      : {}),
  });
  const kartaPoId = new Map(w.karty.map((k) => [k.id, k]));
  // Jedno ostrzeżenie na kartę (nie na każdy egzemplarz).
  for (const kartaId of new Set(uklad.pominiete.map((k) => k.slice(0, k.lastIndexOf('#')))))
    ostrzezenia.push({
      kartaId,
      komunikat: drukarnia ? 'papier-za-maly-na-spad' : 'karta-wieksza-niz-strona',
    });
  const liczbaStron = Math.max(1, uklad.liczbaStron);
  // Współrzędne na stronie (mm od rogu).
  const karty = uklad.karty.map((k) => ({
    ...k,
    x: obszar.x + k.x,
    y: obszar.y + k.y,
    karta: kartaPoId.get(k.kartaId)!,
  }));
  const pasy = uklad.pasy.map((p) => ({
    ...p,
    y: obszar.y + p.y,
    ...(p.naglowek ? { naglowek: { ...p.naglowek, y: obszar.y + p.naglowek.y } } : {}),
  }));
  const wolne = uklad.wolne.map((x) => ({ ...x, x: obszar.x + x.x, y: obszar.y + x.y }));

  // Tytuł: wzdłuż boku obszaru kart.
  let rozmiarTytulu = u.tytul?.styl.rozmiar ?? 0;
  if (u.tytul && tytul && tytul.szer > 0) {
    const limit = u.tytul.polozenie === 'lewo' ? obszar.wys : obszar.szer;
    const d = dopasujTytul(u.tytul, tytul, limit, ctx.czcionki);
    tytul = d.tytul;
    rozmiarTytulu = d.rozmiar;
    if (!d.miesci) ostrzezenia.push({ komunikat: 'tytul-nie-miesci-sie' });
  }

  const strony: Scena[] = [];
  const pozycjeKart: PozycjaKartyNaStronie[] = [];
  const odcinkiStron: Odcinek[][] = [];
  const granice = graniceCiecia(strona, ctx.kalibracja);
  for (let n = 0; n < liczbaStron; n++) {
    const elementy: ElementSceny[] = [];
    const polaNapisow: Prostokat[] = [];
    const glify: Record<string, DefinicjaGlifu>[] = [];
    const symbole: (Record<string, DefinicjaSymbolu> | undefined)[] = [];
    const naStronie = karty.filter((c) => c.strona === n);
    for (const c of naStronie) {
      const s = scenyKart.scena(c.karta, c.numer);
      glify.push(s.glify);
      symbole.push(s.symbole);
      pozycjeKart.push({
        strona: n,
        karta: c.karta,
        numer: c.numer,
        ...(c.czesc !== undefined ? { czesc: c.czesc } : {}),
        x: c.x,
        y: c.y,
        szer: c.szer,
        wys: c.wys,
        obrot: c.obrocona ? 90 : 0,
      });
      // Obrót o 90° zgodnie z ruchem wskazówek: obrócona karta zajmuje (wys × szer) od (x, y).
      elementy.push(
        c.obrocona
          ? { typ: 'grupa', x: c.x + c.szer, y: c.y, obrot: 90, elementy: s.elementy }
          : { typ: 'grupa', x: c.x, y: c.y, elementy: s.elementy },
      );
    }
    // Strefa bezpieczeństwa (np. przycięcie w punkcie foto): karta nie powinna w nią wchodzić.
    const mb = u.marginesBezpieczenstwa ?? 0;
    if (mb > 0) {
      for (const c of naStronie) {
        if (
          c.x < mb - 1e-6 ||
          c.y < mb - 1e-6 ||
          c.x + c.szer > strona.szer - mb + 1e-6 ||
          c.y + c.wys > strona.wys - mb + 1e-6
        )
          ostrzezenia.push({ kartaId: c.kartaId, komunikat: 'karta-w-strefie-przyciecia' });
      }
    }
    const odcinki = drukarnia ? [] : odcinkiCieciaProstokatow(naStronie);
    if (drukarnia) {
      if (drukarnia.znacznikiCiecia) {
        elementy.push(...elementyZnacznikowCiecia(naStronie, drukarnia.spad));
      }
    } else {
      const widoczne = przytnijLinieCiecia(odcinki, granice, u.linie);
      odcinkiStron[strony.length] = widoczne;
      for (const o of widoczne) elementy.push(liniaCiecia(o, u.linie));
    }

    if (u.tytul && tytul) {
      glify.push(tytul.glify);
      const pion = u.tytul.polozenie === 'lewo';
      const x = pion ? obszar.x - odstepTytulu - tytul.wys : obszar.x;
      const y = pion ? obszar.y + obszar.wys : obszar.y - odstepTytulu - tytul.wys;
      elementy.push({
        typ: 'grupa',
        x,
        y,
        ...(pion ? { obrot: -90 } : {}),
        elementy: tytul.elementy,
      });
      polaNapisow.push(poleNapisu(tytul, x, y, pion));
    }
    if (stylGrup) {
      for (const p of pasy.filter((x) => x.strona === n && x.naglowek)) {
        const g = grupy?.find((x) => x.id === p.naglowek!.grupaId);
        if (!g) continue;
        const nag = naglowekGrupy(g);
        if (nag.naglowek.wys + nag.opis.wys + stylGrup.odstepOdKart > p.naglowek!.wys + 1e-6)
          ostrzezenia.push({ komunikat: `naglowek-grupy-nie-miesci-sie:${g.id}` });
        glify.push(nag.naglowek.glify, nag.opis.glify);
        elementy.push({
          typ: 'grupa',
          x: obszar.x,
          y: p.naglowek!.y,
          elementy: nag.naglowek.elementy,
        });
        elementy.push({
          typ: 'grupa',
          x: obszar.x,
          y: p.naglowek!.y + nag.naglowek.wys,
          elementy: nag.opis.elementy,
        });
        polaNapisow.push(
          poleNapisu(nag.naglowek, obszar.x, p.naglowek!.y),
          poleNapisu(nag.opis, obszar.x, p.naglowek!.y + nag.naglowek.wys),
        );
      }
    }
    if (!drukarnia && u.nozyczki)
      elementy.push(
        ...nozyczkiNaPoczatkach(u.nozyczki, odcinki, naStronie, polaNapisow, granice, u.linie),
      );
    strony.push({
      szer: strona.szer,
      wys: strona.wys,
      elementy: u.czarnoBialy ? wSkaliSzarosci(elementy) : elementy,
      glify: polaczGlify(...glify),
      ...symboleSceny(...(u.czarnoBialy ? symbole.map(symboleWSzarosci) : symbole)),
    });
  }
  return {
    strony,
    pozycjeKart,
    rozmieszczenie: { karty: [], regiony: [], liczbaStron, ostrzezenia: [] },
    poczatekSiatki: { x: obszar.x, y: obszar.y },
    slot,
    siatka: { kolumny: 0, rzedy: 0, grupy: false },
    odstepKolumny: () => 0,
    odstepRzedu: () => 0,
    odstep: { x: 0, y: 0 },
    naglowki: [],
    mieszane: { obszar, karty, pasy, wolne, pominiete: uklad.pominiete },
    ...(tytul && u.tytul ? { tytul: { rozmiar: rozmiarTytulu, dlugosc: tytul.szer } } : {}),
    ostrzezenia,
    ...(drukarnia ? {} : { odcinkiCiecia: odcinkiStron }),
  };
}
