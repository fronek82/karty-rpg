import { readFile } from 'node:fs/promises';
import { unzipSync } from 'fflate';
import { PDFDocument } from 'pdf-lib';
import { expect, test } from '@playwright/test';
import { kreatorSzablonu, panel, rozmiar, zaznacz, kartaWKrokuKart } from './szablonUI';
import { kliknijPobierzPdf, otworzDruk, zapisano } from './pomoc';

test('dalsze części opisu pojawiają się na arkuszu i w pobraniu kart', async ({ page }) => {
  await kreatorSzablonu(page, {
    nazwa: 'Karta wyprawy',
    format: 'Standard / Poker',
    uklad: 'Tytuł i opis',
  });
  await zaznacz(page, 'Opis');
  await rozmiar(page, 'Wysokość', 'mm', 17);
  await panel(page).getByRole('checkbox', { name: 'Kontynuuj na następnej karcie' }).check();
  const tekst = 'Przeczytaj kolejne wskazówki i znajdź drogę. '.repeat(10).trim();
  await kartaWKrokuKart(page, 'Karta wyprawy', { Tytuł: 'Północna droga', Opis: tekst });
  // Krok Karty: jedna karta danych, bez ostrzeżenia o przepełnieniu (reszta idzie na dalsze karty).
  await expect(page.getByTestId('kafelek-karty')).toHaveCount(1);
  await expect(page.getByTestId('kafelek-ostrzezenie')).toHaveCount(0);
  await otworzDruk(page);

  if (process.env.ZRZUTY_M3_4) await page.screenshot({ path: 'docs/obrazy/m3-4-ciag-dalszy.png' });

  const [pdf] = await Promise.all([page.waitForEvent('download'), kliknijPobierzPdf(page)]);
  const dok = await PDFDocument.load(await readFile(await pdf.path()));
  expect(dok.getPageCount()).toBe(await page.locator('.strona-kartki').count());

  await page.getByRole('button', { name: 'Pobierz', exact: true }).click();
  const [png] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('menuitem', { name: 'Karty osobno – ZIP z PNG, 300 dpi' }).click(),
  ]);
  const pliki = Object.keys(unzipSync(await readFile(await png.path())));
  const liczba = pliki.length;
  expect(liczba).toBeGreaterThan(1);
  expect(pliki.filter((s) => s.includes('ciag-dalszy'))).toHaveLength(liczba - 1);
  await page.getByLabel('Rozmiary kart na kartce').selectOption('mieszane');
  await zapisano(page);

  // TYLKO STARY EDYTOR KART (do decyzji w A3): dalsze karty jako osobne karty na kartce
  // (przyciski), także w układzie mieszanym. Druk i krok Karty nie pokazują ich osobno.
  await page.goto(page.url().replace(/\/drukuj$/, ''));
  const dalsze = page.getByRole('button', { name: /Północna droga – Ciąg dalszy \d/ });
  await expect(dalsze).toHaveCount(liczba - 1, { timeout: 15000 });
  await expect(page.locator('.ostrzezenia-karty')).toHaveCount(0);
});

test('„Utwórz ciąg dalszy” w kroku Karty dzieli przepełniony tekst na kolejne karty', async ({
  page,
}) => {
  await kreatorSzablonu(page, {
    nazwa: 'Karta wyprawy',
    format: 'Standard / Poker',
    uklad: 'Tytuł i opis',
  });
  await zaznacz(page, 'Opis');
  await rozmiar(page, 'Wysokość', 'mm', 17);
  const tekst = 'Przeczytaj kolejne wskazówki i znajdź drogę. '.repeat(10).trim();
  await kartaWKrokuKart(page, 'Karta wyprawy', { Tytuł: 'Północna droga', Opis: tekst });
  const uwaga = page.getByTestId('ciag-dalszy');
  await expect(uwaga).toBeVisible();
  await uwaga.getByRole('button', { name: 'Utwórz ciąg dalszy' }).click();
  const kafelki = page.getByTestId('kafelek-karty');
  await expect.poll(() => kafelki.count()).toBeGreaterThan(1);
  // Każda karta ma ten sam tytuł, a tekst mieści się (brak uwagi o przepełnieniu).
  const liczba = await kafelki.count();
  for (let i = 0; i < liczba; i++) {
    await kafelki.nth(i).click();
    await expect(uwaga).toHaveCount(0);
    await expect(
      page.getByRole('complementary', { name: 'Karta' }).getByRole('textbox').first(),
    ).toHaveValue('Północna droga');
  }
  await page.getByRole('button', { name: 'Cofnij' }).last().click();
  await expect(kafelki).toHaveCount(1);
});
