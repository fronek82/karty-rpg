import { expect, test } from '@playwright/test';
import { eksportujSzablon } from '../src/dane/archiwum';
import { WERSJA_SCHEMATU, type Projekt } from '../src/model/projekt';
import type { Szablon } from '../src/model/szablon';
import { szablonCzaru } from '../src/silnik/__testy__/przyklady';
import { kliknijPobierzPdf, otworzDruk, zapisano } from './pomoc';
import { importujSzablon, kartaWKrokuKart } from './szablonUI';

/** Własne karty: import szablonu, karty w mm na kartce, papier, eksport i import szablonów. */

test.use({ viewport: { width: 1440, height: 1100 } });

/** Plik szablonu (.kartyrpg-szablon) z szablonu zbudowanego w kodzie. */
function plikSzablonu(s: Szablon) {
  const projekt: Projekt = {
    wersja: WERSJA_SCHEMATU,
    id: 'zrodlo',
    nazwa: 'źródło',
    utworzono: '2026-01-01T00:00:00.000Z',
    zmieniono: '2026-01-01T00:00:00.000Z',
    role: {},
    zasoby: [],
    szablony: [s],
    talie: [],
    arkusze: [],
  };
  return {
    name: `${s.id}.kartyrpg-szablon`,
    mimeType: 'application/zip',
    buffer: Buffer.from(eksportujSzablon(projekt, new Map(), s.id).bajty),
  };
}

test('import szablonu → karta 63×88 w kroku Karty, papier zdjęciowy, eksport', async ({ page }) => {
  // Szablon z pliku w „Moich szablonach” (A2; dawna pusta kartka 3×3 z menu slotu – tylko stary
  // Edytor kart, lista w docs/audyt-opus.md) → „Zrób karty…” → karta w kroku Karty.
  await importujSzablon(page, plikSzablonu(szablonCzaru));
  await expect(page.locator('#karta-szer')).toHaveValue('63');
  await kartaWKrokuKart(page, 'Czar (test)', { Nazwa: 'Ognista kula' });
  await expect(page.getByTestId('kafelek-karty').locator('.karty-ui2-kafelek-nazwa')).toHaveText(
    'Ognista kula',
  );
  await zapisano(page);

  // Papier zdjęciowy 10×15: strefa bezpieczeństwa 3 mm widoczna; karta 63×88 mieści się
  // w orientacji poziomej (2 karty).
  const ust = await otworzDruk(page);
  await ust.getByRole('button', { name: 'poziomo' }).click();
  await ust.locator('[data-papier="foto-10x15"]').click();
  await expect(ust.getByLabel('Margines bezpieczeństwa (mm)')).toHaveValue('3');
  await expect(page.locator('.strefa-bezpieczenstwa')).toBeVisible();
  await expect(ust).toContainText('Strona 152 × 102 mm');
  await expect(ust.getByRole('alert')).toHaveCount(0);
  await expect(page.locator('.ostrzezenia-projektu')).toHaveCount(0);

  // PDF się pobiera.
  const [pdf] = await Promise.all([page.waitForEvent('download'), kliknijPobierzPdf(page)]);
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/);

  // Karta została w projekcie.
  await page.goBack();
  await expect(page.getByTestId('kafelek-karty')).toHaveCount(1);
});

test('własny papier: pola wymiarów, odrzucenie zbyt małego, Cofnij przywraca pole', async ({
  page,
}) => {
  await importujSzablon(page, plikSzablonu(szablonCzaru));
  await kartaWKrokuKart(page, 'Czar (test)', {});
  const ust = await otworzDruk(page);
  await ust.locator('[data-papier="wlasny"]').click();
  const szer = ust.getByLabel('Szerokość w pionie (mm)');
  await expect(szer).toHaveValue('210');
  await szer.fill('150');
  await expect(ust).toContainText('Strona 150 × 297 mm');
  // 50 mm – karta 63 mm się nie zmieści: zmiana odrzucona, pole wraca po wyjściu z niego.
  await szer.fill('50');
  await expect(ust.getByRole('alert')).toContainText('nie zmieściłyby się');
  await szer.blur();
  await expect(szer).toHaveValue('150');
  await page.keyboard.press('Control+z');
  await expect(szer).toHaveValue('210');
});
