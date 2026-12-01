import { luminancja, skladoweRgb } from '../model/kolory';
import type { DaneZasobow, Projekt } from '../model/projekt';
import { czyDwustronnyWlaczony, rewersKarty } from '../model/rewers';
import {
  czyKontener,
  wszystkieWezly,
  type Karta,
  type PrzypisanieRewersu,
  type Rewers,
  type Szablon,
  type Talia,
  type Wezel,
} from '../model/szablon';
import { dodajZasoby } from './edycja';
import { unikalneId } from './czcionki';
import { opisObrazu } from './obrazy';
import type { Mm } from '../model/jednostki';
import { ZESTAWY_STYLOW } from '../ozdobniki/zestawyStylow';
import {
  duplikujSzablon,
  nazwaKopiiSzablonu,
  zastosujZestawStylu,
  zmienWezel,
  znajdzWezel,
} from './szablon';

export { czyDwustronnyWlaczony, rewersKarty };

export function zrodloRewersuKarty(
  rewersy: ReadonlyMap<string, Rewers>,
  karta: Pick<Karta, 'rewersId'>,
  szablon: Pick<Szablon, 'rewersId'>,
  talia: Pick<Talia, 'rewersId'>,
): { rewers?: Rewers; skad: 'karta' | 'szablon' | 'talia' | 'brak'; wylaczony?: boolean } {
  if (karta.rewersId !== undefined) {
    if (karta.rewersId === null) return { skad: 'karta', wylaczony: true };
    const r = rewersy.get(karta.rewersId);
    return r ? { rewers: r, skad: 'karta' } : { skad: 'brak' };
  }
  if (szablon.rewersId !== undefined) {
    if (szablon.rewersId === null) return { skad: 'szablon', wylaczony: true };
    const r = rewersy.get(szablon.rewersId);
    return r ? { rewers: r, skad: 'szablon' } : { skad: 'brak' };
  }
  if (typeof talia.rewersId === 'string') {
    const r = rewersy.get(talia.rewersId);
    return r ? { rewers: r, skad: 'talia' } : { skad: 'brak' };
  }
  return { skad: 'brak' };
}

export type CelRewersu =
  | { rodzaj: 'wszystkieKarty' }
  | { rodzaj: 'szablon'; id: string }
  | { rodzaj: 'talia'; id: string }
  | { rodzaj: 'karta'; taliaId: string; id: string };

const teraz = () => new Date().toISOString();

/** Gotowe układy tyłu karty w kreatorze („Zacznij od układu”). */
export const UKLADY_TYLU = ['pusty', 'logo', 'wzor', 'ornament'] as const;
export type UkladTylu = (typeof UKLADY_TYLU)[number];

/**
 * Tył karty z kreatora: rozmiar, rogi, kolor i układ startowy – pusta karta, grafika (logo)
 * na środku, wzór na całą kartę albo ramka z ornamentem. Nazwy elementów z i18n wołającego.
 */
export function nowyTyl(
  id: string,
  o: { nazwa: string; szer: Mm; wys: Mm; promien: Mm; tlo: string; uklad: UkladTylu },
  nazwaGrafiki: string,
): Rewers {
  const ciemny = jasnosc(o.tlo) < 0.5;
  const kontrast = ciemny ? '#ffffff' : '#000000';
  const r: Rewers = {
    id,
    nazwa: o.nazwa,
    rozmiar: { tryb: 'mm', szerokosc: o.szer, wysokosc: o.wys },
    promienRogow: o.promien,
    tlo: o.tlo,
    korzen: { id, nazwa: o.nazwa, typ: 'swobodny', dzieci: [] },
  };
  if (o.uklad === 'logo') {
    const bok = Math.round(Math.min(o.szer, o.wys) * 0.5);
    r.korzen = {
      ...r.korzen,
      dzieci: [
        {
          id: `${id}-grafika`,
          nazwa: nazwaGrafiki,
          typ: 'obraz',
          dopasowanie: 'dopasuj',
          szerokosc: { mm: bok },
          wysokosc: { mm: bok },
          pozycja: { x: 0, y: 0, kotwica: 'srodek' },
        },
      ],
    };
  } else if (o.uklad === 'wzor') {
    r.wzorTla = { rodzaj: 'romby', grubosc: 0.4, odstep: 6, kolor: kontrast, krycie: 0.25 };
  } else if (o.uklad === 'ornament') {
    const ozdobny = szablonDoRewersu(
      r,
      zastosujZestawStylu(rewersJakoSzablon(r), ZESTAWY_STYLOW[0]),
    );
    return { ...ozdobny, ramka: { ...ozdobny.ramka!, odsuniecie: 3 } };
  }
  return r;
}

