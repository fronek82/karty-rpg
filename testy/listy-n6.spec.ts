import { expect, test, type Page } from '@playwright/test';
import { zapisano } from './pomoc';
import { kartaWKrokuKart, nowySzablon } from './szablonUI';

/**
 * Etap N6: „Moje szablony” (od A2 tylko zakładka Startu – dawny ekran „Stwórz własne karty”
 * przekierowuje na nią), wyszukiwarka i sortowanie list, „Duplikuj”, usuwanie bez pytania
 * z paskiem „Cofnij” (pojedynczo i zbiorczo).
 */

/** Szablon w „Moich szablonach” i projekt z jedną kartą („Zrób karty…”). */
async function projektZSzablonu(page: Page, nazwa: string) {
  await nowySzablon(page, { nazwa, uklad: 'Tytuł i opis' });
  await kartaWKrokuKart(page, nazwa, {});
  await zapisano(page);
}

const nazwyKafelkow = (page: Page) =>
  page.locator('.kafelek-projektu .naglowek-kafelka-projektu .nazwa').allTextContents();

test('Moje szablony: dawny ekran własnych kart prowadzi do zakładki, szukanie, sortowanie, duplikat, usuwanie zbiorcze z Cofnij', async ({
  page,
}) => {
  await projektZSzablonu(page, 'Karta z opisem');
  await projektZSzablonu(page, 'Blok statystyk');

  // A2: dawny ekran „Stwórz własne karty” (`#/wlasne`) – Start z zakładką „Moje szablony”.
  await page.goto('./');
  await page.getByRole('tab', { name: 'Moje projekty' }).click();
  await page.goto('./#/wlasne');
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByRole('tab', { name: /^Szablony/ })).toHaveAttribute(
    'aria-selected',
    'true',
  );

  // Szukanie i sortowanie.
  const kafelki = page.locator('.kafelek-projektu');
  await expect(kafelki).toHaveCount(2);
  await expect(page.locator('.kafelek-projektu .miniatura img')).toHaveCount(2, {
    timeout: 15000,
  });
  const szukaj = page.getByRole('searchbox', { name: 'Szukaj szablonów po nazwie' });
  const [pierwsza] = await nazwyKafelkow(page);
  await szukaj.fill(pierwsza!.slice(0, 4).toUpperCase());
  await expect(kafelki).toHaveCount(1);
  await szukaj.fill('nie-ma-takiego');
  await expect(page.getByText('Nic nie pasuje do „nie-ma-takiego”.')).toBeVisible();
  await szukaj.fill('');
  await page.getByLabel('Sortuj').selectOption('nazwa-az');
  const az = await nazwyKafelkow(page);
  expect(az).toEqual([...az].sort((a, b) => a.localeCompare(b, 'pl')));
  await page.getByLabel('Sortuj').selectOption('nazwa-za');
  expect(await nazwyKafelkow(page)).toEqual([...az].reverse());

  // Duplikuj: kopia z dopiskiem „(2)” w Moich szablonach (Plan S).
  await page.getByRole('button', { name: `Duplikuj szablon ${az[0]}` }).click();
  await expect(kafelki).toHaveCount(3);
  await expect(page.locator('.kafelek-projektu .nazwa', { hasText: `${az[0]} (2)` })).toHaveCount(
    1,
  );

  // Plan S (D-S1): usunięcie szablonu z Moich szablonów nie psuje projektów – ostrzega i pozwala cofnąć.
  await page.getByRole('button', { name: `Usuń szablon ${az[0]}`, exact: true }).click();
  const pasek = page.getByTestId('pasek-komunikatu');
  await expect(pasek).toBeVisible();
  await expect(pasek).toContainText('pozostaje bez zmian');
  await expect(kafelki).toHaveCount(2);
  await pasek.getByRole('button', { name: 'Cofnij' }).click();
  await expect(kafelki).toHaveCount(3);
  await expect(pasek).toHaveCount(0);

  // Moje projekty: zaznacz wszystkie → jeden pasek, Cofnij przywraca oba projekty.
  await page.getByRole('tab', { name: 'Moje projekty' }).click();
  await expect(kafelki).toHaveCount(2);
  await page.getByRole('button', { name: 'Zaznacz…' }).click();
  await page.getByRole('checkbox', { name: 'Zaznacz wszystkie' }).check();
  await expect(page.getByText('Zaznaczono: 2')).toBeVisible();
  await page.getByRole('button', { name: 'Usuń zaznaczone' }).click();
  await expect(kafelki).toHaveCount(0);
  await expect(pasek).toHaveCount(1);
  await expect(pasek).toContainText('Usunięto 2 elementy');
  // Kursor nad paskiem – pasek nie znika po 8 s.
  await pasek.hover();
  await page.waitForTimeout(9000);
  await expect(pasek).toBeVisible();
  await pasek.getByRole('button', { name: 'Cofnij' }).click();
  await expect(pasek).toHaveCount(0);
  await expect(kafelki).toHaveCount(2);
  await expect(page.locator('.kafelek-projektu .miniatura img').first()).toBeVisible();

  // Pojedyncze usunięcie projektu – szablony zostają w „Moich szablonach”.
  await page
    .getByRole('button', { name: /^Usuń projekt / })
    .first()
    .click();
  await expect(pasek).toContainText(/^Usunięto: /);
  await page
    .getByRole('button', { name: /^Usuń projekt / })
    .first()
    .click();
  await expect(kafelki).toHaveCount(0);

  // Moje szablony: wszystkie da się teraz usunąć naraz i przywrócić z miniaturami.
  await page.getByRole('tab', { name: /^Szablony/ }).click();
  await expect(kafelki).toHaveCount(3);
  await page.getByRole('button', { name: 'Zaznacz…' }).click();
  await page.getByRole('checkbox', { name: 'Zaznacz wszystkie' }).check();
  await page.getByRole('button', { name: 'Usuń zaznaczone' }).click();
  await expect(kafelki).toHaveCount(0);
  await expect(pasek).toContainText('Usunięto 3 elementy');
  await pasek.getByRole('button', { name: 'Cofnij' }).click();
  await expect(kafelki).toHaveCount(3);
  await expect(page.locator('.kafelek-projektu .miniatura img')).toHaveCount(3, {
    timeout: 15000,
  });
});
