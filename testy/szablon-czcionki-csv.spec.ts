import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { zapisano } from './pomoc';
import { dodaj, kartaWKrokuKart, kreator, sekcja, zaznacz } from './szablonUI';

/**
 * Nowe poprawki UX:
 * 1. Globalne czcionki (pobrane z Google Fonts i wgrane) są pamiętane między projektami
 *    i dostępne od razu na listach wyboru w edytorze szablonu oraz opcjach druku bez ponownego wgrywania.
 * 2. Katalog Google Fonts ma ≥120 krojów i obsługuje pobieranie dowolnego kroju po nazwie.
 * 3. W Edytorze kart u dołu prawego panelu dostępny jest przycisk „Eksportuj szablon CSV”
 *    generujący gotowy plik CSV z nagłówkami pól szablonu do uzupełnienia.
 */

test.use({ viewport: { width: 1440, height: 1000 } });

const ttf = (nazwa: string) => readFileSync(resolve('public/czcionki', nazwa));

test('czcionka pobrana z Google Fonts w projekcie A jest od razu dostępna w istniejącym projekcie B i w edytorze szablonu', async ({
  page,
}) => {
  const garamond = ttf('EBGaramond-Regular.ttf');
  const cinzel = ttf('CinzelDecorative-Bold.ttf');
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) =>
    route.fulfill({ status: 200, contentType: 'text/css; charset=utf-8', body: '' }),
  );
  await page.route(
    /^https:\/\/(cdn\.jsdelivr\.net|raw\.githubusercontent\.com)\//,
    async (route) => {
      const cialo = /cinzel/i.test(route.request().url()) ? cinzel : garamond;
      await route.fulfill({ status: 200, contentType: 'font/ttf', body: cialo });
    },
  );
  await page.route(
    /^https:\/\/api\.github\.com\/repos\/google\/fonts\/contents\//,
    async (route) => {
      if (route.request().url().endsWith('/ofl/cinzel')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify([{ name: 'Cinzel-Regular.ttf', type: 'file' }]),
        });
        return;
      }
      await route.fulfill({ status: 404, body: '{}' });
    },
  );

  // 1) Utwórz projekt B (istniejący wcześniej, bez dodatkowych czcionek).
  await kreator(page, {
    nazwa: 'Projekt B',
    format: 'Standard / Poker',
    uklad: 'Tytuł i opis',
  });
  await zapisano(page);
  const urlProjektuB = page.url();

  // 2) W Bibliotece czcionek pobierz krój z katalogu (MedievalSharp) oraz dowolny po nazwie (Cinzel).
  await page.goto('./#/biblioteki/czcionki');
  const katalog = page.locator('details.katalog-google-fonts');
  await katalog.locator('summary').click();
  await expect
    .poll(() => katalog.locator('.pozycja-google-font').count())
    .toBeGreaterThanOrEqual(120);

  await katalog.getByLabel('Szukaj kroju').fill('MedievalSharp');
  await katalog.getByRole('button', { name: 'Pobierz krój MedievalSharp z Google Fonts' }).click();
  await expect(katalog.getByRole('button', { name: 'MedievalSharp – dodano' })).toBeDisabled();

  // Pobierz też dowolny krój spoza katalogu po nazwie.
  await katalog.getByLabel('Inny krój z Google Fonts (ponad 1700 rodzin)').fill('Cinzel');
  await katalog.locator('.katalog-google-dowolny button').click();
  await expect(page.getByRole('status')).toContainText(/Pobrano krój/);

  // 3) Wróć do istniejącego projektu B – MedievalSharp jest od razu do wyboru w Stylu tekstu!
  await page.goto(urlProjektuB);
  await expect(page.getByRole('tree', { name: 'Struktura karty' })).toBeVisible({ timeout: 15000 });
  await zaznacz(page, 'Opis');
  const styl = await sekcja(page, 'Styl tekstu');
  const wyborCzcionki = styl.getByLabel('Czcionka', { exact: true });
  await expect(wyborCzcionki.locator('option[value="MedievalSharp"]')).toHaveCount(1);
  await wyborCzcionki.selectOption('MedievalSharp');
  await zapisano(page);
  await expect(wyborCzcionki).toHaveValue('MedievalSharp');
});

test('Krok Karty: eksport przygotowanego szablonu CSV z lewego paska (bez kart i z kartą)', async ({
  page,
}) => {
  await kreator(page, {
    nazwa: 'Zaklęcia Warlocka',
    format: 'Standard / Poker',
    uklad: 'Tytuł i opis',
  });
  await dodaj(page, 'Tekst', 'Koszt');
  await page.getByRole('button', { name: 'Przejdź do kart →', exact: true }).click();
  await expect(page).toHaveURL(/#\/projekt\/[^/]+\/karty$/, { timeout: 15000 });

  const przyciskCsv = page
    .getByRole('navigation', { name: 'Dodaj karty' })
    .getByRole('button', { name: 'Eksport do CSV', exact: true });
  const pobierzCsv = async () => {
    const [pobranie] = await Promise.all([page.waitForEvent('download'), przyciskCsv.click()]);
    expect(pobranie.suggestedFilename()).toMatch(/\.csv$/);
    const tresc = readFileSync((await pobranie.path())!, 'utf8');
    expect(tresc.startsWith('\uFEFF')).toBe(true);
    return tresc
      .replace(/^\uFEFF/, '')
      .trim()
      .split(/\r?\n/);
  };

  // Bez kart: sam wiersz nagłówków (pola szablonu i „Ilość”).
  const [naglowki, ...bezKart] = await pobierzCsv();
  expect(naglowki!.split(',')).toEqual(['Tytuł', 'Opis', 'Koszt', 'Ilość']);
  expect(bezKart).toEqual([]);

  // Z zaznaczoną kartą: przycisk dalej dostępny, w pliku także wiersz karty.
  await kartaWKrokuKart(page, 'Zaklęcia Warlocka', { Tytuł: 'Pakt', Koszt: '2' });
  const wiersze = await pobierzCsv();
  expect(wiersze).toHaveLength(2);
  expect(wiersze[1]).toContain('Pakt');
});