/** Względna jasność koloru `#rrggbb` (0 – czarny, 1 – biały). */
function jasnosc(kolor: string): number {
  const rgb = skladoweRgb(kolor);
  return rgb ? luminancja(rgb) / 255 : 1;
}

export function zmienRewers(p: Projekt, id: string, f: (r: Rewers) => Rewers): Projekt {
  const r = p.rewersy?.find((x) => x.id === id);
  const nowy = r && f(r);
  if (!r || nowy === r) return p;
  return {
    ...p,
    zmieniono: teraz(),
    rewersy: (p.rewersy ?? []).map((x) => (x.id === id ? nowy! : x)),
  };
}

export function rewersJakoSzablon(r: Rewers): Szablon {
  return {
    id: r.id,
    nazwa: r.nazwa,
    rozmiar: r.rozmiar,
    korzen: r.korzen,
    ...(r.tlo !== undefined ? { tlo: r.tlo } : {}),
    ...(r.teksturaTla !== undefined ? { teksturaTla: r.teksturaTla } : {}),
    ...(r.wzorTla ? { wzorTla: structuredClone(r.wzorTla) } : {}),
    ...(r.ramka !== undefined ? { ramka: r.ramka } : {}),
    ...(r.promienRogow !== undefined ? { promienRogow: r.promienRogow } : {}),
    ...(r.postrzepienie !== undefined ? { postrzepienie: structuredClone(r.postrzepienie) } : {}),
    // Teksty przykładowe tyłu (id pola → tekst) – w widoku szablonu jako `przyklad`.
    ...(r.przyklad ? { przyklad: { ...r.przyklad } } : {}),
    ...(r.liniePomocnicze?.length ? { liniePomocnicze: structuredClone(r.liniePomocnicze) } : {}),
  };
}

export function szablonDoRewersu(oryginal: Rewers, s: Szablon): Rewers {
  const wynik: Rewers = {
    id: oryginal.id,
    nazwa: s.nazwa,
    rozmiar: s.rozmiar.tryb === 'mm' ? s.rozmiar : oryginal.rozmiar,
    korzen:
      s.korzen.typ === 'swobodny'
        ? (s.korzen as Rewers['korzen'])
        : { ...oryginal.korzen, dzieci: s.korzen.dzieci },
  };
  if (s.tlo !== undefined) wynik.tlo = s.tlo;
  if (s.teksturaTla !== undefined) wynik.teksturaTla = s.teksturaTla;
  if (s.wzorTla !== undefined) wynik.wzorTla = structuredClone(s.wzorTla);
  const usunietoTeksture = oryginal.teksturaTla !== undefined && s.teksturaTla === undefined;
  if (!usunietoTeksture) {
    if (oryginal.teksturaTryb !== undefined) wynik.teksturaTryb = oryginal.teksturaTryb;
    if (oryginal.teksturaKrycie !== undefined) wynik.teksturaKrycie = oryginal.teksturaKrycie;
    if (oryginal.teksturaZabarwienie !== undefined)
      wynik.teksturaZabarwienie = structuredClone(oryginal.teksturaZabarwienie);
  }
  if (s.ramka !== undefined) wynik.ramka = s.ramka;
  if (s.promienRogow !== undefined) wynik.promienRogow = s.promienRogow;
  if (s.postrzepienie !== undefined) wynik.postrzepienie = structuredClone(s.postrzepienie);
  if (s.liniePomocnicze?.length) wynik.liniePomocnicze = structuredClone(s.liniePomocnicze);
  // Źródło kopii w „Moich szablonach” (Plan S) – edycja tyłu go nie gubi.
  if (oryginal.zrodlo) wynik.zrodlo = { ...oryginal.zrodlo };
  // Przykłady tylko niepuste i tylko istniejących pól tekstu/wartości (bez martwych wpisów).
  const ids = new Set(
    wszystkieWezly(wynik)
      .filter((w) => w.typ === 'tekst' || w.typ === 'wartosc')
      .map((w) => w.id),
  );
  const przyklad = Object.entries(s.przyklad ?? {}).filter(([id, v]) => v !== '' && ids.has(id));
  if (przyklad.length) wynik.przyklad = Object.fromEntries(przyklad);
  return wynik;
}

