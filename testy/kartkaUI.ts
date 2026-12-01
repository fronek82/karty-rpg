import type { Page } from '@playwright/test';
import { eksportujSzablon } from '../src/dane/archiwum';
import { WERSJA_SCHEMATU, type Projekt } from '../src/model/projekt';
import { szablonCzaru } from '../src/silnik/__testy__/przyklady';
import { otworzDruk, zapisano } from './pomoc';
import { importujSzablon, kartaWKrokuKart } from './szablonUI';

/** Wspólny początek testów układu kartki: karta czaru (z pliku szablonu) i panel opcji druku. */

export function plikSzablonu() {
  const projekt: Projekt = {
    wersja: WERSJA_SCHEMATU,
    id: 'zrodlo',
    nazwa: 'źródło',
    utworzono: '2026-01-01T00:00:00.000Z',
    zmieniono: '2026-01-01T00:00:00.000Z',
    role: {},
    zasoby: [],
    szablony: [szablonCzaru],
    talie: [],
    arkusze: [],
  };
  return {
    name: 'czar.kartyrpg-szablon',
    mimeType: 'application/zip',
    buffer: Buffer.from(eksportujSzablon(projekt, new Map(), szablonCzaru.id).bajty),
  };
}

export async function kartkaCzaru(page: Page) {
  // Szablon z pliku w „Moich szablonach” → „Zrób karty…” → krok Karty → Druk (A3).
  await importujSzablon(page, plikSzablonu());
  await kartaWKrokuKart(page, 'Czar (test)', { Nazwa: 'Ognista kula' });
  await zapisano(page);
  return otworzDruk(page);
}
