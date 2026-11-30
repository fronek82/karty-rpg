import { expect, test } from '@playwright/test';
import { zapisano } from './pomoc';
import { dodaj, kartaWKrokuKart, kreatorSzablonu } from './szablonUI';

/**
 * Obraz w polu karty w kroku Karty (etap 3.5, punkt 4; dawniej tylko stary Edytor kart):
 * wgrywanie, wybór z biblioteki, „Skala” (kadr), ostrzeżenie o niskiej rozdzielczości i jeden
 * wpis w bibliotece przy ponownym wgraniu tego samego pliku.
 */

const LITERA_F = 'testy/zasoby/litera-f.png';

test('krok Karty: wgranie obrazu, wybór z biblioteki, skala i ostrzeżenie DPI, bez duplikatów', async ({
  page,
}) => {
  await kreatorSzablonu(page, { nazwa: 'Karta z obrazem', format: 'Poker', uklad: 'Swobodny' });
  await dodaj(page, 'Obraz', 'Ilustracja');
  const panel = await kartaWKrokuKart(page, 'Karta z obrazem', {});

  // Wgranie pliku przypisuje obraz karcie; podgląd w panelu go rysuje.
  const sekcja = panel.locator('fieldset.sekcja-obrazu');
  await expect(sekcja.locator('legend')).toHaveText('Ilustracja');
  await sekcja.getByTestId('plik-obrazu').setInputFiles(LITERA_F);
  const wybor = sekcja.getByLabel('Ilustracja z biblioteki', { exact: true });
  await expect(wybor).not.toHaveValue('');
  const idObrazu = await wybor.inputValue();
  await expect(panel.locator('.karty-ui2-podglad-przod image')).toHaveCount(1);

  // Kadr: skala 3× – efektywna rozdzielczość spada poniżej 300 dpi.
  await expect(panel.getByText(/dpi/)).toHaveCount(0);
  await sekcja.getByLabel('Skala').fill('3');
  await expect(panel.getByRole('alert').filter({ hasText: /poniżej|tylko \d+ dpi/ })).toBeVisible();
  await expect(panel.getByRole('alert')).toContainText('Ilustracja');
  await sekcja.getByRole('button', { name: 'Resetuj' }).click();
  await expect(panel.getByText(/dpi/)).toHaveCount(0);

  // Druga karta: ten sam plik wgrany ponownie wskazuje istniejący obraz (jedna pozycja na liście).
  await kartaWKrokuKart(page, 'Karta z obrazem', {});
  await sekcja.getByTestId('plik-obrazu').setInputFiles(LITERA_F);
  await expect(wybor).toHaveValue(idObrazu);
  await expect(wybor.locator('option')).toHaveCount(2);
  // Wybór z listy: brak obrazu i z powrotem.
  await wybor.selectOption('');
  await expect(panel.locator('.karty-ui2-podglad-przod image')).toHaveCount(0);
  await wybor.selectOption(idObrazu);
  await expect(panel.locator('.karty-ui2-podglad-przod image')).toHaveCount(1);

  // Po zapisie i przeładowaniu obraz zostaje, a w bibliotece jest jeden wpis.
  await zapisano(page);
  await page.reload();
  await page.getByTestId('kafelek-karty').first().click();
  await expect(
    page
      .getByRole('complementary', { name: 'Karta', exact: true })
      .getByLabel('Ilustracja z biblioteki', { exact: true }),
  ).toHaveValue(idObrazu, { timeout: 15000 });
  await expect(page.locator('.karty-ui2-podglad-przod image')).toHaveCount(1);
  await page.goto('./#/biblioteki/obrazy');
  await expect(page.getByTestId('siatka-biblioteki').locator(':scope > li')).toHaveCount(1);
});
