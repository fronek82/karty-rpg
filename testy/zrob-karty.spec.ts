import { expect, test, type Page } from '@playwright/test';
import { otworzDruk, rozwinSekcje, zapisano } from './pomoc';
import { karta, sekcja } from './szablonUI';

/** Edytor „Moich szablonów”: „Zrób karty z tego szablonu →” / „Zrób karty z tym tyłem →” (A2). */

async function nowySzablon(page: Page, nazwa: string, o: { tyl?: boolean; uklad?: string } = {}) {
  await page.goto('./');
  await page.getByTestId('start-nowy-szablon').click();
  const okno = page.getByTestId('okno-nowy-szablon');
  await okno.getByLabel('Nazwa szablonu').fill(nazwa);
  if (o.tyl) await okno.getByRole('button', { name: /^Tył/ }).click();
  if (o.uklad)
    await okno
      .getByRole('group', { name: 'Układ startowy' })
      .getByRole('button', { name: o.uklad })
      .click();
  await okno.getByRole('button', { name: 'Utwórz szablon' }).click();
  await expect(page).toHaveURL(/#\/szablon\/[^/]+$/, { timeout: 15000 });
  return page.url();
}

test('przód: rogi i kolor w edytorze, niezapisane zmiany trafiają do nowego projektu', async ({
  page,
}) => {
  const adresSzablonu = await nowySzablon(page, 'Wyprawa', { uklad: 'Tytuł i opis' });
  // Rogi i kolor karty ustawia się w edytorze „Moich szablonów” (panel „Karta”).
  await karta(page);
  await page.locator('#karta-promien').fill('5');
  await page.locator('#karta-promien').press('Tab');
  const tlo = await sekcja(page, 'Tło karty');
  await tlo.locator('#karta-tlo-kolor').fill('#336699');
  await expect(page.locator('.karta-podgladu svg [fill="#336699"]').first()).toBeAttached();

  await page.getByRole('button', { name: 'Zrób karty z tego szablonu →' }).click();
  await expect(page).toHaveURL(/#\/projekt\/[^/]+\/karty$/, { timeout: 15000 });
  const zSzablonu = page
    .getByRole('navigation', { name: 'Dodaj karty' })
    .locator('[data-grupa="w-projekcie"]')
    .getByRole('button', { name: 'Wyprawa', exact: true });
  await zSzablonu.click();
  await expect(page.getByTestId('kafelek-karty')).toHaveCount(1);
  const p = page.getByRole('complementary', { name: 'Karta', exact: true });
  await expect(p.getByRole('textbox', { name: 'Tytuł', exact: true })).toBeVisible();
  await expect(p.getByRole('textbox', { name: 'Opis', exact: true })).toBeVisible();
  await expect(
    page.getByTestId('kafelek-karty').locator('svg [fill="#336699"]').first(),
  ).toBeAttached();

  // Szablon w „Moich szablonach” został zapisany przed utworzeniem projektu.
  await zapisano(page);
  await page.goto(adresSzablonu);
  await karta(page);
  await expect(page.locator('#karta-promien')).toHaveValue('5');
});

test('tył: projekt z tym tyłem jako tyłem talii', async ({ page }) => {
  await nowySzablon(page, 'Tył wyprawy', { tyl: true });
  await page.getByRole('button', { name: 'Zrób karty z tym tyłem →' }).click();
  await expect(page).toHaveURL(/#\/projekt\/[^/]+\/karty$/, { timeout: 15000 });
  // Bez przodów: przody dobiera się z „Moich szablonów”; tył jest domyślnym tyłem talii.
  await expect(page.getByTestId('kafelek-karty')).toHaveCount(0);
  const druk = await otworzDruk(page);
  const tyly = await rozwinSekcje(druk, 'Tyły talii');
  await expect(tyly.getByLabel('Domyślny tył talii').locator('option:checked')).toHaveText(
    'Tył wyprawy',
  );
});
