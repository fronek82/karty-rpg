import { expect, test } from '@playwright/test';
import { plikSzablonu } from './kartkaUI';
import { zapisano } from './pomoc';
import { drzewo, nowySzablon } from './szablonUI';

/** Etap 3.5 A2: import pliku w edytorze „Moich szablonów” dodaje nowy wpis, nie zastępuje bieżącego. */
test('import w edytorze „Moich szablonów” zawsze dodaje nowy szablon', async ({ page }) => {
  await nowySzablon(page, { nazwa: 'Oryginał', uklad: 'Tytuł i opis' });
  const adres = page.url();
  const nazwa = page.locator('.ui2-naglowek input.nazwa-projektu');

  const importuj = async () => {
    await page.getByTestId('menu-szablon-przycisk').click();
    const [wybor] = await Promise.all([
      page.waitForEvent('filechooser'),
      page
        .getByTestId('menu-szablon')
        .getByRole('menuitem', { name: 'Importuj jako nowy szablon…' })
        .click(),
    ]);
    await wybor.setFiles(plikSzablonu());
  };

  await importuj();
  await expect(
    page.getByRole('link', { name: /^Dodano do „Moich szablonów”: „Czar \(test\)”/ }),
  ).toBeVisible();
  // Ten sam plik drugi raz – kolejny wpis (z sufiksem), nie połączenie z pierwszym.
  await importuj();
  const link = page.getByRole('link', {
    name: /^Dodano do „Moich szablonów”: „Czar \(test\) \(2\)”/,
  });
  await expect(link).toBeVisible();

  // Bieżący szablon bez zmian i bez niezapisanych zmian.
  await expect(page).toHaveURL(adres);
  await expect(nazwa).toHaveValue('Oryginał');
  await zapisano(page);

  await link.click();
  await expect(page).not.toHaveURL(adres);
  await expect(drzewo(page)).toBeVisible({ timeout: 15000 });
  await expect(nazwa).toHaveValue('Czar (test) (2)');
});