/**
 * Tył do podglądu w edytorze: pola z tekstem przykładowym (`przyklad`) pokazują go zamiast stałego
 * tekstu. Na kartach i w druku przykłady nie biorą udziału.
 */
export function rewersZPrzykladami(r: Rewers): Rewers {
  const { przyklad, ...bez } = r;
  if (!przyklad) return r;
  const podmien = (w: Wezel): Wezel => {
    if (czyKontener(w)) return { ...w, dzieci: w.dzieci.map(podmien) };
    const v = przyklad[w.id];
    return v && (w.typ === 'tekst' || w.typ === 'wartosc') ? { ...w, tekst: v } : w;
  };
  return { ...bez, korzen: podmien(bez.korzen) as Rewers['korzen'] };
}

export function duplikujRewersWProjekcie(
  p: Projekt,
  id: string,
  sufiks: (n: number) => string,
): { projekt: Projekt; id: string } {
  const lista = p.rewersy ?? [];
  const i = lista.findIndex((x) => x.id === id);
  const r = lista[i];
  if (!r) return { projekt: p, id: '' };
  const noweId = unikalneId(
    `${r.id.replace(/-kopia(-\d+)?$/, '')}-kopia`,
    new Set(lista.map((x) => x.id)),
  );
  const nazwa = nazwaKopiiSzablonu(
    r.nazwa,
    lista.map((x) => x.nazwa),
    sufiks,
  );
  const widok = rewersJakoSzablon(r);
  const duplikat = duplikujSzablon(widok, noweId, nazwa);
  // Przykłady tyłu są po id pól – kopia dostaje je pod nowymi id (to samo drzewo, ta sama kolejność).
  if (r.przyklad) {
    const stare = wszystkieWezly(widok);
    const nowe = wszystkieWezly(duplikat);
    const przyklad: Record<string, string> = {};
    stare.forEach((w, n) => {
      const v = r.przyklad![w.id];
      if (v !== undefined && nowe[n]) przyklad[nowe[n].id] = v;
    });
    duplikat.przyklad = przyklad;
  }
  const skopiowany = szablonDoRewersu(r, duplikat);
  const kopia: Rewers = { ...skopiowany, id: noweId, nazwa };
  const rewersy = [...lista];
  rewersy.splice(i + 1, 0, kopia);
  return { projekt: { ...p, zmieniono: teraz(), rewersy }, id: noweId };
}

/**
 * Przód, z którego tył bierze dane kart (pola o tej samej nazwie): szablon z tym tyłem, potem
 * szablon pierwszej karty z tym tyłem (na karcie, szablonie albo talii). Brak – `undefined`.
 */
export function przodRewersu(p: Projekt, id: string): Szablon | undefined {
  const przypisany = p.szablony.find((s) => s.rewersId === id);
  if (przypisany) return przypisany;
  const szablony = new Map(p.szablony.map((s) => [s.id, s]));
  const rewersy = new Map((p.rewersy ?? []).map((r) => [r.id, r]));
  for (const talia of p.talie)
    for (const karta of talia.karty) {
      const s = szablony.get(karta.szablonId);
      if (s && rewersKarty(rewersy, karta, s, talia)?.id === id) return s;
    }
  return undefined;
}

