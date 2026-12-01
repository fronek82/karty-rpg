import { expect, test } from '@playwright/test';
import { zapisano } from './pomoc';
import { nowySzablon } from './szablonUI';

/*
 * Etap 3.5 B: okno „Nowy szablon” – format Bridge, Mini Euro 44×68 mm, Enter zatwierdza okno,
 * „Rozmiar jak…” przy tyle (rozmiar i zaokrąglenie rogów przodu z „Moich szablonów”).
 */

test('okno „Nowy szablon”: Bridge, Mini Euro 44×68, Enter i „Rozmiar jak…” przy tyle', async ({
  page,
}) => {
  await nowySzablon(page, { nazwa: 'Karta mostu', format: 'Bridge' });
  await page.locator('#karta-szer').waitFor();
  await expect(page.locator('#karta-szer')).toHaveValue('57');
  await expect(page.locator('#karta-wys')).toHaveValue('89');
  // Zaokrąglenie rogów przodu – „Rozmiar jak…” ma je skopiować do tyłu.
  await page.locator('#karta-promien').fill('5');
  await page.locator('#karta-promien').press('Tab');
  await zapisano(page);

  await page.goto('./');
  await page.getByTestId('start-nowy-szablon').click();
  const okno = page.getByTestId('okno-nowy-szablon');
  await expect(okno.locator('.np-format-btn', { hasText: 'Mini Euro' })).toContainText('44×68 mm');
  await expect(okno.locator('.np-format-btn', { hasText: 'Bridge' })).toContainText('57×89 mm');

  // „Rozmiar jak…” jest tylko przy tyle.
  const rozmiarJak = okno.getByLabel('Rozmiar jak…');
  await expect(rozmiarJak).toHaveCount(0);
  await okno.getByRole('button', { name: /^Tył/ }).click();
  await rozmiarJak.selectOption({ label: 'Karta mostu (57×89 mm)' });
  await expect(okno.locator('.np-format-btn', { hasText: 'Własny' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(okno.getByLabel('Szerokość (mm)')).toHaveValue('57');
  await expect(okno.getByLabel('Wysokość (mm)')).toHaveValue('89');

  // Enter w polu nazwy zatwierdza okno.
  const nazwa = okno.getByLabel('Nazwa szablonu');
  await nazwa.fill('Tył mostu');
  await nazwa.press('Enter');
  await expect(page).toHaveURL(/#\/szablon\/[^/]+$/, { timeout: 15000 });
  await expect(page.locator('#karta-szer')).toHaveValue('57');
  await expect(page.locator('#karta-wys')).toHaveValue('89');
  await expect(page.locator('#karta-promien')).toHaveValue('5');
});
