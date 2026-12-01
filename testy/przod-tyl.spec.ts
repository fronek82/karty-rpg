import { expect, test, type Page } from '@playwright/test';
import { kliknijPobierzPdf, otworzDruk, rozwinSekcje, zapisano } from './pomoc';
import { dodaj, kartaWKrokuKart, nowySzablon, panel, sekcja } from './szablonUI';

/*
 * Przód i tył karty: wspólny edytor, nowy tył z okna „Nowy szablon”, kontrola zgodności
 * rozmiarów (przypisanie tyłu, druk dwustronny).
 */

/** Nowy tył w „Moich szablonach” (okno „Nowy szablon” → Tył); zostaje w edytorze `#/szablon/<id>`. */
async function nowyTyl(
  page: Page,
  nazwa: string,
  rozmiar: string | [number, number],
  uklad = 'Pusta karta',
) {
  await nowySzablon(page, {
    nazwa,
    tyl: true,
    ...(typeof rozmiar === 'string' ? { format: rozmiar } : { wymiary: rozmiar }),
    ...(uklad === 'Pusta karta' ? {} : { uklad }),
  });
}

test('nowy tył z okna „Nowy szablon”: rogi, ramka z ornamentem i panel karty jak na przodzie', async ({
  page,
}) => {
  // Mini Euro 44×68 (jak w oknie „Nowy szablon”).
  await nowyTyl(page, 'Tył talii A', [44, 68], 'Ramka z ornamentem');
  // Tył ma rogi i ramkę z ornamentem z kreatora; panel karty jak na przodzie.
  await expect(panel(page).getByRole('heading', { name: 'Tło i ramka tyłu' })).toBeVisible();
  await expect(page.locator('#karta-promien')).toHaveValue('3');
  await expect(panel(page).locator('summary', { hasText: 'Postrzępiona krawędź' })).toBeVisible();
  await zapisano(page);
});

test('tył: pusty stan na podglądzie i w drzewie, wzór SVG z biblioteki jak na przodzie', async ({
  page,
}) => {
  await nowyTyl(page, 'Tył pusty', 'Standard / Poker');
  await expect(page.getByTestId('pusty-stan-karty')).toContainText('Pusta karta');
  await expect(page.getByTestId('pusty-stan-drzewa')).toContainText('Brak elementów');
  const tlo = await sekcja(page, 'Tło karty');
  await tlo
    .getByRole('group', { name: 'Rodzaj tła' })
    .getByRole('button', { name: 'Wzór' })
    .click();
  await tlo.getByTestId('plik-wzoru-svg').setInputFiles({
    name: 'Kropla.svg',
    mimeType: 'image/svg+xml',
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><path d="M5 0L10 10H0Z" fill="#224466"/></svg>',
    ),
  });
  await expect(tlo.getByRole('button', { name: 'Kropla', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(
    page.locator('.karta-podgladu svg pattern[patternUnits="userSpaceOnUse"]'),
  ).toHaveCount(1);
  await dodaj(page, 'Tekst', 'Napis');
  await expect(page.getByTestId('pusty-stan-karty')).toHaveCount(0);
});

test('przypisanie tyłu o innym rozmiarze: ostrzeżenie z różnicą, „Anuluj” i „Przypisz mimo to”', async ({
  page,
}) => {
  // Bridge (57×89 mm) – w oknie „Nowy szablon” jako własny rozmiar.
  await nowyTyl(page, 'Tył mały', [57, 89]);
  await zapisano(page);
  await nowySzablon(page, { nazwa: 'Duży przód', format: 'Standard / Poker' });
  await kartaWKrokuKart(page, 'Duży przód', {});
  const druk = await otworzDruk(page);
  const tyly = await rozwinSekcje(druk, 'Tyły talii');
  const wybor = tyly.getByLabel('Domyślny tył talii');
  const wybierz = async () => {
    const opcja = wybor.locator('optgroup[label="Z Moich szablonów"] option', {
      hasText: 'Tył mały',
    });
    await wybor.selectOption({ value: (await opcja.getAttribute('value'))! });
  };
  await wybierz();
  const okno = page.getByRole('dialog', { name: 'Rozmiary przodu i tyłu się różnią' });
  await expect(okno).toContainText('Duży przód: przód 63×88, tył 57×89');
  await okno.getByRole('button', { name: 'Anuluj' }).click();
  await expect(okno).toHaveCount(0);
  await expect(wybor).toHaveValue('');
  await wybierz();
  await okno.getByRole('button', { name: 'Przypisz mimo to' }).click();
  await expect(wybor.locator('option:checked')).toHaveText('Tył mały');

  // Druk dwustronny z niezgodnymi rozmiarami – wyraźny komunikat w opcjach i przed PDF.
  await rozwinSekcje(druk, 'Druk dwustronny');
  await expect(druk.getByTestId('niezgodne-rozmiary-druku')).toContainText(
    'Duży przód: przód 63×88, tył 57×89',
  );
  await kliknijPobierzPdf(page);
  const oknoDruku = page.getByRole('dialog', { name: 'Rozmiary przodu i tyłu się różnią' });
  await expect(oknoDruku).toContainText('tyły zostaną rozciągnięte');
  await oknoDruku.getByRole('button', { name: 'Anuluj' }).click();
  await expect(oknoDruku).toHaveCount(0);
});
