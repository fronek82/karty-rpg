import { expect, test, type Page } from '@playwright/test';
import { drzewo } from './szablonUI';

/**
 * Zakładka „Przykłady” na Starcie (etap 3.5, punkt 12; dawniej ekran `#/wlasne`): kafelki
 * przykładowych szablonów z podglądem liczonym silnikiem. Klik dodaje przykład do „Moich szablonów”
 * i otwiera jego edytor `#/szablon/<id>`. Galeria online – galeria-online.spec.ts.
 */

const NAZWY = [
  'Karta z opisem',
  'Blok statystyk',
  'Karta z rzędem wartości',
  'Karta ozdobna',
  'Karta swobodna',
];

const przyklady = (page: Page) => page.locator('.przyklady-start');

async function wejdz(page: Page, zakladka = 'Przykłady') {
  await page.goto('./#/');
  await page.getByRole('tab', { name: zakladka }).click();
  await expect(przyklady(page).locator('[data-podglad]')).toHaveCount(5);
  await expect(przyklady(page).locator('.szkielet')).toHaveCount(0, { timeout: 15000 });
}

async function edytorOtwarty(page: Page) {
  await expect(page).toHaveURL(/#\/szablon\/[^/]+$/, { timeout: 15000 });
  await expect(drzewo(page)).toBeVisible({ timeout: 15000 });
}

/** Nazwy kafelków na zakładce „Moje szablony”. */
async function mojeSzablony(page: Page) {
  await page.goto('./#/');
  await page.getByRole('tab', { name: /^Szablony/ }).click();
  return page.locator('.kafelek-projektu .naglowek-kafelka-projektu');
}

test('zakładka „Przykłady”: pięć kafelków z podglądem z silnika, bez wyszukiwania', async ({
  page,
}) => {
  await wejdz(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Przykłady' })).toBeVisible();
  await expect(page.locator('.riso-szukaj')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 2, name: /Przykładowe szablony/ })).toBeVisible();
  const kafelki = przyklady(page).locator('[data-podglad]');
  for (let i = 0; i < NAZWY.length; i++) {
    await expect(kafelki.nth(i).locator('b')).toHaveText(NAZWY[i]!);
    await expect(kafelki.nth(i)).toContainText('Kliknij, aby dodać do „Moich szablonów”');
    await expect(kafelki.nth(i).locator('.papier-svg svg')).toBeVisible();
  }
  await expect(kafelki.first().locator('svg path').first()).toBeAttached();
  for (const gra of ['Mausritter', 'Dungeons', 'Warhammer', 'Pierścień'])
    await expect(przyklady(page).getByText(gra)).toHaveCount(0);
  // Wybrana zakładka zostaje po przeładowaniu (sessionStorage).
  await page.reload();
  await expect(page.getByRole('tab', { name: 'Przykłady' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

test('miniatury nie są zniekształcone: proporcje karty poziomej i pionowej', async ({ page }) => {
  await wejdz(page);
  const proporcje = async (id: string) => {
    const r = (await page.locator(`[data-podglad="${id}"] .papier`).boundingBox())!;
    return r.width / r.height;
  };
  expect(Math.abs((await proporcje('statystyki')) - 88 / 63)).toBeLessThan(0.02);
  expect(Math.abs((await proporcje('opis')) - 63 / 88)).toBeLessThan(0.02);
});

test('klik w „Karta z opisem” dodaje szablon do „Moich szablonów” i otwiera edytor', async ({
  page,
}) => {
  await wejdz(page);
  await przyklady(page).getByRole('button', { name: 'Karta z opisem' }).click();
  await edytorOtwarty(page);
  const nazwy = await mojeSzablony(page);
  await expect(nazwy).toHaveCount(1);
  await expect(nazwy).toHaveText(['Karta z opisem']);
  // Projektu nie tworzy.
  await page.getByRole('tab', { name: 'Moje projekty' }).click();
  await expect(page.locator('.kafelek-projektu')).toHaveCount(0);
});

test('każdy przykład trafia do „Moich szablonów”; ponowny klik nie dubluje wpisu', async ({
  page,
}) => {
  for (const nazwa of NAZWY) {
    await wejdz(page);
    await przyklady(page).getByRole('button', { name: nazwa, exact: true }).click();
    await edytorOtwarty(page);
  }
  await wejdz(page);
  await przyklady(page).getByRole('button', { name: 'Blok statystyk' }).dblclick();
  await edytorOtwarty(page);
  await expect(await mojeSzablony(page)).toHaveCount(NAZWY.length);
});

test('klawiatura: Enter na kafelku dodaje szablon, Tab przechodzi po kafelkach', async ({
  page,
}) => {
  await wejdz(page);
  await przyklady(page).getByRole('button', { name: 'Karta z opisem' }).focus();
  await page.keyboard.press('Tab');
  await expect(przyklady(page).getByRole('button', { name: 'Blok statystyk' })).toBeFocused();
  await page.keyboard.press('Enter');
  await edytorOtwarty(page);
});

test('błąd ładowania czcionek: komunikat i „Spróbuj ponownie”', async ({ page }) => {
  let blokuj = true;
  await page.route('**/czcionki/*', (r) => (blokuj ? r.abort() : r.continue()));
  await page.goto('./#/');
  await page.getByRole('tab', { name: 'Przykłady' }).click();
  const alert = page.getByRole('alert').filter({ hasText: 'Nie udało się przygotować podglądów' });
  await expect(alert).toBeVisible({ timeout: 15000 });
  blokuj = false;
  await alert.getByRole('button', { name: 'Spróbuj ponownie' }).click();
  await expect(przyklady(page).locator('.papier-svg svg')).toHaveCount(5, { timeout: 15000 });
});

test.describe('angielski', () => {
  test.use({ locale: 'en-US' });

  test('zakładka w EN: nazwy i klik dodaje szablon', async ({ page }) => {
    await wejdz(page, 'Examples');
    const kafelki = przyklady(page).locator('[data-podglad]');
    const nazwy = [
      'Card with a description',
      'Stat block',
      'Card with a row of values',
      'Ornate card',
      'Free-form card',
    ];
    for (let i = 0; i < nazwy.length; i++)
      await expect(kafelki.nth(i).locator('b')).toHaveText(nazwy[i]!);
    await expect(page.getByText('Click to add to “My templates”').first()).toBeVisible();
    await przyklady(page).getByRole('button', { name: 'Card with a description' }).click();
    await expect(page).toHaveURL(/#\/szablon\/[^/]+$/, { timeout: 15000 });
  });
});
