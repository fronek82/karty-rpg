import { expect, test } from '@playwright/test';
import { karta, kreatorSzablonu, panel, sekcja } from './szablonUI';

/** M2b-7, N8: ramka 9-slice – import PNG do biblioteki użytkownika, edytor wcięć, użycie jako ramka karty. */

test.use({ viewport: { width: 1440, height: 1250 } });

test('ramka 9-slice z PNG: edytor wcięć, podglądy, dpi i użycie w panelu Ramka', async ({
  page,
}) => {
  await kreatorSzablonu(page, {
    nazwa: 'Ramka PNG',
    format: 'Standard / Poker',
    rogi: 0,
    kolor: '#f3e6c8',
    uklad: 'Tytuł i opis',
  });
  await karta(page);
  const rodzaj = (await sekcja(page, 'Ramka karty')).getByLabel('Ramka karty', { exact: true });
  await expect(rodzaj.locator('option[value="obraz"]')).toBeDisabled();

  // N8/R10: biblioteka użytkownika z zakładki Biblioteka w prawym pasku.
  await page.getByRole('button', { name: 'Biblioteka', exact: true }).click();
  await page.getByRole('link', { name: /Otwórz całą bibliotekę/ }).click();
  await expect(page).toHaveURL(/#\/biblioteki\/ozdobniki\?powrot=/);
  await page.getByTestId('plik-png').setInputFiles('testy/zasoby/ramka-testowa.png');
  const siatka = page.getByTestId('siatka-biblioteki');
  await expect(siatka.getByRole('button', { name: 'ramka-testowa', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const edytor = page.getByTestId('edytor-ramki9');
  await expect(edytor).toContainText('120×120 px');

  // Wcięcia: pola liczb i przeciąganie linii.
  const lewo = edytor.getByLabel('Lewo', { exact: true });
  await expect(lewo).toHaveValue('40');
  await lewo.fill('30');
  for (const s of ['Prawo', 'Dół', 'Góra']) await edytor.getByLabel(s, { exact: true }).fill('30');
  const zrodlo = edytor.locator('.zrodlo-ramki9');
  const r = (await zrodlo.boundingBox())!;
  const linia = edytor.getByTestId('linia-lewo');
  const l = (await linia.boundingBox())!;
  await page.mouse.move(l.x + l.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.mouse.move(r.x + r.width * 0.2, r.y + r.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(lewo).toHaveValue('24');
  await linia.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(lewo).toHaveValue('30');
  // Klawiatura: End ustawia największe wcięcie, ale wcięcie przeciwnej strony zostaje.
  await linia.focus();
  await page.keyboard.press('End');
  await expect(lewo).toHaveValue('90');
  await expect(edytor.getByLabel('Prawo', { exact: true })).toHaveValue('30');
  await page.keyboard.press('Home');
  await expect(lewo).toHaveValue('0');
  await page.keyboard.press('PageUp');
  await expect(lewo).toHaveValue('10');
  await expect(linia).toHaveAttribute('aria-valuetext', '10 px obrazu');
  await expect(linia).toHaveAttribute('aria-valuemax', '90');
  await lewo.fill('30');
  // „Takie same na wszystkich bokach”: samo zaznaczenie niczego nie zmienia, dopiero zmiana
  // ustawia cztery wcięcia naraz; odznaczenie wraca do ustawień osobnych.
  await edytor.getByLabel('Takie same na wszystkich bokach').check();
  await expect(edytor.getByLabel('Góra', { exact: true })).toHaveValue('30');
  await edytor.getByLabel('Góra', { exact: true }).fill('28');
  for (const s of ['Prawo', 'Dół', 'Lewo'])
    await expect(edytor.getByLabel(s, { exact: true })).toHaveValue('28');
  await edytor.getByLabel('Takie same na wszystkich bokach').uncheck();
  for (const s of ['Góra', 'Prawo', 'Dół', 'Lewo'])
    await edytor.getByLabel(s, { exact: true }).fill('30');

  // Grubość i dpi: 30 px na 2,5 mm to 305 dpi (bez ostrzeżenia), na 5 mm – 152 dpi.
  const dpi = edytor.getByTestId('dpi-ramki');
  await expect(dpi).toContainText('305 dpi');
  await expect(dpi).not.toContainText('poniżej 300 dpi (');
  await edytor.getByLabel('Grubość ramki na karcie (mm)').fill('5');
  await expect(dpi).toContainText('152 dpi');
  await expect(dpi).toContainText('Rogi mają tylko 152 dpi');
  await edytor.getByLabel('Grubość ramki na karcie (mm)').fill('2.5');

  // Boki i środek zmieniają podglądy (liczba obrazów w SVG).
  const podglad = page.getByTestId('podglad-ramki9-0').locator('svg');
  await expect(podglad.locator('image')).not.toHaveCount(0);
  const powtarzane = await podglad.locator('image').count();
  await edytor.getByRole('button', { name: 'rozciągnij' }).click();
  await expect(podglad.locator('image')).toHaveCount(9);
  expect(powtarzane).toBeGreaterThan(9);
  await edytor.getByRole('button', { name: 'pomiń' }).click();
  await expect(podglad.locator('image')).toHaveCount(8);
  await edytor.getByRole('button', { name: 'powtarzaj równo' }).click();
  await edytor.getByRole('button', { name: 'wypełnij' }).click();
  await expect(podglad.locator('image')).toHaveCount(powtarzane);
  await expect(page.getByTestId('podglad-ramki9-2')).toBeVisible();
  if (process.env.ZRZUTY) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: 'docs/obrazy/m2b-7-ramka-9slice.png' });
  }

  // Użycie: rodzaj „z obrazu” w panelu Ramka karty („Gotowe” wraca do edytora).
  await page.getByTestId('biblioteka-gotowe').click();
  await expect(page.getByRole('tree', { name: 'Struktura karty' })).toBeVisible({ timeout: 15000 });
  await karta(page);
  const r2 = await sekcja(page, 'Ramka karty');
  const rodzaj2 = r2.getByLabel('Ramka karty', { exact: true });
  await expect(rodzaj2.locator('option[value="obraz"]')).toBeEnabled();
  await rodzaj2.selectOption('obraz');
  const podgladKarty = page.locator('.karta-podgladu svg');
  await expect(podgladKarty.locator('image')).not.toHaveCount(0);
  await r2.getByLabel('Grubość ramki (mm)').fill('2.5');
  await expect(panel(page).getByRole('alert')).toHaveCount(0);
  await r2.getByLabel('Grubość ramki (mm)').fill('5');
  await expect(page.getByText(/152 dpi/).first()).toBeVisible();
  // Powrót do „brak” czyści ozdobę.
  await rodzaj2.selectOption('brak');
  await expect(podgladKarty.locator('image')).toHaveCount(0);
});

for (const rozszerzenie of ['svg', 'png'] as const) {
  test(`ramka ${rozszerzenie} z biblioteki w nowym szablonie z ekranu startowego`, async ({
    page,
  }) => {
    await page.goto('./#/biblioteki/ozdobniki');
    if (rozszerzenie === 'svg') {
      await page.getByTestId('plik-svg').setInputFiles('testy/zasoby/gwiazdka.svg');
      await page.getByLabel('Nazwa', { exact: true }).fill('Gwiazdka');
      await page.getByRole('button', { name: 'Dodaj do biblioteki' }).click();
      await page.getByRole('button', { name: 'ramka 9-slice', exact: true }).click();
    } else {
      await page.getByTestId('plik-png').setInputFiles('testy/zasoby/ramka-testowa.png');
    }
    await expect(page.getByTestId('edytor-ramki9')).toBeVisible();

    await page.goto('./');
    await page.getByTestId('start-nowy-szablon').click();
    await page
      .getByTestId('okno-nowy-szablon')
      .getByRole('button', { name: 'Utwórz szablon' })
      .click();
    await expect(page).toHaveURL(/#\/szablon\/[^/]+$/);
    await karta(page);
    const ramka = await sekcja(page, 'Ramka karty');
    await ramka.getByLabel('Ramka karty', { exact: true }).selectOption('obraz');
    const podglad = page.locator('.karta-podgladu svg');
    const fragmenty = podglad.locator(rozszerzenie === 'svg' ? 'use[href*="-s"]' : 'image');
    await expect(fragmenty.first()).toBeVisible();

    await page.locator('header.ui2-naglowek .ui2-stan-zapisu-btn').click();
    await expect(page.locator('header.ui2-naglowek .ui2-stan-zapisu')).toContainText('zapisano');
    await page.reload();
    await expect(fragmenty.first()).toBeVisible();
  });
}
