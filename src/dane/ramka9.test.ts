import { readFileSync } from 'node:fs';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { beforeAll, describe, expect, it } from 'vitest';
import { WERSJA_SCHEMATU, type DaneZasobow, type OpisObrazu, type Projekt } from '../model/projekt';
import type { Szablon } from '../model/szablon';
import { importujSvg, type ElementOzdobny } from '../ozdobniki';
import { pakietMausritter } from '../pakiety/mausritter';
import {
  dodajSzablon,
  eksportujProjekt,
  eksportujSzablon,
  importujProjekt,
  importujOzdobnik,
  importujSzablon,
  spakujOzdobnik,
} from './archiwum';
import {
  elementyProjektu,
  ramka9Domyslna,
  zasobyObrazowSzablonu,
  zmienionyElement,
} from './biblioteka';
import { dodajZasoby } from './edycja';
import { obrazyCzarnoBialych } from '../ui/szareObrazy';
import type { ZasobyPakietu } from '../ui/zasoby';
import { projektZPakietu } from './pakiet';
import { migruj, ostrzezeniaProjektu, przygotujProjekt } from './schemat';
import { dodajElement } from './__testy__/pomoc';

const czcionka = async (plik: string) => new Uint8Array(readFileSync(`public/czcionki/${plik}`));
const obraz = async () =>
  new Uint8Array(readFileSync('src/pakiety/mausritter/obrazy/zastepczy.png'));
const PNG = new Uint8Array(readFileSync('testy/zasoby/ramka-testowa.png'));
const opisPng = (id: string): OpisObrazu => ({
  rodzaj: 'obraz',
  id,
  nazwa: `${id}.png`,
  format: 'png',
  szerokosc: 120,
  wysokosc: 120,
});

let baza: Projekt;
let zasoby: DaneZasobow;
beforeAll(async () => {
  ({ projekt: baza, zasoby } = await projektZPakietu(pakietMausritter, czcionka, obraz, 'p1'));
});

/** Element ramki 9-slice z obrazu PNG (bez konturów; wymiary w pikselach obrazu). */
const ramkaZObrazu = (o: OpisObrazu): Omit<ElementOzdobny, 'id' | 'nazwa'> => ({
  rodzaj: 'ramka9',
  szer: o.szerokosc,
  wys: o.wysokosc,
  kontury: [],
  ramka9: ramka9Domyslna({ typ: 'obraz', zasob: o.id }, o.szerokosc, o.wysokosc),
});

/** Projekt z PNG w zasobach, ramką 9-slice z PNG i drugą z SVG oraz szablonem, który ich używa. */
function projektZRamkami(): { p: Projekt; d: DaneZasobow; szablon: Szablon } {
  const w = dodajZasoby(baza, zasoby, [{ opis: opisPng('ramka-testowa'), dane: PNG }]);
  let p = dodajElement(w.projekt, 'Ramka PNG', ramkaZObrazu(opisPng('ramka-testowa'))).projekt;
  const svg = importujSvg(readFileSync('testy/zasoby/gwiazdka.svg', 'utf8'), {
    rodzaj: 'ramka9',
  }).element;
  p = dodajElement(p, 'Ramka SVG', {
    ...svg,
    rodzaj: 'ramka9',
    ramka9: ramka9Domyslna({ typ: 'svg' }, svg.szer, svg.wys),
  }).projekt;
  const szablon: Szablon = {
    id: 'z-ramka',
    nazwa: 'Z ramką',
    rozmiar: { tryb: 'mm', szerokosc: 63, wysokosc: 88 },
    ramka: {
      grubosc: 0.3,
      kolor: '#000000',
      ozdoba: { rodzaj: 'ramka9', element: 'wl:Ramka-PNG', grubosc: 2.5 },
    },
    korzen: {
      id: 'korzen',
      typ: 'kolumna',
      dzieci: [
        {
          id: 'panel',
          typ: 'tekst',
          tekst: 'x',
          styl: { czcionka: 'tresc', rozmiar: 3 },
          ozdoba: { rodzaj: 'ramka9', element: 'wl:Ramka-SVG', grubosc: 2, kolor: '#112233' },
        },
      ],
    },
  };
  return { p: { ...p, szablony: [...p.szablony, szablon] }, d: w.dane, szablon };
}

