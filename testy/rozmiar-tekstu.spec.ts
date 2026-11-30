import { expect, test, type Page } from '@playwright/test';
import { dodaj } from './szablonUI';

/** Rozmiar tekstu w kroku Karty: „Ta karta”, „Zaznaczone”, „Wszystkie karty”, przywracanie. */

const panel = (page: Page) => page.getByRole('complementary', { name: 'Karta' });
const wierszOpisu = (page: Page) =>
  panel(page).getByRole('group', { name: 'Rozmiar tekstu: Opis' });
const wartosc = (page: Page) => wierszOpisu(page).getByTestId('rozmiar-wartosc');
const pt = async (page: Page) =>
  Number(/Aa ([\d,]+) pt/.exec((await wartosc(page).textContent()) ?? '')![1]!.replace(',', '.'));
const kafelek = (page: Page, i: number) => page.getByTestId('kafelek-karty').nth(i);

test('rozmiar tekstu pola: jedna karta, zaznaczone, wszystkie karty i przywracanie', async ({
  page,
}) => {
  await page.goto('./');
  await page.getByTestId('start-nowy-szablon').click();
  await page
    .getByTestId('okno-nowy-szablon')
    .getByRole('button', { name: 'Utwórz szablon' })
    .click();
  await expect(page).toHaveURL(/#\/szablon\/[^/]+$/, { timeout: 15000 });
  await dodaj(page, 'Tekst', 'Opis');
  await page
    .locator('header.ui2-naglowek')
    .getByRole('button', { name: 'Zapisz', exact: true })
    .click();
  await expect(page.locator('header.ui2-naglowek')).toContainText(/zapisano/i);
  await page.getByRole('link', { name: '← Szablony' }).click();

  await page.getByTestId('start-nowe-karty').click();
  const okno = page.getByTestId('okno-nowy-projekt');
  await okno.getByTestId('np-lista-szablonow').locator('button').first().click();
  await okno.getByRole('button', { name: 'Utwórz projekt' }).click();
  await expect(page).toHaveURL(/#\/projekt\/[^/]+\/karty$/);
  const btnSzablon = page
    .getByRole('navigation', { name: 'Dodaj karty' })
    .locator('.ui2-pasek-grupa')
    .first()
    .locator('button')
    .first();
  await btnSzablon.click();
  await btnSzablon.click();
  await expect(page.getByTestId('kafelek-karty')).toHaveCount(2);

  // Karta 1: „Ta karta” (domyślnie) – +0,5 pt, dopisek, podgląd kafelka się zmienia.
  await kafelek(page, 0).click();
  await panel(page).getByRole('textbox', { name: 'Opis', exact: true }).fill('Ala ma kota');
  await expect(panel(page).getByRole('button', { name: 'Ta karta' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const bazowy = await pt(page);
  const svgPrzed = await kafelek(page, 0).locator('svg').innerHTML();
  await wierszOpisu(page).getByRole('button', { name: 'Zwiększ tekst: Opis' }).click();
  await expect(wartosc(page)).toContainText(`${String(bazowy + 0.5).replace('.', ',')} pt`);
  await expect(wartosc(page)).toContainText('ta karta');
  await expect.poll(() => kafelek(page, 0).locator('svg').innerHTML()).not.toBe(svgPrzed);

  // Karta 2 bez zmian.
  await kafelek(page, 1).click();
  expect(await pt(page)).toBe(bazowy);

  // „Wszystkie karty”: karta 2 dziedziczy, karta 1 ma własny rozmiar (wygrywa).
  await panel(page)
    .getByRole('button', { name: /^Wszystkie karty/ })
    .click();
  await wierszOpisu(page).getByRole('button', { name: 'Zmniejsz tekst: Opis' }).click();
  await wierszOpisu(page).getByRole('button', { name: 'Zmniejsz tekst: Opis' }).click();
  expect(await pt(page)).toBe(bazowy - 1);
  await panel(page).getByRole('button', { name: 'Ta karta' }).click();
  await expect(wartosc(page)).toContainText('wszystkie karty');
  await kafelek(page, 0).click();
  expect(await pt(page)).toBe(bazowy + 0.5);

  // Zaznaczone karty: obie zmienione o krok; różne rozmiary – „różne”.
  await kafelek(page, 1).click({ modifiers: ['Control'] });
  await panel(page).getByRole('button', { name: 'Zaznaczone karty (2)' }).click();
  await expect(wartosc(page)).toContainText('różne');
  await wierszOpisu(page).getByRole('button', { name: 'Zwiększ tekst: Opis' }).click();
  await kafelek(page, 0).click();
  expect(await pt(page)).toBe(bazowy + 1);
  await kafelek(page, 1).click();
  expect(await pt(page)).toBe(bazowy - 0.5);

  // Przywróć z szablonu: karta 2 wraca do „wszystkich kart”, potem do szablonu.
  await wierszOpisu(page).getByRole('button', { name: 'Przywróć z szablonu: Opis' }).click();
  expect(await pt(page)).toBe(bazowy - 1);
  await panel(page)
    .getByRole('button', { name: /^Wszystkie karty/ })
    .click();
  await wierszOpisu(page).getByRole('button', { name: 'Przywróć z szablonu: Opis' }).click();
  expect(await pt(page)).toBe(bazowy);
  await expect(wierszOpisu(page).getByRole('button', { name: /Przywróć/ })).toHaveCount(0);
});
