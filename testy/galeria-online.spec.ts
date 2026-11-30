import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { otworzUstawieniaAplikacji } from './pomoc';

/**
 * Kuratorowana galeria szablonów online i import z linku URL (M5-3) na zakładce „Przykłady” Startu
 * (etap 3.5, punkt 12; dawniej ekran `#/wlasne`): filtrowanie, wyszukiwanie, podgląd awers+rewers
 * z silnika, dodanie do „Moich szablonów” i dalsza praca w trybie offline oraz import z URL
 * (PL/EN + ciemny motyw).
 */

async function doPrzykladow(page: Page, zakladka = 'Przykłady') {
  await page.goto('./#/');
  await page.getByRole('tab', { name: zakladka }).click();
}

test('galeria online: filtry, podgląd awers+rewers, dodanie do „Moich szablonów” i tryb offline', async ({
  page,
  context,
}) => {
  // Startujemy ze strony głównej, żeby wczytać moduł listy przed testem offline.
  await doPrzykladow(page);

  const sekcja = page.locator('.galeria-online');
  await expect(
    sekcja.getByRole('heading', { level: 2, name: /Galeria szablonów online/ }),
  ).toBeVisible();
  await expect(sekcja.locator('[data-galeria-szablon]')).toHaveCount(5);

  // Informacja o autorze i licencji jest widoczna na karcie szablonu.
  const przedmiot = sekcja.locator('[data-galeria-szablon="przedmiot-z-rewersem"]');
  await expect(przedmiot).toContainText('Licencja: MIT');
  await expect(przedmiot).toContainText('z rewersem');

  // Podgląd z silnika renderuje zarówno awers, jak i rewers (SVG z konturami glifów).
  await przedmiot.getByRole('button', { name: 'Podgląd' }).click();
  await expect(przedmiot.locator('.galeria-podglad-svg svg')).toHaveCount(2, { timeout: 15000 });
  await expect(
    przedmiot.locator('.galeria-podglad-svg svg').nth(1).locator('path').first(),
  ).toBeAttached();
  await expect(przedmiot).toContainText('Przód');
  await expect(przedmiot).toContainText('Tył');

  // Bez osobnej biblioteki szablonów – szablon trafia do „Moich szablonów” jednym przyciskiem.
  await expect(przedmiot.getByRole('button', { name: 'Do biblioteki' })).toHaveCount(0);

  // Filtrowanie po frazie i przełączniku „Tylko z tyłem”.
  await sekcja.getByLabel('Szukaj szablonu').fill('tarot');
  await expect(sekcja.locator('[data-galeria-szablon]')).toHaveCount(1);
  await expect(sekcja.locator('[data-galeria-szablon="postac-tarot"]')).toBeVisible();

  await sekcja.getByLabel('Szukaj szablonu').fill('');
  await sekcja.getByLabel('Tylko z tyłem').check();
  await expect(sekcja.locator('[data-galeria-szablon]')).toHaveCount(3);
  await sekcja.getByLabel('Tylko z tyłem').uncheck();

  // Pobranie i dodanie do „Moich szablonów” jednym kliknięciem – otwiera edytor szablonu.
  await przedmiot.getByRole('button', { name: 'Dodaj do „Moich szablonów”' }).click();
  await expect(page).toHaveURL(/#\/szablon\//, { timeout: 15000 });
  await expect(page.getByRole('tree', { name: 'Struktura karty' })).toBeVisible({
    timeout: 15000,
  });

  // Szablon działa lokalnie w IndexedDB po przełączeniu w tryb offline (zero zapytań sieciowych).
  await context.setOffline(true);
  expect(await page.evaluate(() => navigator.onLine)).toBe(false);
  await page.goto('./#/');
  await page.getByRole('tab', { name: /^Szablony/ }).click();
  const kafelki = page.locator('.kafelek-projektu');
  await expect(kafelki.filter({ hasText: 'Karta przedmiotu' })).toHaveCount(1);
  await expect(kafelki.filter({ hasText: 'Rewers przedmiotu' })).toHaveCount(1);
  await page.getByRole('tab', { name: 'Moje projekty' }).click();
  await expect(kafelki).toHaveCount(0);
  await context.setOffline(false);
});

test('import szablonu z linku URL (walidacja, błąd HTTP, poprawna paczka) oraz EN + ciemny motyw', async ({
  page,
}) => {
  const paczkaBajty = readFileSync(resolve('public/galeria/zdarzenie-poziome.kartyrpg-szablon'));

  await page.route('https://szablony.example/**', async (route) => {
    const url = route.request().url();
    if (url.endsWith('brak.kartyrpg-szablon')) {
      await route.fulfill({ status: 404, body: 'not found' });
      return;
    }
    if (url.endsWith('zepsuty.kartyrpg-szablon')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/zip',
        body: 'to-nie-jest-zip',
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/zip',
      body: paczkaBajty,
    });
  });

  await doPrzykladow(page);
  const sekcja = page.locator('.galeria-online');
  const poleUrl = sekcja.getByLabel('Adres URL pliku .kartyrpg-szablon');
  const przyciskUrl = sekcja.getByRole('button', { name: 'Pobierz i dodaj do „Moich szablonów”' });

  // Niebezpieczny schemat odrzucony przed zapytaniem sieciowym.
  await poleUrl.fill('javascript:alert(1)');
  await przyciskUrl.click();
  await expect(sekcja.getByRole('alert')).toContainText('https://');

  // Błąd HTTP 404 pokazuje czytelny komunikat.
  await poleUrl.fill('https://szablony.example/brak.kartyrpg-szablon');
  await przyciskUrl.click();
  await expect(sekcja.getByRole('alert')).toContainText('404');

  // Uszkodzony plik odrzucony przed zapisem do bazy.
  await poleUrl.fill('https://szablony.example/zepsuty.kartyrpg-szablon');
  await przyciskUrl.click();
  await expect(sekcja.getByRole('alert')).toBeVisible();

  // Przełączenie na angielski i ciemny motyw.
  const menuUst = await otworzUstawieniaAplikacji(page);
  await menuUst.getByRole('button', { name: 'EN', exact: true }).click();
  await menuUst.getByRole('button', { name: /Dark theme|Motyw ciemny/i }).click();
  await page.keyboard.press('Escape');
  await expect(
    sekcja.getByRole('heading', { level: 2, name: /Online template gallery/ }),
  ).toBeVisible();
  await expect(sekcja.locator('[data-galeria-szablon="przedmiot-z-rewersem"]')).toContainText(
    'Item card (with back)',
  );

  // Poprawna paczka z URL trafia do „Moich szablonów” i otwiera edytor szablonu.
  await sekcja
    .getByLabel('URL of a .kartyrpg-szablon file')
    .fill('https://szablony.example/zdarzenie.kartyrpg-szablon');
  await sekcja.getByRole('button', { name: 'Download and add to “My templates”' }).click();
  await expect(page).toHaveURL(/#\/szablon\//, { timeout: 15000 });
  await expect(page.getByRole('tree', { name: 'Card structure' })).toBeVisible({ timeout: 15000 });
});