describe('niezależna paczka ozdobnika', () => {
  it('odrzuca uszkodzony plik, brak obrazu i nierozpoznaną wersję', () => {
    const opis = opisPng('ramka-testowa');
    const element: ElementOzdobny = { ...ramkaZObrazu(opis), id: 'wl:Ramka', nazwa: 'Ramka' };
    const pliki = unzipSync(spakujOzdobnik(element, { opis, dane: PNG }));
    expect(Array.from(importujOzdobnik(zipSync(pliki)).dane.keys())).toEqual(['ramka-testowa']);
    const wadliwa = { ...pliki };
    const obraz = Object.keys(wadliwa).find((n) => n.startsWith('zasoby/'))!;
    delete wadliwa[obraz];
    expect(() => importujOzdobnik(zipSync(wadliwa))).toThrow();
    expect(() => importujOzdobnik(zipSync({ ...pliki, [obraz]: PNG.subarray(0, 20) }))).toThrow();
    const inneWymiary = PNG.slice();
    new DataView(inneWymiary.buffer).setUint32(16, 121);
    expect(() => importujOzdobnik(zipSync({ ...pliki, [obraz]: inneWymiary }))).toThrow();
    expect(() =>
      importujOzdobnik(zipSync({ ...pliki, [obraz]: Uint8Array.of(255, 216, 255) })),
    ).toThrow();
    const json = JSON.parse(strFromU8(pliki['ozdobnik.json']!)) as { wersja: number };
    json.wersja = 2;
    pliki['ozdobnik.json'] = strToU8(JSON.stringify(json));
    expect(() => importujOzdobnik(zipSync(pliki))).toThrow();
  });
});

describe('schemat 14 i ramka 9-slice', () => {
  it('numer wersji i migracja 13→14 tożsamościowa (projekt i szablon)', () => {
    expect(WERSJA_SCHEMATU).toBeGreaterThanOrEqual(14);
    expect(migruj({ wersja: 13, a: 1 }, 'projekt', 14)).toEqual({ wersja: 14, a: 1 });
    expect(migruj({ wersja: 13, a: 1 }, 'szablon', 14)).toEqual({ wersja: 14, a: 1 });
  });

  it('element z PNG ma domyślne wcięcia po trzeciej części i nie ma konturów', () => {
    const { p } = projektZRamkami();
    const e = elementyProjektu(p).find((x) => x.id === 'wl:Ramka-PNG')!;
    expect(e).toMatchObject({
      rodzaj: 'ramka9',
      szer: 120,
      kontury: [],
      ramka9: {
        zrodlo: { typ: 'obraz', zasob: 'ramka-testowa' },
        wciecia: { gora: 40, prawo: 40, dol: 40, lewo: 40 },
        boki: 'powtarzaj',
        srodek: 'wypelnij',
      },
    });
  });

  it('przygotujProjekt przyjmuje projekt z ramkami; ostrzega o brakującym obrazie', () => {
    const { p } = projektZRamkami();
    expect(() => przygotujProjekt(structuredClone(p))).not.toThrow();
    expect(ostrzezeniaProjektu(p)).toEqual([]);
    const bez = { ...p, zasoby: p.zasoby.filter((z) => z.id !== 'ramka-testowa') };
    expect(ostrzezeniaProjektu(bez).some((o) => o.includes('ramka-testowa'))).toBe(true);
  });

  it('odrzuca: ramka9 bez ustawień, ustawienia przy innym rodzaju, wcięcia poza źródłem, zły id obrazu', () => {
    const { p } = projektZRamkami();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const mutuj = (f: (j: any) => void) => {
      const j = JSON.parse(JSON.stringify(p));
      f(j);
      return () => przygotujProjekt(j);
    };
    expect(mutuj((j) => delete j.biblioteka.ozdobniki[0].ramka9)).toThrow();
    expect(mutuj((j) => (j.biblioteka.ozdobniki[0].rodzaj = 'motyw'))).toThrow();
    expect(mutuj((j) => (j.biblioteka.ozdobniki[0].ramka9.wciecia.lewo = 200))).toThrow();
    expect(mutuj((j) => (j.biblioteka.ozdobniki[0].ramka9.wciecia.gora = -1))).toThrow();
    expect(mutuj((j) => (j.biblioteka.ozdobniki[0].ramka9.zrodlo.zasob = '../zly id'))).toThrow();
    expect(mutuj((j) => (j.biblioteka.ozdobniki[0].ramka9.boki = 'inne'))).toThrow();
    expect(mutuj((j) => (j.szablony.at(-1).ramka.ozdoba.grubosc = 0))).toThrow();
    expect(mutuj((j) => (j.szablony.at(-1).ramka.ozdoba.grubosc = 'x'))).toThrow();
  });

  it('zmiana rodzaju SVG na ramkę dodaje wcięcia; z powrotem je usuwa; ramka z PNG zostaje ramką', () => {
    const { projekt, id } = dodajElement(
      baza,
      'G',
      importujSvg(readFileSync('testy/zasoby/gwiazdka.svg', 'utf8')).element,
    );
    const e = elementyProjektu(projekt).find((x) => x.id === id)!;
    const ramka = zmienionyElement(e, { rodzaj: 'ramka9' });
    expect(ramka.ramka9).toMatchObject({ zrodlo: { typ: 'svg' } });
    expect(() =>
      przygotujProjekt(structuredClone({ ...projekt, biblioteka: { ozdobniki: [ramka] } })),
    ).not.toThrow();
    expect(zmienionyElement(ramka, { rodzaj: 'motyw' }).ramka9).toBeUndefined();
    const { p: z } = projektZRamkami();
    const png = elementyProjektu(z).find((x) => x.id === 'wl:Ramka-PNG')!;
    expect(zmienionyElement(png, { rodzaj: 'motyw' }).rodzaj).toBe('ramka9');
  });

  it('wcięcia zapisane przy zmianie są przycinane do źródła', () => {
    const { p } = projektZRamkami();
    const png = elementyProjektu(p)[0]!;
    const po = zmienionyElement(png, {
      ramka9: { ...png.ramka9!, wciecia: { gora: 100, prawo: 90, dol: 90, lewo: 90 } },
    });
    expect(po.ramka9!.wciecia).toEqual({
      gora: 100,
      prawo: 30,
      dol: 20,
      lewo: 90,
    });
  });
});

