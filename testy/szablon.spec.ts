import { expect, test, type Page } from '@playwright/test';
import { zapisano } from './pomoc';
import { kartaWKrokuKart, nowySzablon, zrobKarty } from './szablonUI';

/** Edytor szablonu od zera: kreator, drzewo, podgląd z zaznaczaniem, „Edytor kart”, powrót. */

test.use({ viewport: { width: 1440, height: 1000 } });

const drzewo = (page: Page) => page.getByRole('tree', { name: 'Struktura karty' });
const element = (page: Page, nazwa: string | RegExp) =>
  drzewo(page).getByRole('treeitem', { name: nazwa });
const wlasciwosci = (page: Page) => page.getByRole('complementary', { name: 'Właściwości' });

async function dodaj(page: Page, rodzaj: string) {
  await page
    .getByRole('navigation', { name: 'Dodaj element' })
    .getByRole('button', { name: rodzaj, exact: true })
    .click();
}

test('kreator → edytor: drzewo, dodawanie, przesuwanie, podgląd; Rób karty i powrót', async ({
  page,
}) => {
  // Okno „Nowy szablon” (A2): Przód, Mini Euro poziomo, „Tytuł i opis”.
  await page.goto('./');
  await page.getByTestId('start-nowy-szablon').click();
  const okno = page.getByTestId('okno-nowy-szablon');
  await expect(okno.getByRole('button', { name: /^Przód/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await okno.getByLabel('Nazwa szablonu').fill('Karta testowa');
  await okno.locator('.np-format-btn', { hasText: 'Mini Euro' }).click();
  await okno.getByRole('button', { name: 'Poziomo', exact: true }).click();
  await expect(okno.locator('.np-format-btn[aria-pressed="true"]')).toContainText(/\d+×44 mm/);
  await okno
    .getByRole('group', { name: 'Układ startowy' })
    .getByRole('button', { name: 'Tytuł i opis', exact: true })
    .click();
  await okno.getByRole('button', { name: 'Utwórz szablon' }).click();

  // Edytor: drzewo z układem startowym.
  await expect(drzewo(page)).toBeVisible({ timeout: 15000 });
  await expect(page.getByLabel('Nazwa szablonu')).toHaveValue('Karta testowa');
  await expect(element(page, /^Tytuł – Tekst/)).toBeVisible();
  await expect(element(page, /^Karta – /)).toHaveAttribute('aria-expanded', 'true');
  await expect(element(page, /^Opis – Tekst/)).toBeVisible();

  // Klik w podglądzie zaznacza element w drzewie.
  await page.locator('[data-obszar="tekst"]').click();
  await expect(element(page, /^Tytuł – /)).toHaveAttribute('aria-selected', 'true');
  await wlasciwosci(page).getByLabel('Wartość przykładowa').fill('Smok');
  await expect(
    page.locator('.karta-podgladu svg text, .karta-podgladu svg use').first(),
  ).toBeAttached();

  // Dodanie wiersza i wartości w kształcie do wiersza, przesunięcie w górę.
  await page
    .getByRole('treeitem', { name: /^Karta – / })
    .locator('.wezel-etykieta')
    .first()
    .click();
  await dodaj(page, 'Wiersz');
  await expect(element(page, /^Wiersz – Wiersz/)).toHaveAttribute('aria-selected', 'true');
  await dodaj(page, 'Wartość w kształcie');
  const wartosc = element(page, /^Wartość w kształcie – /);
  await expect(wartosc).toHaveAttribute('aria-level', '3');
  await wlasciwosci(page).getByLabel('Nazwa', { exact: true }).fill('Siła');
  await expect(element(page, /^Siła – Wartość w kształcie/)).toBeVisible();
  await expect(wlasciwosci(page)).toContainText('Pole danych karty: wartosc_w_ksztalcie');
  // Szerokość stała w mm.
  const rozmiar = wlasciwosci(page)
    .locator('details.sekcja-panelu', { has: page.locator(':scope > summary:text-is("Rozmiar")') })
    .first();
  await rozmiar.locator(':scope > summary').click();
  await rozmiar.getByLabel('Szerokość', { exact: true }).selectOption('mm');
  await rozmiar.getByLabel('Rozmiar (mm)').fill('12');
  await element(page, /^Wiersz – /)
    .locator('.wezel-etykieta')
    .first()
    .click();
  await page.getByRole('button', { name: '↑ Wyżej' }).click();
  await page.getByRole('button', { name: '↑ Wyżej' }).click();
  const kolejnosc = await drzewo(page)
    .locator('[aria-level="2"]')
    .evaluateAll((e) => e.map((x) => x.getAttribute('aria-label')));
  expect(kolejnosc[0]).toMatch(/^Wiersz/);
  // Cofnij przywraca kolejność.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+z');
  const poCofnieciu = await drzewo(page)
    .locator('[aria-level="2"]')
    .evaluateAll((e) => e.map((x) => x.getAttribute('aria-label')));
  expect(poCofnieciu[1]).toMatch(/^Wiersz/);
  // Klawiatura w drzewie: strzałki, Shift+strzałka dokłada, Delete usuwa i fokus zostaje.
  await element(page, /^Tytuł – /).focus();
  await page.keyboard.press('ArrowDown');
  await expect(element(page, /^Wiersz – /)).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(element(page, /^Siła – /)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Shift+ArrowDown');
  await expect(drzewo(page).locator('[aria-selected="true"]')).toHaveCount(2);
  await page.keyboard.press('Home');
  await expect(element(page, /^Karta – /)).toBeFocused();
  await zapisano(page);

  // Krok Karty: karta szablonu z lewego paska, pola z nazwami z szablonu.
  const panel = await kartaWKrokuKart(page, 'Karta testowa', { Siła: '7', Tytuł: 'Gryf' });
  const kafelek = page.getByTestId('kafelek-karty');
  await expect(kafelek.locator('.karty-ui2-kafelek-nazwa')).toHaveText('Gryf');

  // Z panelu karty do szablonu w „Moich szablonach”; usunięcie pola i Cofnij nie kasują danych
  // karty, „← Wróć do projektu …” wraca do kroku Karty.
  await zapisano(page);
  await panel.getByRole('link', { name: 'Edytuj w Moich szablonach ↗' }).click();
  await expect(drzewo(page)).toBeVisible({ timeout: 15000 });
  await element(page, /^Siła – /)
    .locator('.wezel-etykieta')
    .click();
  await page.keyboard.press('Delete');
  await expect(element(page, /^Siła – /)).toHaveCount(0);
  await page.keyboard.press('Control+z');
  await expect(element(page, /^Siła – /)).toBeVisible();
  await zapisano(page);
  await page.getByRole('link', { name: /^← Wróć do projektu/ }).click();
  await expect(page).toHaveURL(/#\/projekt\/[^/]+\/karty$/, { timeout: 15000 });
  await kafelek.click();
  await expect(panel.getByRole('textbox', { name: 'Siła', exact: true })).toHaveValue('7');
});

test('edytor szablonu w projekcie: projekt gry pokazuje komunikat, projekt własny przekierowuje', async ({
  page,
}) => {
  await page.goto('./#/');
  await page.getByTestId('start-mausritter').click();
  await page.getByTestId('start-pusty-arkusz').click();
  await expect(page.locator('.strona-kartki .warstwa').first()).toBeVisible({ timeout: 15000 });
  const adres = page.url().replace(/#.*$/, '');
  const id = page.url().split('/projekt/')[1]!.split('/')[0]!;
  await page.goto(`${adres}#/projekt/${id}/szablon/mausritter-bron`);
  await expect(page.getByRole('alert')).toContainText('Szablony z pakietu gry');
  // A3: projekt własny nie ma edytorów w projekcie – dawne adresy prowadzą do kroku Karty.
  await nowySzablon(page, { nazwa: 'Karta A3' });
  await zrobKarty(page);
  const idWlasny = /#\/projekt\/([^/]+)\//.exec(page.url())![1]!;
  for (const podtrasa of ['szablon/nie-ma-takiego', 'rewers/nie-ma-takiego', 'nowy-szablon']) {
    await page.goto(`./#/projekt/${idWlasny}/${podtrasa}`);
    await expect(page).toHaveURL(new RegExp(`#/projekt/${idWlasny}/karty$`));
  }
});
