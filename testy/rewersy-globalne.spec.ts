import { expect, test } from '@playwright/test';
import { otworzDruk, panelDruku, rozwinSekcje, zapisano } from './pomoc';
import { kartaWKrokuKart, nowySzablon } from './szablonUI';

/**
 * Tyły w „Moich szablonach” + wyrównanie lewego menu na ekranie startowym:
 * - lewe menu na ekranie startowym jest obniżone i wyrównane z kartami projektów,
 * - tył zaprojektowany przez „Nowy szablon od zera → Tył” trafia do „Moich szablonów”
 *   (dawniej: do listy „Zapisane tyły”),
 * - w innym projekcie własnym można go wybrać w druku jako tył talii; projekt Mausrittera
 *   (karty jednostronne) nie pokazuje tyłów.
 */

test.use({ viewport: { width: 1440, height: 900 } });

test('ekran startowy: lewa kolumna z przyciskiem + NOWE KARTY wyrównana do sekcji projektów', async ({
  page,
}) => {
  await page.goto('./#/');
  await expect(page.getByRole('heading', { level: 1, name: /Moje projekty/ })).toBeVisible();
  const cialo = (await page.locator('.riso-cialo').boundingBox())!;
  const pierwszyPrzycisk = (await page.getByTestId('start-nowe-karty').boundingBox())!;
  expect(pierwszyPrzycisk.y - cialo.y).toBeGreaterThanOrEqual(24);
});

test('zaprojektowany tył jest w Moich szablonach i można go wybrać w osobnym projekcie', async ({
  page,
}) => {
  // 1) Zaprojektuj tył w „Moich szablonach” (okno „Nowy szablon” → Tył).
  await nowySzablon(page, { nazwa: 'Rewers Warlock', tyl: true });

  // 2) Szablon przodu („Warlock! Czary”), z niego projekt z jedną kartą.
  await nowySzablon(page, { nazwa: 'Warlock! Czary', uklad: 'Tytuł i opis' });
  await kartaWKrokuKart(page, 'Warlock! Czary', {});
  await zapisano(page);

  // 4) W „Druk” rewers jest dostępny w sekcji „Tyły talii”.
  await otworzDruk(page);
  const druk = panelDruku(page);
  const tyly = await rozwinSekcje(druk, 'Tyły talii');
  await expect(
    tyly
      .getByLabel('Domyślny tył talii')
      .locator('optgroup[label="Z Moich szablonów"] option', { hasText: 'Rewers Warlock' }),
  ).toHaveCount(1);
  await expect(tyly.locator('optgroup[label="Zapisane tyły"]')).toHaveCount(0);

  // 5) Projekt Mausrittera ma karty jednostronne – bez wyboru rewersów (etap N1).
  await page.goto('./#/');
  await page.getByTestId('start-mausritter').click();
  await page.getByTestId('start-pusty-arkusz').click();
  await expect(page.locator('.strona-kartki .warstwa').first()).toBeVisible({ timeout: 15000 });
  const drukMaus = await otworzDruk(page);
  await expect(drukMaus.getByLabel('Domyślny tył talii')).toHaveCount(0);
  await expect(drukMaus.getByRole('button', { name: /Nowy tył/ })).toHaveCount(0);
});