describe('eksport i import ramek 9-slice', () => {
  it('zasoby obrazów szablonu obejmują PNG ramki', () => {
    const { p, szablon } = projektZRamkami();
    expect(zasobyObrazowSzablonu(szablon, elementyProjektu(p))).toEqual(['ramka-testowa']);
    expect(zasobyObrazowSzablonu(szablon, [])).toEqual([]);
  });

  it('round-trip projektu zachowuje ramki i obraz', () => {
    const { p, d } = projektZRamkami();
    const w = importujProjekt(eksportujProjekt(p, d));
    expect(w.projekt).toEqual(p);
    expect(w.zasoby.get('ramka-testowa')).toEqual(PNG);
  });

  it('plik szablonu niesie ramki i ich obraz; import do czystego projektu je odtwarza', () => {
    const { p, d, szablon } = projektZRamkami();
    const { bajty } = eksportujSzablon(p, d, szablon.id);
    const pliki = unzipSync(bajty);
    expect(Object.keys(pliki).some((n) => n.startsWith('zasoby/'))).toBe(true);
    const paczka = importujSzablon(bajty);
    expect(paczka.biblioteka!.map((e) => e.id).sort()).toEqual(['wl:Ramka-PNG', 'wl:Ramka-SVG']);
    const w = dodajSzablon(baza, zasoby, paczka);
    expect(w.projekt.zasoby.some((z) => z.id === 'ramka-testowa')).toBe(true);
    expect(w.zasoby.get('ramka-testowa')).toEqual(PNG);
    expect(ostrzezeniaProjektu(w.projekt)).toEqual([]);
  });

  it('kolizja id obrazu: inny obraz o tym samym id – nowe id i przepisany element, bez kolizji', () => {
    const { p, d, szablon } = projektZRamkami();
    const paczka = importujSzablon(eksportujSzablon(p, d, szablon.id).bajty);
    // Projekt docelowy ma INNY obraz pod id „ramka-testowa”.
    const inny = new Uint8Array(readFileSync('src/pakiety/mausritter/obrazy/zastepczy.png'));
    const cel = dodajZasoby(baza, zasoby, [{ opis: opisPng('ramka-testowa'), dane: inny }]);
    const w = dodajSzablon(cel.projekt, cel.dane, paczka);
    const ids = w.projekt.zasoby.filter((z) => z.rodzaj === 'obraz').map((z) => z.id);
    const nowyId = ids.find((id) => id.startsWith('ramka-testowa') && id !== 'ramka-testowa')!;
    expect(nowyId).toBeDefined();
    expect(w.zasoby.get(nowyId)).toEqual(PNG);
    expect(w.zasoby.get('ramka-testowa')).toEqual(inny);
    const e = elementyProjektu(w.projekt).find((x) => x.id === 'wl:Ramka-PNG')!;
    expect(e.ramka9!.zrodlo).toEqual({ typ: 'obraz', zasob: nowyId });
    expect(ostrzezeniaProjektu(w.projekt)).toEqual([]);
  });

  it('import ponowny tego samego szablonu współdzieli obraz i element', () => {
    const { p, d, szablon } = projektZRamkami();
    const paczka = importujSzablon(eksportujSzablon(p, d, szablon.id).bajty);
    const w = dodajSzablon(p, d, paczka);
    expect(
      w.projekt.zasoby.filter((z) => z.rodzaj === 'obraz' && z.id.startsWith('ramka')),
    ).toHaveLength(1);
    expect(elementyProjektu(w.projekt)).toHaveLength(2);
  });

  it('uszkodzone ustawienia w pliku szablonu są odrzucane', () => {
    const { p, d, szablon } = projektZRamkami();
    const pliki = unzipSync(eksportujSzablon(p, d, szablon.id).bajty);
    const j = JSON.parse(strFromU8(pliki['szablon.json']!));
    j.biblioteka[0].ramka9.wciecia.lewo = 'x';
    expect(() =>
      importujSzablon(zipSync({ ...pliki, 'szablon.json': strToU8(JSON.stringify(j)) })),
    ).toThrow();
  });
});

