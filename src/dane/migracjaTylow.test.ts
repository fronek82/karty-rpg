// @vitest-environment node
import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { WERSJA_SCHEMATU, type Projekt } from '../model/projekt';
import type { Rewers } from '../model/szablon';
import { eksportujRewers } from './archiwum';
import { BazaDexie, BazaProjektow } from './baza';
import { ZNACZNIK_MIGRACJI } from './migracjaBiblioteki';
import { ZNACZNIK_MIGRACJI_SZABLONOW } from './migracjaSzablonow';
import {
  MAKS_PROB_MIGRACJI_TYLOW,
  migrujZapisaneTyly,
  ZNACZNIK_MIGRACJI_TYLOW,
} from './migracjaTylow';

function tyl(id: string, nazwa: string, tlo: string): Rewers {
  return {
    id,
    nazwa,
    rozmiar: { tryb: 'mm', szerokosc: 63, wysokosc: 88 },
    tlo,
    korzen: { id: `k-${id}`, typ: 'swobodny', dzieci: [] },
  };
}

function projekt(id: string, rewersy: Rewers[]): Projekt {
  const teraz = '2026-11-28T10:00:00.000Z';
  return {
    wersja: WERSJA_SCHEMATU,
    id,
    nazwa: `Projekt ${id}`,
    utworzono: teraz,
    zmieniono: teraz,
    pakiet: 'wlasne',
    role: { tytul: 'Inter', tresc: 'Inter' },
    zasoby: [],
    szablony: [],
    rewersy,
    talie: [{ id: 't1', nazwa: 'Talia', karty: [] }],
    arkusze: [],
  };
}

/** Baza w stanie „po S1, przed tą migracją” – jak u użytkownika z zapisanymi tyłami. */
async function przygotuj(nazwaBazy: string) {
  const baza = new BazaProjektow(nazwaBazy, { bezMigracji: true });
  const db = new BazaDexie(nazwaBazy);
  await db.meta.put({ klucz: ZNACZNIK_MIGRACJI, wartosc: 'gotowa' });
  await db.meta.put({ klucz: ZNACZNIK_MIGRACJI_SZABLONOW, wartosc: 'gotowa' });
  // Projekt z trzema tyłami: A (zapisany też w bibliotece globalnej), B, ukryty C.
  const pA = projekt('pA', [
    tyl('rA', 'Tył A', '#112233'),
    tyl('rB', 'Tył B', '#223344'),
    tyl('rC', 'Tył ukryty', '#334455'),
  ]);
  await baza.zapisz(pA);
  // Paczki dawnej biblioteki globalnej (jak zapisywał `zapiszRewersGlobalnie`).
  const paczka = (r: Rewers) => eksportujRewers(projekt('tmp', [r]), new Map(), r.id);
  const wpisy: [string, string, Uint8Array][] = [
    ['rewers:pA:rA', 'Tył A', paczka(tyl('rA', 'Tył A', '#112233'))], // kopia tyłu z projektu
    ['g1', 'Tył zapisany', paczka(tyl('x1', 'Tył zapisany', '#445566'))], // samodzielna paczka
    ['rewers:pUsuniety:r9', 'Tył osierocony', paczka(tyl('r9', 'Tył osierocony', '#556677'))],
  ];
  for (const [id, nazwa, dane] of wpisy) {
    await db.bibliotekaGlobalna.put({ id, rodzaj: 'rewers', nazwa });
    await db.paczkiBiblioteki.put({ id, dane });
  }
  return { baza, db, pA, paczka };
}

const nazwyTylow = async (baza: BazaProjektow) =>
  (await baza.szablonyBiblioteki('rewers')).map((w) => w.nazwa).sort();

const otwarte: { baza: BazaProjektow; db: BazaDexie; nazwa: string }[] = [];
afterEach(async () => {
  for (const { baza, db, nazwa } of otwarte.splice(0)) {
    db.close();
    baza.zamknij();
    await Dexie.delete(nazwa);
  }
});

