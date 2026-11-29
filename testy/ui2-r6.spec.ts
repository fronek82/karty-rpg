import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { odczytajCsv } from '../src/dane/importTabeli';
import { dodaj } from './szablonUI';

test('R6: Krok 2 Karty – dodawanie kart, Podgląd/Tabela, Przód/Tył/Obie, kopie i tył karty', async ({
  page,
}) => {
  // Utworzenie osobnych szablonów przodu i tyłu z polem Tekst i projektu z tego szablonu (Plan S S5).
  await page.goto('./');
  await page.getByTestId('start-nowy-szablon').click();
  const oknoSz = page.getByTestId('okno-nowy-szablon');

  await oknoSz.getByRole('button', { name: 'Utwórz szablon' }).click();
  await expect(page).toHaveURL(/#\/szablon\/[^/]+$/, { timeout: 15000 });
  await expect(page.locator('.karta-podgladu')).toBeVisible();

  await dodaj(page, 'Tekst', 'Opis');
  await page
    .locator('header.ui2-naglowek')
    .getByRole('button', { name: 'Zapisz', exact: true })
    .click();
  await expect(page.locator('header.ui2-naglowek')).toContainText(/zapisano/i);
  await page.getByRole('link', { name: '← Szablony' }).click();
  await page.getByTestId('start-nowy-szablon').click();
  const oknoTylu = page.getByTestId('okno-nowy-szablon');
  await oknoTylu.getByLabel('Nazwa szablonu').fill('Tył testowy');
  await oknoTylu.getByRole('button', { name: /Tył \(rewers\)/ }).click();
  await oknoTylu.getByRole('button', { name: 'Utwórz szablon' }).click();
  await page.getByRole('link', { name: '← Szablony' }).click();
  await expect(page.getByTestId('kafelek-szablonu')).toHaveCount(2, { timeout: 10000 });

  await page.getByTestId('start-nowe-karty').click();
  const okno = page.getByTestId('okno-nowy-projekt');
  await okno.getByTestId('np-lista-szablonow').locator('button').first().click();
  await okno
    .getByLabel('Domyślny szablon tyłu', { exact: false })
    .selectOption({ label: 'Tył testowy · 63×88 mm' });
  await okno.getByRole('button', { name: 'Utwórz projekt' }).click();
  await expect(page).toHaveURL(/#\/projekt\/[^/]+\/karty$/);
  await expect(page.getByTestId('pasek-stanu-kart')).toBeVisible();

  // Dodajemy dwie karty klikając szablon w lewym pasku „Dodaj karty”.
  const pasekKart = page.getByRole('navigation', { name: 'Dodaj karty' });
  const btnSzablon = pasekKart.locator('.ui2-pasek-grupa').first().locator('button').first();
  await btnSzablon.click();
  await btnSzablon.click();
  await expect(page.getByTestId('kafelek-karty')).toHaveCount(2);

  // Długi opis można edytować w kilku wierszach i rozciągnąć za dolny róg.
  const opis = page
    .getByRole('complementary', { name: 'Karta' })
    .getByRole('textbox', { name: 'Opis', exact: true });
  await opis.fill('Pierwszy akapit.\nDrugi akapit.');
  await opis.scrollIntoViewIfNeeded();
  const przed = (await opis.boundingBox())!;
  const rogX = przed.x + przed.width - 4;
  const rogY = przed.y + przed.height - 4;
  await page.mouse.move(rogX, rogY);
  await page.mouse.down();
  await page.mouse.move(rogX, rogY + 60, { steps: 5 });
  await page.mouse.up();
  await expect
    .poll(async () => (await opis.boundingBox())?.height ?? 0)
    .toBeGreaterThan(przed.height + 40);
  await expect(opis).toHaveValue('Pierwszy akapit.\nDrugi akapit.');

  // Zmiana liczby kopii (− / +) aktualizuje odznakę ×N na kafelku i pasek stanu.
  await page.getByTestId('kopie-plus').click();
  await page.getByTestId('kopie-plus').click();
  await expect(page.getByTestId('kopie-wartosc')).toHaveText('3');
  await expect(page.getByTestId('odznaka-kopii')).toHaveText('×3');
  await expect(page.getByTestId('pasek-stanu-kart')).toContainText('2 kart · 4 do druku');

  // Wybór tyłu karty (Brak tyłu vs Domyślny).
  const wyborTylu = page.getByTestId('wybor-tylu-karty');
  await wyborTylu.selectOption('__brak__');
  await expect(wyborTylu).toHaveValue('__brak__');
  await wyborTylu.selectOption('__domyslny__');

  // Przełącznik strony: Przód → Tył → Obie.
  await page.getByRole('tab', { name: 'Tył' }).click();
  await expect(page.getByTestId('podglad-tyl')).toHaveCount(2);
  await page.getByRole('tab', { name: 'Obie' }).click();
  await expect(page.getByTestId('podglad-przod')).toHaveCount(2);
  await expect(page.getByTestId('podglad-tyl')).toHaveCount(2);

  // Przełącznik widoku: Podgląd → Tabela i edycja komórki.
  await page.getByRole('tab', { name: 'Tabela' }).click();
  const tabela = page.getByTestId('tabela-kart');
  await expect(tabela).toBeVisible();
  const opisyWTabeli = tabela.locator('tbody textarea');
  await expect(opisyWTabeli.nth(1)).toHaveValue('Pierwszy akapit.\nDrugi akapit.');
  const pierwszaKomorka = opisyWTabeli.first();
  await pierwszaKomorka.fill('Miecz ognia');
  await expect(pierwszaKomorka).toHaveValue('Miecz ognia');

  const [pobranie] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Eksport do CSV' }).click(),
  ]);
  const csv = odczytajCsv(readFileSync((await pobranie.path())!, 'utf8'));
  expect(csv.naglowki).toEqual(['Opis', 'Ilość']);
  expect(csv.wiersze[0]?.komorki).toEqual(['Miecz ognia', '1']);
  expect(csv.wiersze[1]?.komorki[1]).toBe('3');

  // Powrót do Podglądu pokazuje wpisaną nazwę na kafelku.
  await page.getByRole('tab', { name: 'Podgląd' }).click();
  await expect(page.getByTestId('kafelek-karty').first()).toContainText('Miecz ognia');
});
