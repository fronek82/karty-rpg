/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { zbudujArkusz } from '../druk/arkusz';
import { scenyDoPdf } from '../druk/pdf';
import { wymiaryStrony } from '../model/arkusz';
import { pakietMausritter } from '../pakiety/mausritter';
import {
  daneCzaru,
  szablonCzaru,
  szablonStatystyk,
  szablonWroga,
} from '../silnik/__testy__/przyklady';
import { importujProjekt, eksportujProjekt } from './archiwum';
import { dodajKarteWSlocie, ustawDaneKart } from './kartka';
import { projektZPakietu, rejestrZProjektu } from './pakiet';
import {
  kartkaDlaSzablonu,
  pakietWlasny,
  pasujeDoSlotu,
  PAKIET_WLASNY,
  slotyNaStronie,
  typyZSzablonow,
  ustawieniaKartkiDla,
  zmienRozmiarSzablonu,
} from './wlasneKarty';

const czcionka = async (plik: string) => new Uint8Array(readFileSync(`public/czcionki/${plik}`));

/** Projekt własnych kart z szablonem czaru i kartką dopasowaną do jego rozmiaru. */
async function projektCzaru(id: string) {
  const pusty = await projektZPakietu(
    pakietWlasny([]),
    czcionka,
    () => Promise.reject(new Error('brak obrazów')),
    id,
  );
  const { projekt } = kartkaDlaSzablonu(
    { ...pusty.projekt, pakiet: PAKIET_WLASNY, szablony: [szablonCzaru], arkusze: [], talie: [] },
    szablonCzaru.id,
  );
  return { projekt, zasoby: pusty.zasoby };
}

describe('kartka dla szablonu', () => {
  it('karta pionowa 63×88 na A4: pionowo 3×3, slot = wymiar karty, bez tytułu', () => {
    const u = ustawieniaKartkiDla(szablonCzaru);
    expect(u.orientacja).toBe('pionowa');
    expect(u.slot).toEqual({ szerokosc: 63, wysokosc: 88 });
    expect(slotyNaStronie(u, u.slot!)).toMatchObject({ kolumny: 3, rzedy: 3, razem: 9 });
    expect(u.tytul?.tekst).toBe('');
  });

  it('karta pozioma 88×63: orientacja z większą liczbą kart (poziomo 3×3)', () => {
    const u = ustawieniaKartkiDla(szablonStatystyk);
    expect(u.orientacja).toBe('pozioma');
    expect(slotyNaStronie(u, u.slot!).razem).toBe(9);
  });

  it('format zdjęciowy: marginesy i strefa bezpieczeństwa 3 mm; własny papier', () => {
    const u = ustawieniaKartkiDla(szablonCzaru, 'foto-10x15');
    expect(u.marginesBezpieczenstwa).toBe(3);
    expect(u.marginesy.lewo).toBe(3);
    expect(wymiaryStrony(u)).toEqual({ szer: 152, wys: 102 }); // poziomo mieszczą się 2 karty
    const w = ustawieniaKartkiDla(szablonCzaru, 'wlasny', { szer: 140, wys: 200 });
    expect(wymiaryStrony(w)).toEqual({ szer: 140, wys: 200 });
  });

  it('typy kart z szablonów i dopasowanie rozmiaru do kartki', () => {
    const typy = typyZSzablonow([szablonCzaru, ...pakietMausritter.szablony.slice(0, 1)]);
    expect(typy[0]).toMatchObject({
      id: 'test-czar',
      nazwa: 'Czar (test)',
      rozmiary: [{ kolumny: 1, rzedy: 1 }],
      warianty: [{ szablonId: 'test-czar' }],
    });
    expect(typy[1]!.rozmiary.length).toBeGreaterThanOrEqual(1);
    const u = ustawieniaKartkiDla(szablonCzaru);
    expect(pasujeDoSlotu(szablonWroga, u.slot!)).toBe(true); // też 63×88
    expect(pasujeDoSlotu(szablonStatystyk, u.slot!)).toBe(false);
    expect(typy[0]!.opisRozmiaru).toBe('63×88 mm');
    // Szablon w slotach: rozmiar domyślny i warianty bez powtórzeń, opis – wymiar karty.
    const bron = pakietMausritter.szablony.find((x) => x.id === 'mausritter-bron')!;
    const [t] = typyZSzablonow([
      { ...bron, warianty: [...(bron.warianty ?? []), ...(bron.warianty ?? [])] },
    ]);
    expect(new Set(t!.rozmiary.map((r) => `${r.kolumny}×${r.rzedy}`)).size).toBe(
      t!.rozmiary.length,
    );
    expect(t!.opisRozmiaru).toBe('25,8×25,8 mm');
    // Pakiet „w locie” bez szablonów – kartka 63×88.
    expect(pakietWlasny([]).nowaKartka.ustawienia.slot).toEqual({ szerokosc: 63, wysokosc: 88 });
  });
});