describe('migracja „Zapisane tyły” → „Moje szablony”', () => {
  it('przenosi tyły bez duplikatów, nie zmienia projektów, pomija ukryte i osierocone', async () => {
    const nazwa = 'tyly-migracja';
    const { baza, db, pA } = await przygotuj(nazwa);
    otwarte.push({ baza, db, nazwa });
    const przed = (await baza.wczytaj('pA')).projekt;

    await migrujZapisaneTyly(db, baza, { ukryte: new Set(['rewers:pA:rC']) });

    // A (z projektu i z paczki – ten sam hash) raz, B z projektu, paczka samodzielna.
    expect(await nazwyTylow(baza)).toEqual(['Tył A', 'Tył B', 'Tył zapisany']);
    // Projekt nietknięty.
    expect((await baza.wczytaj('pA')).projekt).toEqual(przed);
    expect(przed.rewersy?.map((r) => r.id)).toEqual(pA.rewersy?.map((r) => r.id));
    // Przeniesione paczki usunięte; osierocona (lista jej nie pokazywała) zostaje nietknięta.
    expect((await db.bibliotekaGlobalna.toArray()).map((w) => w.id)).toEqual([
      'rewers:pUsuniety:r9',
    ]);
    expect(await db.paczkiBiblioteki.get('rewers:pUsuniety:r9')).toBeDefined();
    expect((await db.meta.get(ZNACZNIK_MIGRACJI_TYLOW))?.wartosc).toBe('gotowa');

    // Ponowne uruchomienie (także po usunięciu znacznika) nie tworzy duplikatów.
    await db.meta.delete(ZNACZNIK_MIGRACJI_TYLOW);
    await migrujZapisaneTyly(db, baza, { ukryte: new Set(['rewers:pA:rC']) });
    expect(await nazwyTylow(baza)).toEqual(['Tył A', 'Tył B', 'Tył zapisany']);
  });

  it('przerwana w połowie (paczka już w szablonach, jeszcze nieusunięta) kończy się bez duplikatu', async () => {
    const nazwa = 'tyly-przerwana';
    const { baza, db, paczka } = await przygotuj(nazwa);
    otwarte.push({ baza, db, nazwa });
    // Stan po przerwaniu: paczka „g1” zaimportowana, ale nie usunięta, znacznika brak.
    await baza.importujSzablonDoBiblioteki(paczka(tyl('x1', 'Tył zapisany', '#445566')), {
      jako: 'rewers',
    });

    await migrujZapisaneTyly(db, baza);

    expect((await nazwyTylow(baza)).filter((n) => n.startsWith('Tył zapisany'))).toEqual([
      'Tył zapisany',
    ]);
    expect(await db.paczkiBiblioteki.get('g1')).toBeUndefined();
  });

  it('uszkodzona paczka zostaje, reszta przechodzi, a migracja spróbuje ponownie', async () => {
    const nazwa = 'tyly-blad';
    const { baza, db } = await przygotuj(nazwa);
    otwarte.push({ baza, db, nazwa });
    await db.bibliotekaGlobalna.put({ id: 'zepsuta', rodzaj: 'rewers', nazwa: 'Zepsuta' });
    await db.paczkiBiblioteki.put({ id: 'zepsuta', dane: new Uint8Array([1, 2, 3]) });

    await migrujZapisaneTyly(db, baza);

    expect(await nazwyTylow(baza)).toContain('Tył zapisany');
    expect(await db.paczkiBiblioteki.get('zepsuta')).toBeDefined();
    expect((await db.meta.get(ZNACZNIK_MIGRACJI_TYLOW))?.wartosc).toBe('proby:1');

    // Trwały błąd: po kilku próbach migracja się kończy, a uszkodzona paczka zostaje nietknięta.
    for (let i = 1; i < MAKS_PROB_MIGRACJI_TYLOW; i++) await migrujZapisaneTyly(db, baza);
    expect((await db.meta.get(ZNACZNIK_MIGRACJI_TYLOW))?.wartosc).toBe('gotowa');
    expect(await db.paczkiBiblioteki.get('zepsuta')).toBeDefined();
    expect((await nazwyTylow(baza)).filter((n) => n === 'Tył zapisany')).toHaveLength(1);
  });
});
