import { expect, test } from '@playwright/test';
import { nowySzablon, zrobKarty } from './szablonUI';

/** Etap 3.5 A3: „Zrób karty…” zapisuje nowy projekt w bazie od razu (bez Ctrl+S). */
test('projekt z „Zrób karty…” jest w bazie od razu – przeładowanie go nie gubi', async ({
  page,
}) => {
  await nowySzablon(page, { nazwa: 'Karta od razu' });
  await zrobKarty(page);
  const adres = page.url();
  await expect(page.getByRole('navigation', { name: 'Dodaj karty' })).toBeVisible();
  await expect(page.locator('.ui2-stan-zapisu')).toHaveText('✓ zapisano');

  await page.reload();
  await expect(page).toHaveURL(adres);
  await expect(page.getByRole('navigation', { name: 'Dodaj karty' })).toBeVisible({
    timeout: 15000,
  });
  await expect(page.locator('.ui2-stan-zapisu')).toHaveText('✓ zapisano');

  await page.goto('./');
  await page.getByRole('tab', { name: 'Moje projekty' }).click();
  await expect(page.getByText('Karta od razu', { exact: true }).first()).toBeVisible();
});