describe('ramka 9-slice: czarno-biały, usuwanie, walidacja', () => {
  it('obrazyCzarnoBialych obejmuje PNG ramki użytej w szablonie karty arkusza czarno-białego', () => {
    const { p, szablon } = projektZRamkami();
    const arkusz = {
      ...p.arkusze[0]!,
      taliaId: 'tt',
      ustawienia: { ...p.arkusze[0]!.ustawienia, czarnoBialy: true },
    };
    const talie = [
      { id: 'tt', nazwa: 'T', karty: [{ id: 'k', szablonId: szablon.id, dane: {}, ilosc: 1 }] },
    ];
    const z = {
      obrazy: new Map(),
      szablony: new Map([[szablon.id, szablon]]),
      elementy: elementyProjektu(p),
    } as unknown as ZasobyPakietu;
    expect([...obrazyCzarnoBialych({ arkusze: [arkusz], talie }, z)]).toEqual(['ramka-testowa']);
    // Bez elementów w zasobach – brak obrazu ramki (szablon sam go nie wskazuje).
    expect(
      obrazyCzarnoBialych({ arkusze: [arkusz], talie }, { ...z, elementy: [] } as ZasobyPakietu)
        .size,
    ).toBe(0);
  });

  it('zod: ramka z obrazu nie może mieć konturów', () => {
    const { p } = projektZRamkami();
    const j = JSON.parse(JSON.stringify(p));
    j.biblioteka.ozdobniki[0].kontury = [
      { kontur: [['M', 0, 0], ['L', 1, 1], ['Z']], wypelnienie: 'kolor' },
    ];
    expect(() => przygotujProjekt(j)).toThrow();
  });

  it('ostrzeżenia: wymiary elementu niezgodne z obrazem i źródło SVG bez rysunku', () => {
    const { p } = projektZRamkami();
    const inne = {
      ...p,
      zasoby: p.zasoby.map((z) => (z.id === 'ramka-testowa' ? { ...z, szerokosc: 200 } : z)),
    } as Projekt;
    expect(ostrzezeniaProjektu(inne).some((o) => o.includes('200'))).toBe(true);
    const pusty = {
      ...p,
      biblioteka: {
        ozdobniki: elementyProjektu(p).map((e) =>
          e.id === 'wl:Ramka-SVG' ? { ...e, kontury: [] } : e,
        ),
      },
    } as Projekt;
    expect(ostrzezeniaProjektu(pusty).some((o) => o.includes('bez rysunku'))).toBe(true);
  });

  it('importujSzablon odrzuca ramkę z PNG bez obrazu w paczce', () => {
    const { p, d, szablon } = projektZRamkami();
    const pliki = unzipSync(eksportujSzablon(p, d, szablon.id).bajty);
    const j = JSON.parse(strFromU8(pliki['szablon.json']!));
    j.zasoby = [];
    const bez = Object.fromEntries(Object.entries(pliki).filter(([n]) => !n.startsWith('zasoby/')));
    expect(() =>
      importujSzablon(zipSync({ ...bez, 'szablon.json': strToU8(JSON.stringify(j)) })),
    ).toThrow(/ramka-testowa/);
  });
});
