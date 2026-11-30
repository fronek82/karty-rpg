// @vitest-environment node
import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { WERSJA_SCHEMATU, type Projekt } from '../model/projekt';
import type { Rewers, Szablon } from '../model/szablon';
import { BazaDexie, BazaProjektow } from './baza';
import {
  MAKS_PROB_MIGRACJI_SCHOWKOW,
  usunSchowkiProjektow,
  ZNACZNIK_MIGRACJI_SCHOWKOW,
} from './migracjaSchowkow';

const tyl = (id: string, nazwa: string): Rewers => ({
  id,
  nazwa,
  rozmiar: { tryb: 'mm', szerokosc: 63, wysokosc: 88 },
  tlo: '#112233',
  korzen: { id: `k-${id}`, typ: 'swobodny', dzieci: [] },
});

const przod = (id: string, nazwa: string, pusty = false): Szablon => ({
  id,
  nazwa,
  rozmiar: { tryb: 'mm', szerokosc: 63, wysokosc: 88 },
  korzen: {
    id: `k-${id}`,
    typ: 'kolumna',
    dzieci: pusty
      ? []
      : [{ id: `t-${id}`, typ: 'tekst', klucz: 'nazwa', styl: { czcionka: 'tytul', rozmiar: 5 } }],
  },
});

function projekt(id: string, szablony: Szablon[], rewersy: Rewers[]): Projekt {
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
    szablony,
    rewersy,
    talie: [{ id: 't1', nazwa: 'Talia', karty: [] }],
    arkusze: [],
  };
}

const otwarte: { baza: BazaProjektow; db: BazaDexie; nazwa: string }[] = [];
afterEach(async () => {
  for (const { baza, db, nazwa } of otwarte.splice(0)) {
    db.close();
    baza.zamknij();
    await Dexie.delete(nazwa);
  }
});

/** Baza ze schowkami `tylkoSzablony` – jak u użytkownika, który usuwał projekty po migracji S1. */
async function przygotuj(nazwa: string) {
  const baza = new BazaProjektow(nazwa, { bezMigracji: true });
  const db = new BazaDexie(nazwa);
  otwarte.push({ baza, db, nazwa });
  // Schowek z szablonem, pustym przodem i tyłem, których nie ma jeszcze w „Moich szablonach”.
  await baza.zapisz(
    projekt('s1', [przod('p1', 'Zaklęcie'), przod('p2', 'Pusty', true)], [tyl('r1', 'Tył')]),
    undefined,
    { tylkoSzablony: true },
  );
  // Zwykły projekt – sprzątanie go nie dotyka.
  await baza.zapisz(projekt('zwykly', [przod('p3', 'Zwykły')], []));
  return { baza, db };
}

describe('sprzątanie schowków „tylko szablony”', () => {
  it('przenosi szablony i tyły schowka do Moich szablonów, potem usuwa schowek', async () => {
    const { baza, db } = await przygotuj('schowki-ok');
    const zwyklyPrzed = (await baza.wczytaj('zwykly')).projekt;

    await usunSchowkiProjektow(db, baza);

    expect(await baza.istnieje('s1')).toBe(false);
    expect((await baza.szablonyBiblioteki('awers')).map((w) => w.nazwa)).toEqual(['Zaklęcie']);
    expect((await baza.szablonyBiblioteki('rewers')).map((w) => w.nazwa)).toEqual(['Tył']);
    expect((await baza.wczytaj('zwykly')).projekt).toEqual(zwyklyPrzed);
    expect((await db.meta.get(ZNACZNIK_MIGRACJI_SCHOWKOW))?.wartosc).toBe('gotowa');

    // Powtórzenie (np. po przerwaniu przed ustawieniem znacznika) nie dubluje szablonów.
    await db.meta.delete(ZNACZNIK_MIGRACJI_SCHOWKOW);
    await baza.zapisz(projekt('s1', [przod('p1', 'Zaklęcie')], [tyl('r1', 'Tył')]), undefined, {
      tylkoSzablony: true,
    });
    await usunSchowkiProjektow(db, baza);
    expect(await baza.szablonyBiblioteki('awers')).toHaveLength(1);
    expect(await baza.szablonyBiblioteki('rewers')).toHaveLength(1);
  });

  it('schowek, którego nie da się odczytać, zostaje nietknięty; po kilku próbach sprzątanie się kończy', async () => {
    const { baza, db } = await przygotuj('schowki-blad');
    const zepsuty = { ...(await db.projekty.get('s1'))!, id: 'zepsuty' };
    await db.projekty.put({ ...zepsuty, projekt: { wersja: 999 } as unknown as Projekt });

    await usunSchowkiProjektow(db, baza);
    expect(await db.projekty.get('zepsuty')).toBeDefined();
    expect(await baza.istnieje('s1')).toBe(false);
    expect((await db.meta.get(ZNACZNIK_MIGRACJI_SCHOWKOW))?.wartosc).toBe('proby:1');

    for (let i = 1; i < MAKS_PROB_MIGRACJI_SCHOWKOW; i++) await usunSchowkiProjektow(db, baza);
    expect((await db.meta.get(ZNACZNIK_MIGRACJI_SCHOWKOW))?.wartosc).toBe('gotowa');
    expect(await db.projekty.get('zepsuty')).toBeDefined();
  });
});
