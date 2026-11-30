import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { kliknijPobierzPdf, nowaPustaKartka, otworzDruk, otworzUstawieniaAplikacji } from './pomoc';

/**
 * Etap 2 przebudowy UI:
 * - wybór „Przód / Tył” (dawniej osobny krok, od A2 w oknie „Nowy szablon”),
 * - przeniesienie „Pobierz PDF” do rozwijanego menu „Pobierz” (bez osobnego przycisku obok).
 */

test('Nowy szablon: wybór Przód / Tył w oknie (PL i EN), Tył otwiera edytor tyłu', async ({
  page,
}) => {
  // A2: dawny krok „Przód / Tył” (`#/wlasne/nowy`) jest teraz częścią okna „Nowy szablon”.
  await page.goto('./');
  await page.getByTestId('start-nowy-szablon').click();
  let okno = page.getByTestId('okno-nowy-szablon');
  const przod = okno.getByRole('button', { name: /^Przód/ });
  const tyl = okno.getByRole('button', { name: /^Tył/ });
  await expect(przod).toHaveAttribute('aria-pressed', 'true');
  await expect(tyl).toHaveAttribute('aria-pressed', 'false');
  // Anuluj zamyka okno.
  await okno.getByRole('button', { name: 'Anuluj', exact: true }).click();
  await expect(okno).toHaveCount(0);

  // Język angielski: Front i Back.
  const menuUst = await otworzUstawieniaAplikacji(page);
  await menuUst
    .getByRole('group', { name: /^(Język|Language)$/ })
    .getByRole('button', { name: 'EN', exact: true })
    .click();
  await page.keyboard.press('Escape');
  await page.getByTestId('start-nowy-szablon').click();
  okno = page.getByTestId('okno-nowy-szablon');
  await expect(okno.getByRole('button', { name: /^Front/ })).toBeVisible();
  await expect(okno.getByRole('button', { name: /^Back/ })).toBeVisible();

  // Tył: edytor tyłu w „Moich szablonach”.
  await okno.getByRole('button', { name: /^Back/ }).click();
  await okno.getByRole('button', { name: 'Create template' }).click();
  await expect(page).toHaveURL(/#\/szablon\/[^/]+$/, { timeout: 15000 });
  await expect(page.getByRole('tree', { name: 'Card structure' })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('button', { name: 'Make cards with this back →' })).toBeVisible();
});

test('Pobierz PDF i rozwijane menu Pobierz mają kontrast AA i pobierają poprawny PDF', async ({
  page,
}) => {
  await nowaPustaKartka(page);
  await otworzDruk(page);
  await expect(
    page.locator('header.ui2-naglowek').getByRole('button', { name: /Pobierz PDF/ }),
  ).toBeVisible();

  const przyciskPobierz = page.getByRole('button', { name: 'Pobierz', exact: true });
  await expect(przyciskPobierz).toHaveClass(/glowny/);

  const sprawdzKontrast = async (opis: string) => {
    const { tlo, tekst } = await przyciskPobierz.evaluate((el) => {
      const naRgb = (w: string): [number, number, number] => {
        const c = document.createElement('canvas');
        c.width = 1;
        c.height = 1;
        const ctx = c.getContext('2d')!;
        ctx.fillStyle = w;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
        return [r!, g!, b!];
      };
      const cs = getComputedStyle(el);
      return { tlo: naRgb(cs.backgroundColor), tekst: naRgb(cs.color) };
    });
    const lum = ([r, g, b]: [number, number, number]) => {
      const lin = (v: number) => {
        const x = v / 255;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    };
    const [a, b] = [lum(tlo), lum(tekst)].sort((x, y) => y - x);
    expect((a! + 0.05) / (b! + 0.05), `${opis}: kontrast AA`).toBeGreaterThanOrEqual(4.5);
  };

  await sprawdzKontrast('spoczynek');
  await przyciskPobierz.hover();
  await sprawdzKontrast('hover');
  await przyciskPobierz.click();
  await expect(przyciskPobierz).toHaveAttribute('aria-expanded', 'true');
  await sprawdzKontrast('otwarte menu');
  await page.keyboard.press('Escape');

  const [pobranie] = await Promise.all([page.waitForEvent('download'), kliknijPobierzPdf(page)]);
  expect(pobranie.suggestedFilename()).toMatch(/\.pdf$/);
  const bajty = await readFile((await pobranie.path())!);
  expect(bajty.subarray(0, 5).toString()).toBe('%PDF-');
});
