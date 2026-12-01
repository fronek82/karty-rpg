import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { eksportujProjekt } from '../src/dane/archiwum';
import { projektZPakietu } from '../src/dane/pakiet';
import { kartkaDlaSzablonu, PAKIET_WLASNY, pakietWlasny } from '../src/dane/wlasneKarty';
import { szablonCzaru } from '../src/silnik/__testy__/przyklady';

// Domknięcie A3: Druk bierze kolejność kart z talii, więc krok Karty pozwala ją zmienić.
test('krok Karty: „Wcześniej” / „Później” zmienia kolejność kart (zapisaną dla Druku)', async ({
  page,
}) => {
  const pusty = await projektZPakietu(
    pakietWlasny([]),
    async (f) => new Uint8Array(await readFile(`public/czcionki/${f}`)),
    () => Promise.reject(new Error('Brak obrazów.')),
    'kolejnosc',
  );
  const { projekt: p } = kartkaDlaSzablonu(
    { ...pusty.projekt, nazwa: 'Kolejność', pakiet: PAKIET_WLASNY, szablony: [szablonCzaru] },
    szablonCzaru.id,
  );
  const tl = p.talie.find((x) => x.id === p.arkusze.at(-1)!.taliaId)!;
  const karty = ['a', 'b', 'c'].map((id) => ({
    id,
    szablonId: szablonCzaru.id,
    ilosc: 1,
    dane: { nazwa: id.toUpperCase() },
  }));
  const projekt = { ...p, talie: p.talie.map((x) => (x.id === tl.id ? { ...x, karty } : x)) };
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Kopia i import' }).click();
  await page.getByTestId('plik-importu').setInputFiles({
    name: 'kolejnosc.kartyrpg',
    mimeType: 'application/zip',
    buffer: Buffer.from(eksportujProjekt(projekt, pusty.zasoby)),
  });
  await expect(page.locator('.kafelek-projektu')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.goto('./#/projekt/kolejnosc/karty');
  const kafelki = page.getByTestId('kafelek-karty');
  const kolejnosc = () => kafelki.evaluateAll((e) => e.map((x) => x.getAttribute('data-karta-id')));
  await expect.poll(kolejnosc).toEqual(['a', 'b', 'c']);
  await kafelki.nth(2).click();
  // Wiersz kolejności mieści się w panelu.
  const panel = (await page.locator('.karty-ui2-prawa').boundingBox())!;
  const pozniej = (await page.getByTestId('karta-pozniej').boundingBox())!;
  expect(pozniej.x + pozniej.width).toBeLessThanOrEqual(panel.x + panel.width + 0.5);
  await page.getByTestId('karta-wczesniej').click();
  await expect.poll(kolejnosc).toEqual(['a', 'c', 'b']);
  await page.getByTestId('karta-wczesniej').click();
  await page.getByTestId('karta-wczesniej').click();
  await expect.poll(kolejnosc).toEqual(['c', 'a', 'b']);
  await page.getByTestId('karta-pozniej').click();
  await expect.poll(kolejnosc).toEqual(['a', 'c', 'b']);
  // Zapis i ponowne wczytanie – kolejność zostaje (to ją rozwija Druk).
  await page.keyboard.press('Control+s');
  await expect(page.locator('header.ui2-naglowek')).toContainText(/zapisano/i);
  await page.reload();
  await expect.poll(kolejnosc).toEqual(['a', 'c', 'b']);
});
