import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { eksportujProjekt } from '../src/dane/archiwum';
import { projektZPakietu } from '../src/dane/pakiet';
import { nowyTyl } from '../src/dane/rewers';
import { PAKIET_WLASNY, pakietWlasny } from '../src/dane/wlasneKarty';
import type { Szablon } from '../src/model/szablon';

// A3: dawny projekt „samego tyłu” – „Edytuj tył” w kroku Karty otwiera tył w „Moich szablonach”.
test('„Edytuj tył” w projekcie samego tyłu otwiera oryginał w Moich szablonach', async ({
  page,
}) => {
  const nazwa = 'Sam tył';
  const pusty: Szablon = {
    id: 'pusty',
    nazwa: 'Pusty',
    rozmiar: { tryb: 'mm', szerokosc: 63, wysokosc: 88 },
    korzen: { id: 'karta', typ: 'kolumna', dzieci: [] },
  };
  const { projekt: p, zasoby } = await projektZPakietu(
    { ...pakietWlasny([pusty]), nazwa, szablony: [pusty], talie: [{ id: 't', nazwa, karty: [] }] },
    async (f) => new Uint8Array(await readFile(`public/czcionki/${f}`)),
    () => Promise.reject(new Error('Brak obrazów.')),
    'sam-tyl',
  );
  const tyl = nowyTyl(
    'rewers',
    { nazwa: 'Mój tył', szer: 63, wys: 88, promien: 0, tlo: '#ffffff', uklad: 'pusty' },
    '',
  );
  const projekt = { ...p, pakiet: PAKIET_WLASNY, rewersy: [tyl] };
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Kopia i import' }).click();
  await page.getByTestId('plik-importu').setInputFiles({
    name: 'sam-tyl.kartyrpg',
    mimeType: 'application/zip',
    buffer: Buffer.from(eksportujProjekt(projekt, zasoby)),
  });
  await expect(page.locator('.kafelek-projektu')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await page.goto('./#/projekt/sam-tyl/karty');
  await expect(page.getByTestId('tyl-samodzielny')).toContainText('Mój tył');
  await page.getByTestId('edytuj-tyl-samodzielny').click();
  await expect(page).toHaveURL(/#\/szablon\/[^/?]+\?powrot=/);
  await expect(page).not.toHaveURL(/rewers/);
  const pierwszy = page.url().split('?')[0];
  // Drugie wejście trafia do tego samego oryginału (po `zrodlo`), bez nowej kopii.
  await page.goto('./#/projekt/sam-tyl/karty');
  await page.getByTestId('edytuj-tyl-samodzielny').click();
  await expect(page).toHaveURL(/#\/szablon\//);
  expect(page.url().split('?')[0]).toBe(pierwszy);
  // Dawny adres edytora tyłu w projekcie prowadzi do kroku Karty.
  await page.goto(`./#/projekt/sam-tyl/rewers/${projekt.rewersy![0]!.id}`);
  await expect(page).toHaveURL(/#\/projekt\/sam-tyl\/karty$/);
});
