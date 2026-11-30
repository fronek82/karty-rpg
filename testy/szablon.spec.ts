import { expect, test, type Page } from '@playwright/test';
import { otworzDruk, rozwinSekcje, zapisano } from './pomoc';
import { doKreatoraWProjekcie, kartaWKrokuKart, nowySzablon } from './szablonUI';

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

test('kreator domyślnie tworzy kartę swobodną, a pusty układ jest ostatni', async ({ page }) => {
  // TYLKO STARY EDYTOR (A3): kreator w projekcie; okno „Nowy szablon” – nowy-szablon-uklad.spec.ts.
  await doKreatoraWProjekcie(page);
  await page.getByLabel('Nazwa szablonu').fill('Karta w układzie swobodnym');
  const opcje = page.locator('input[name="uklad"]');
  expect(await opcje.evaluateAll((pola: HTMLInputElement[]) => pola.map((p) => p.value))).toEqual([
    'swobodny',
    'tytul-opis',
    'tytul-siatka-opis-stopka',
    'pusty',
  ]);
  await expect(opcje.first()).toBeChecked();
  await page.getByRole('button', { name: /Dalej: układ pól/ }).click();
  await expect(element(page, /^Karta – Swobodny/)).toBeVisible();
});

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

test('nowy szablon w istniejącym projekcie: kreator z kartki, siatka 2×2', async ({ page }) => {
  // TYLKO STARY EDYTOR (A3): kreator szablonu w projekcie.
  await doKreatoraWProjekcie(page);
  await page.getByLabel('Nazwa szablonu').fill('Druga');
  await page.getByText('Tytuł, siatka 2×2, opis i stopka').click();
  await page.getByRole('button', { name: /Dalej: układ pól/ }).click();
  await expect(page.getByLabel('Nazwa szablonu')).toHaveValue('Druga');
  for (const n of [1, 2, 3, 4])
    await expect(element(page, new RegExp(`^Pole ${n} – `))).toBeVisible();
  await expect(element(page, /^Stopka – lewa – /)).toBeVisible();
});