describe('projekt własnych kart', () => {
  it('kartka dla szablonu, karty w mm na kartce, PDF', async () => {
    const { projekt, zasoby } = await projektCzaru('w1');
    expect(projekt.pakiet).toBe(PAKIET_WLASNY);
    expect(projekt.szablony.map((s) => s.id)).toEqual(['test-czar']);
    expect(projekt.arkusze).toHaveLength(1);
    const a = projekt.arkusze[0]!;
    const ctx = {
      szablony: new Map(projekt.szablony.map((s) => [s.id, s])),
      siatka: { kolumny: 3, rzedy: 3 },
    };
    let p = projekt;
    const ids: string[] = [];
    for (const kolumna of [0, 1, 2]) {
      const w = dodajKarteWSlocie(
        p,
        a.id,
        { strona: 0, kolumna, rzad: 0 },
        { szablonId: 'test-czar', rozmiary: [{ kolumny: 1, rzedy: 1 }] },
        ctx,
      );
      if ('blad' in w) throw new Error(w.blad);
      p = w.projekt;
      ids.push(w.kartaId);
    }
    for (const [k, v] of Object.entries(daneCzaru)) p = ustawDaneKart(p, a.id, ids, k, v);
    const { rejestr, ostrzezenia } = rejestrZProjektu(p, zasoby);
    expect(ostrzezenia).toEqual([]);
    const arkusz = p.arkusze[0]!;
    const wynik = zbudujArkusz(
      arkusz,
      p.talie.find((t) => t.id === arkusz.taliaId)!,
      {
        czcionki: rejestr,
        szablony: ctx.szablony,
      },
    );
    expect(wynik.ostrzezenia).toEqual([]);
    expect(wynik.siatka).toMatchObject({ kolumny: 3, rzedy: 3 });
    expect(wynik.rozmieszczenie.karty).toHaveLength(3);
    const { bajty } = await scenyDoPdf(wynik.strony);
    expect(bajty.length).toBeGreaterThan(1000);
    // Zapis i odczyt pliku projektu.
    expect(importujProjekt(eksportujProjekt(p, zasoby)).projekt).toEqual(p);
  });
});

describe('arkusz: karty w mm i strefa bezpieczeństwa', () => {
  it('karta innego rozmiaru niż slot i karta w strefie przycięcia dają ostrzeżenia', async () => {
    const { projekt, zasoby } = await projektCzaru('w5');
    const szablony = new Map([szablonCzaru, szablonStatystyk].map((s) => [s.id, s] as const));
    const { rejestr } = rejestrZProjektu(projekt, zasoby);
    const talia = {
      id: 't',
      nazwa: 't',
      karty: [
        { id: 'a', szablonId: 'test-czar', dane: {}, ilosc: 1 },
        { id: 'b', szablonId: 'test-statystyki', dane: {}, ilosc: 1 },
      ],
    };
    const u = {
      ...ustawieniaKartkiDla(szablonCzaru, 'foto-13x18'),
      marginesy: { gora: 1, prawo: 1, dol: 1, lewo: 1 },
    };
    const w = zbudujArkusz({ id: 'x', nazwa: 'x', taliaId: 't', ustawienia: u }, talia, {
      czcionki: rejestr,
      szablony,
    });
    expect(w.ostrzezenia).toContainEqual({ kartaId: 'b', komunikat: 'karta-inny-rozmiar' });
    expect(w.ostrzezenia).toContainEqual({ kartaId: 'a', komunikat: 'karta-w-strefie-przyciecia' });
    // Z marginesami 3 mm (domyślnie dla zdjęć) karta mieści się poza strefą.
    const ok = zbudujArkusz(
      {
        id: 'x',
        nazwa: 'x',
        taliaId: 't',
        ustawienia: ustawieniaKartkiDla(szablonCzaru, 'foto-13x18'),
      },
      { ...talia, karty: [talia.karty[0]!] },
      { czcionki: rejestr, szablony },
    );
    expect(ok.ostrzezenia.filter((o) => o.komunikat === 'karta-w-strefie-przyciecia')).toEqual([]);
  });
});

describe('rozmiar szablonu i kartka dla szablonu', () => {
  it('zmiana rozmiaru: kartka szablonu dostaje nowy slot i lepszą orientację; za duża – odrzucona', async () => {
    const { projekt } = await projektCzaru('r1');
    const w = zmienRozmiarSzablonu(projekt, 'test-czar', 88, 63);
    expect(w.szablony[0]!.rozmiar).toEqual({ tryb: 'mm', szerokosc: 88, wysokosc: 63 });
    expect(w.arkusze[0]!.ustawienia.slot).toEqual({ szerokosc: 88, wysokosc: 63 });
    expect(w.arkusze[0]!.ustawienia.orientacja).toBe('pozioma');
    expect(zmienRozmiarSzablonu(projekt, 'test-czar', 290, 290)).toBe(projekt);
  });

  it('kartka dla szablonu: istniejąca tego rozmiaru albo nowa bez tytułu', async () => {
    const { projekt } = await projektCzaru('r2');
    expect(kartkaDlaSzablonu(projekt, 'test-czar')).toEqual({
      projekt,
      arkuszId: projekt.arkusze[0]!.id,
    });
    const bez = { ...projekt, szablony: [...projekt.szablony, szablonStatystyk] };
    const n = kartkaDlaSzablonu(bez, 'test-statystyki');
    expect(n.projekt.arkusze).toHaveLength(2);
    expect(n.projekt.arkusze[1]!.ustawienia.tytul?.tekst).toBe('');
  });
});
