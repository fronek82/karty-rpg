import { expect, test, type Page } from '@playwright/test';
import { drzewo } from './szablonUI';

/** Okno „Nowy szablon”: układ startowy przodu i tyłu (etap A2). */

async function otworzOkno(page: Page) {
  await page.goto('./');
  await page.getByTestId('start-nowy-szablon').click();
  const okno = page.getByTestId('okno-nowy-szablon');
  await expect(okno).toBeVisible();
  return okno;
}

const uklady = (okno: ReturnType<Page['getByTestId']>) =>
  okno.getByRole('group', { name: 'Układ startowy' });

test('domyślnie pusta karta swobodna; „Tytuł i opis” daje pola w edytorze', async ({ page }) => {
  let okno = await otworzOkno(page);
  await expect(uklady(okno).getByRole('button')).toHaveText([
    'Pusta, swobodna',
    'Tytuł i opis',
    'Tytuł, siatka 2×2, stopka',
    'Pusta, w kolumnie',
  ]);
  await expect(uklady(okno).getByRole('button', { name: 'Pusta, swobodna' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await okno.getByLabel('Nazwa szablonu').fill('Pusta');
  await okno.getByRole('button', { name: 'Utwórz szablon' }).click();
  await expect(page).toHaveURL(/#\/szablon\/[^/]+$/, { timeout: 15000 });
  await expect(drzewo(page).getByRole('treeitem')).toHaveCount(1);

  okno = await otworzOkno(page);
  await okno.getByLabel('Nazwa szablonu').fill('Z polami');
  await uklady(okno).getByRole('button', { name: 'Tytuł i opis' }).click();
  await expect(uklady(okno).getByRole('button', { name: 'Tytuł i opis' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await okno.getByRole('button', { name: 'Utwórz szablon' }).click();
  await expect(page).toHaveURL(/#\/szablon\/[^/]+$/, { timeout: 15000 });
  await expect(drzewo(page).getByRole('treeitem', { name: /^Tytuł – / })).toBeVisible();
  await expect(drzewo(page).getByRole('treeitem', { name: /^Opis – / })).toBeVisible();
});

test('tył ma własne układy; „Logo na środku” dodaje grafikę', async ({ page }) => {
  const okno = await otworzOkno(page);
  await okno.getByRole('button', { name: /^Tył/ }).click();
  await expect(uklady(okno).getByRole('button')).toHaveText([
    'Pusta',
    'Logo na środku',
    'Wzór',
    'Ozdobna ramka',
  ]);
  await uklady(okno).getByRole('button', { name: 'Logo na środku' }).click();
  await okno.getByRole('button', { name: 'Utwórz szablon' }).click();
  await expect(page).toHaveURL(/#\/szablon\/[^/]+$/, { timeout: 15000 });
  await expect(drzewo(page).getByRole('treeitem')).toHaveCount(2);
});