test('edytor szablonu nie otwiera się dla projektu gry ani nieznanego szablonu', async ({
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
  // TYLKO STARY EDYTOR (A3): edytor szablonu w projekcie własnym.
  const idWlasny = await doKreatoraWProjekcie(page);
  await page.goto(`./#/projekt/${idWlasny}/szablon/nie-ma-takiego`);
  await expect(
    page.getByRole('heading', { name: 'Nie ma takiego szablonu w projekcie' }),
  ).toBeVisible();
});

test('duplikuje szablon z paska edytora, a Cofnij pozostawia oryginał w edytorze', async ({
  page,
}) => {
  // TYLKO STARY EDYTOR (A3): „Duplikuj szablon” z Cofnij w edytorze szablonu w projekcie.
  await doKreatoraWProjekcie(page);
  await page.getByLabel('Nazwa szablonu').fill('Oryginał');
  await page.getByText('Tytuł i opis').click();
  await page.getByRole('button', { name: /Dalej: układ pól/ }).click();
  await page.getByTestId('menu-szablon-przycisk').click();
  await page
    .getByTestId('menu-szablon')
    .getByRole('menuitem', { name: 'Duplikuj szablon' })
    .click();
  const otworz = page.getByRole('link', { name: 'Otwórz kopię „Oryginał (kopia)”' });
  await expect(otworz).toBeVisible();
  await page.getByRole('button', { name: 'Cofnij', exact: true }).click();
  await expect(otworz).toHaveCount(0);
  await expect(page.getByLabel('Nazwa szablonu')).toHaveValue('Oryginał');
  await page.getByRole('button', { name: 'Ponów', exact: true }).click();
  await expect(otworz).toBeVisible();
});

test('Edytor szablonu: „Wstecz” przeglądarki przy niezapisanych zmianach pyta o zapis', async ({
  page,
}) => {
  // TYLKO STARY EDYTOR (A3): edytor szablonu w projekcie (przejścia w obrębie projektu).
  await doKreatoraWProjekcie(page);
  await page.getByLabel('Nazwa szablonu').fill('Karta wstecz');
  await page.getByRole('button', { name: /Dalej: układ pól/ }).click();
  await expect(drzewo(page)).toBeVisible({ timeout: 15000 });
  const adresEdytora = page.url();
  const zapisz = page
    .locator('header.ui2-naglowek')
    .getByRole('button', { name: 'Zapisz', exact: true });
  const okno = page.getByRole('dialog', { name: 'Niezapisane zmiany' });
  // Poprzedni wpis historii poza projektem (dawniej ekran kreatora): Start.
  await zapisano(page);
  await page.goto('./#/');
  await page.goto(adresEdytora);
  await expect(drzewo(page)).toBeVisible({ timeout: 15000 });

  // Bez zmian „Wstecz” po prostu wraca na Start.
  await page.goBack();
  await expect(page).toHaveURL(/#\/$/);
  await page.goForward();
  await expect(drzewo(page)).toBeVisible({ timeout: 15000 });

  // Ze zmianami: okno, „Zostań” zostawia edytor i zmiany.
  await page.getByLabel('Nazwa szablonu').fill('Karta wstecz 2');
  await expect(zapisz).toBeVisible();
  await page.goBack();
  await expect(okno).toBeVisible();
  await expect(page).toHaveURL(adresEdytora);
  await okno.getByRole('button', { name: 'Zostań' }).click();
  await expect(drzewo(page)).toBeVisible();
  await expect(page.getByLabel('Nazwa szablonu')).toHaveValue('Karta wstecz 2');

  // Przejście w obrębie projektu (krok Karty i z powrotem) – bez okna, zmiany zostają w pamięci.
  await page.getByRole('button', { name: /Przejdź do kart/ }).click();
  await expect(page).toHaveURL(/#\/projekt\/[^/]+\/karty$/);
  await expect(okno).toHaveCount(0);
  await page.goBack();
  await expect(drzewo(page)).toBeVisible({ timeout: 15000 });
  await expect(okno).toHaveCount(0);
  await expect(page.getByLabel('Nazwa szablonu')).toHaveValue('Karta wstecz 2');

  // „Zapisz i wyjdź” zapisuje i przechodzi tam, dokąd prowadził „Wstecz”.
  await page.goBack();
  await okno.getByRole('button', { name: 'Zapisz i wyjdź' }).click();
  await expect(page).toHaveURL(/#\/$/);
  await page.goto(adresEdytora);
  await expect(page.getByLabel('Nazwa szablonu')).toHaveValue('Karta wstecz 2', {
    timeout: 15000,
  });
});

test('Edytor szablonu: zapis ręczny (Ctrl+S), okno przy wyjściu, eksport i import pliku szablonu', async ({
  page,
}, info) => {
  // TYLKO STARY EDYTOR (A3): import pliku w edytorze szablonu w projekcie dodaje szablon (w „Moich
  // szablonach” import zastępuje bieżący); „← Projekty” i Tył w tym samym projekcie.
  await nowySzablon(page, { nazwa: 'Tył do importu', tyl: true });
  const idProjektu = await doKreatoraWProjekcie(page);
  await page.getByLabel('Nazwa szablonu').fill('Karta do pliku');
  await page.getByRole('button', { name: /Dalej: układ pól/ }).click();
  await expect(drzewo(page)).toBeVisible({ timeout: 15000 });
  const naglowek = page.locator('header.ui2-naglowek');
  const statusZapisany = naglowek.locator('.ui2-stan-zapisu');
  const zapisz = naglowek.getByRole('button', { name: 'Zapisz', exact: true });

  // Zmiana czeka na zapis; Ctrl+S (także w polu tekstowym) zapisuje.
  await page.getByLabel('Nazwa szablonu').fill('Karta z pliku');
  await expect(zapisz).toBeVisible();
  await page.keyboard.press('ControlOrMeta+s');
  await expect(statusZapisany).toContainText('zapisano');
  await expect(zapisz).toHaveCount(0);

  // Wyjście z projektu z niezapisanymi zmianami pyta o zapis.
  await page.getByLabel('Nazwa szablonu').fill('Karta z pliku 2');
  await naglowek.getByRole('link', { name: '← Projekty' }).click();
  const okno = page.getByRole('dialog', { name: 'Niezapisane zmiany' });
  await expect(okno).toBeVisible();
  await okno.getByRole('button', { name: 'Zostań' }).click();
  await expect(drzewo(page)).toBeVisible();
  await zapisz.click();
  await expect(statusZapisany).toContainText('zapisano');

  // Eksport do wspólnego pliku szablonu (menu Szablon ▾).
  await page.getByTestId('menu-szablon-przycisk').click();
  const [pobranie] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('menu-szablon').getByRole('menuitem', { name: 'Eksport do pliku' }).click(),
  ]);
  expect(pobranie.suggestedFilename()).toMatch(/\.kartyrpg-szablon$/);
  const plik = info.outputPath(pobranie.suggestedFilename());
  await pobranie.saveAs(plik);

  // Import w Edytorze szablonu: nowy szablon w projekcie, link do niego.
  await page.locator('input[type="file"][aria-label="Importuj szablon"]').setInputFiles(plik);
  const link = page.getByRole('link', { name: /^Dodano szablon „Karta z pliku 2/ });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page.getByLabel('Nazwa szablonu')).toHaveValue(/^Karta z pliku 2/);

  // Ten sam plik awersu w Edytorze rewersu wczytuje się jako rewers.
  await zapisz.click();
  // Tył z „Moich szablonów” w tym projekcie (druk → „Tyły talii”), potem zakładka „Tył”.
  const adresSzablonu = page.url();
  await page.goto(`./#/projekt/${idProjektu}/karty`);
  const tyly = await rozwinSekcje(await otworzDruk(page), 'Tyły talii');
  await tyly.getByLabel('Domyślny tył talii').selectOption({ label: 'Tył do importu' });
  await zapisano(page);
  await page.goto(adresSzablonu);
  await expect(drzewo(page)).toBeVisible({ timeout: 15000 });
  await page.getByRole('tab', { name: 'Tył', exact: true }).click();
  await expect(page.getByLabel('Nazwa tyłu')).toBeVisible({ timeout: 15000 });
  await page.locator('input[type="file"][aria-label="Importuj szablon"]').setInputFiles(plik);
  const linkRewersu = page.getByRole('link', { name: /^Dodano tył „Karta z pliku 2/ });
  await expect(linkRewersu).toBeVisible();
  await linkRewersu.click();
  await expect(page.getByLabel('Nazwa tyłu')).toHaveValue(/^Karta z pliku 2/);
});