export function ustawStalyObrazRewersu(
  p: Projekt,
  dane: DaneZasobow,
  rewersId: string,
  poleId: string,
  plik: string,
  obraz: { dane: Uint8Array; szerokosc: number; wysokosc: number },
): { projekt: Projekt; dane: DaneZasobow } {
  const r = p.rewersy?.find((x) => x.id === rewersId);
  const pole = r && znajdzWezel(rewersJakoSzablon(r), poleId);
  if (!r || pole?.typ !== 'obraz' || pole.klucz) return { projekt: p, dane };
  const zajete = new Set([...p.zasoby.map((z) => z.id), ...dane.keys()]);
  const opis = opisObrazu(plik, obraz.dane, obraz, zajete);
  const wynik = dodajZasoby(p, dane, [{ opis, dane: obraz.dane }]);
  const projekt = zmienRewers(wynik.projekt, rewersId, (rev) =>
    szablonDoRewersu(
      rev,
      zmienWezel(rewersJakoSzablon(rev), poleId, () => ({ ...pole, zasob: opis.id })),
    ),
  );
  return { projekt, dane: wynik.dane };
}

export function ustawTekstureRewersu(
  p: Projekt,
  dane: DaneZasobow,
  rewersId: string,
  plik: string,
  obraz: { dane: Uint8Array; szerokosc: number; wysokosc: number },
): { projekt: Projekt; dane: DaneZasobow } {
  const r = p.rewersy?.find((x) => x.id === rewersId);
  if (!r) return { projekt: p, dane };
  const zajete = new Set([...p.zasoby.map((z) => z.id), ...dane.keys()]);
  const opis = opisObrazu(plik, obraz.dane, obraz, zajete);
  const wynik = dodajZasoby(p, dane, [{ opis, dane: obraz.dane }]);
  const projekt = zmienRewers(wynik.projekt, rewersId, (rev) => ({
    ...rev,
    teksturaTla: opis.id,
  }));
  return { projekt, dane: wynik.dane };
}

export function przypiszRewers(
  p: Projekt,
  cel: CelRewersu,
  id: PrzypisanieRewersu | undefined,
): Projekt {
  if (typeof id === 'string' && !p.rewersy?.some((r) => r.id === id)) return p;
  const przypisz = <T extends { rewersId?: PrzypisanieRewersu }>(x: T): T => {
    if (x.rewersId === id) return x;
    const y = { ...x };
    if (id === undefined) delete y.rewersId;
    else y.rewersId = id;
    return y;
  };
  const szablony =
    cel.rodzaj === 'szablon'
      ? p.szablony.map((s) => (s.id === cel.id ? przypisz(s) : s))
      : p.szablony;
  const talie =
    cel.rodzaj === 'szablon'
      ? p.talie
      : p.talie.map((t) => {
          if (cel.rodzaj === 'talia') return t.id === cel.id ? przypisz(t) : t;
          if (cel.rodzaj === 'karta' && t.id !== cel.taliaId) return t;
          const karty = t.karty.map((k) =>
            cel.rodzaj === 'wszystkieKarty' || k.id === cel.id ? przypisz(k) : k,
          );
          return karty.some((k, i) => k !== t.karty[i]) ? { ...t, karty } : t;
        });
  if (!szablony.some((s, i) => s !== p.szablony[i]) && !talie.some((t, i) => t !== p.talie[i]))
    return p;
  return { ...p, szablony, talie, zmieniono: teraz() };
}

export function przypiszRewersKartom(
  p: Projekt,
  taliaId: string,
  kartaIds: readonly string[],
  id: PrzypisanieRewersu | undefined,
): Projekt {
  return kartaIds.reduce(
    (akt, kId) => przypiszRewers(akt, { rodzaj: 'karta', taliaId, id: kId }, id),
    p,
  );
}
