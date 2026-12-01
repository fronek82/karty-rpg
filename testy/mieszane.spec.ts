import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { projektZPakietu } from '../src/dane/pakiet';
import { PAKIET_WLASNY, pakietWlasny } from '../src/dane/wlasneKarty';
import { eksportujProjekt } from '../src/dane/archiwum';
import { zbudujArkusz } from '../src/druk/arkusz';
import { scenyDoPdf } from '../src/druk/pdf';
import type { Talia } from '../src/model/szablon';
import { konturIkony } from '../src/silnik/ikony';
import { konturNaD, scenaDoSvg } from '../src/silnik/svg';
import { rejestrTestowy } from '../src/silnik/__testy__/pomoc';
import { porownaj, przygotujStrone } from './pdfSvg';
import {
  otworzDrukProjektu,
  kliknijPobierzPdf,
  otworzDruk,
  panelDruku,
  przeciagnij,
  rozwinSekcje,
  srodek,
} from './pomoc';
import {
  SZABLONY,
  TALIA,
  arkuszMieszany,
  bliskie,
  otworzProjekt,
  plikProjektu,
  polozenia,
  szablonProstokata,
} from './mieszaneUI';

/**
 * M2b-2: mieszane rozmiary kart na jednej kartce – przykład E(1): A4 z 2× 70×120, 3× 63×88
 * i 5× 44×68 w pasach. Wzorzec strony, PDF, kolejność przeciąganiem, „Dodaj w to miejsce”.
 */

test.use({ viewport: { width: 1440, height: 1100 } });
test.setTimeout(120_000);

test('PDF wygląda jak SVG: mieszane rozmiary, także z obróconą kartą', async ({ page }) => {
  await przygotujStrone(page);
  // Papier 150×230: karta 120×70 (obrócona) nie mieści się inaczej niż po obrocie? Tu mieści się
  // w pasie obrócona obok kart tej samej wysokości.
  const a = arkuszMieszany({
    papier: 'wlasny',
    wymiaryPapieru: { szer: 150, wys: 230 },
    mieszane: { kolejnosc: 'najwieksze', obracaj: true, grupujRozmiary: true, odstep: 1 },
  });
  const poziomy = szablonProstokata('lezaca', 'Leżąca', 140, 60, '#3a5ea8');
  const talia: Talia = {
    ...TALIA,
    karty: [
      ...TALIA.karty,
      { id: 'lezaca-1', szablonId: 'lezaca', dane: {}, ilosc: 1 },
      { id: 'lezaca-2', szablonId: 'lezaca', dane: {}, ilosc: 1 },
    ],
  };
  const wynik = zbudujArkusz(a, talia, {
    czcionki: rejestrTestowy(),
    szablony: new Map([...SZABLONY, poziomy].map((s) => [s.id, s])),
  });
  expect(wynik.ostrzezenia).toEqual([]);
  expect(wynik.strony.length).toBeGreaterThan(0);
  for (const scena of wynik.strony) {
    const { bajty } = await scenyDoPdf([scena]);
    const w = await porownaj(page, scenaDoSvg(scena), bajty);
    expect(w.ciemneSvg).toBeGreaterThan(w.wszystkie * 0.005);
    expect(Math.abs(w.ciemnePdf - w.ciemneSvg) / w.ciemneSvg).toBeLessThan(0.05);
    expect(w.rozne / w.wszystkie).toBeLessThan(0.001);
  }
});

test('MaxRects jest opcjonalny, zachowuje wszystkie karty i trafia do wydruku', async ({
  page,
}) => {
  await otworzProjekt(page);
  await otworzDruk(page);
  const pakowanie = page.getByLabel('Pakowanie kart');
  await expect(pakowanie).toHaveValue('pasy');
  await pakowanie.selectOption('maxrects');
  await expect(
    page.getByText('MaxRects wypełnia wolne prostokąty.', { exact: false }),
  ).toBeVisible();
  if (process.env.ZRZUTY_M3_6) await page.screenshot({ path: 'docs/obrazy/m3-6-maxrects.png' });
  await page.goBack();
  await expect(page.locator('.strona-kartki [data-karta]')).toHaveCount(10);

  const a = arkuszMieszany({
    mieszane: {
      pakowanie: 'maxrects',
      kolejnosc: 'najwieksze',
      obracaj: true,
      grupujRozmiary: true,
      odstep: 1,
    },
  });
  const wynik = zbudujArkusz(a, TALIA, {
    czcionki: rejestrTestowy(),
    szablony: new Map(SZABLONY.map((s) => [s.id, s])),
  });
  expect(wynik.ostrzezenia).toEqual([]);
  await przygotujStrone(page);
  for (const scena of wynik.strony) {
    const { bajty } = await scenyDoPdf([scena]);
    const w = await porownaj(page, scenaDoSvg(scena), bajty);
    expect(w.ciemneSvg).toBeGreaterThan(w.wszystkie * 0.005);
    expect(w.rozne / w.wszystkie).toBeLessThan(0.001);
  }
});

test('na mieszanej kartce 1×1, 1×2 i 2×1 kalibracja chroni początki linii', async ({ page }) => {
  const nazwa = 'Próba bezpiecznego marginesu';
  const szablony = [
    szablonProstokata('wysoka', 'Wysoka', 25, 50, '#785697'),
    szablonProstokata('szeroka', 'Szeroka', 50, 25, '#4a697f'),
    szablonProstokata('mala', 'Mała', 25, 25, '#964849'),
  ];
  const a = arkuszMieszany({
    orientacja: 'pozioma',
    marginesy: { lewo: 18, gora: 18, prawo: 2, dol: 2 },
    mieszane: { kolejnosc: 'wlasna', obracaj: false, grupujRozmiary: false, odstep: 0 },
    nozyczki: { linia: 'pozioma', indeks: 1, strona: 'poczatek', rozmiar: 5.5, odstep: 7 },
  });
  const talia: Talia = {
    id: a.taliaId,
    nazwa,
    karty: szablony.map(({ id }) => ({ id, szablonId: id, ilosc: 1, dane: {} })),
  };
  const { projekt, zasoby } = await projektZPakietu(
    { ...pakietWlasny(szablony), nazwa, szablony, talie: [talia], arkusze: [a] },
    async (f) => new Uint8Array(await readFile(`public/czcionki/${f}`)),
    () => Promise.reject(new Error('Brak obrazów w przykładzie.')),
    'margines-znacznikow',
  );
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Kopia i import' }).click();
  await page.getByTestId('plik-importu').setInputFiles({
    name: 'margines-znacznikow.kartyrpg',
    mimeType: 'application/zip',
    buffer: Buffer.from(eksportujProjekt({ ...projekt, pakiet: PAKIET_WLASNY }, zasoby)),
  });
  await expect(page.locator('.kafelek-projektu')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await otworzDrukProjektu(page, nazwa);
  const svg = page.locator('svg.svg-strony');
  const d = konturNaD(konturIkony('nozyczki', -2.75, -2.75, 5.5));
  const ikony = svg.locator(`path[d="${d}"]`);
  await expect(ikony).toHaveCount(6);
  await otworzDruk(page);
  const kal = await rozwinSekcje(panelDruku(page), 'Kalibracja drukarki');
  await kal.getByLabel('Przesunięcie X (mm)').fill('-7');
  await kal.getByLabel('Przesunięcie Y (mm)').fill('6');
  // Ikona przy lewym początku słabiej odstaje od linii, gdy liczy się kalibracja.
  await expect(svg.locator('g[transform="translate(14.75 18)"]')).toHaveCount(1);
  await expect(ikony).toHaveCount(6);
  const pobierz = async (format: 'PNG' | 'JPG') => {
    await page.getByRole('button', { name: 'Pobierz', exact: true }).click();
    const [plik] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('menuitem', { name: `Obrazy stron – ${format}, 300 dpi` }).click(),
    ]);
    return readFile(await plik.path());
  };
  expect(await pobierz('PNG')).toMatchSnapshot('margines-znacznikow-a4.png', {
    maxDiffPixelRatio: 0.0001,
  });
  const jpg = await pobierz('JPG');
  expect(jpg.subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));
  const pikseleZnacznika = await page.evaluate(
    async (src) => {
      const obraz = new Image();
      obraz.src = src;
      await obraz.decode();
      const canvas = new OffscreenCanvas(obraz.width, obraz.height);
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(obraz, 0, 0);
      const skala = obraz.width / 297;
      const { data } = ctx.getImageData(12 * skala, 15 * skala, 5.5 * skala, 6 * skala);
      let ciemne = 0;
      for (let i = 0; i < data.length; i += 4)
        if (data[i]! < 128 && data[i + 1]! < 128 && data[i + 2]! < 128) ciemne++;
      return ciemne;
    },
    `data:image/jpeg;base64,${jpg.toString('base64')}`,
  );
  expect(pikseleZnacznika).toBeGreaterThan(100);

  const przesuniety = await svg.evaluate((e) => {
    const kopia = e.cloneNode(true) as SVGSVGElement;
    const grupa = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    grupa.setAttribute('transform', 'translate(-7 6)');
    [...kopia.childNodes].forEach((n) => grupa.append(n));
    kopia.append(grupa);
    return kopia.outerHTML;
  });
  const [pdf] = await Promise.all([page.waitForEvent('download'), kliknijPobierzPdf(page)]);
  const bajty = await readFile(await pdf.path());
  await przygotujStrone(page);
  const wynik = await porownaj(page, przesuniety, bajty, { x: 5, y: 20, szer: 6, wys: 8 });
  expect(wynik.ciemneSvg).toBeGreaterThan(100);
  expect(Math.abs(wynik.ciemnePdf - wynik.ciemneSvg) / wynik.ciemneSvg).toBeLessThan(0.08);
});

test('krok Druk: przeciąganie i „Wcześniej” / „Później” zmieniają kolejność kart, bez usuwania', async ({
  page,
}) => {
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Kopia i import' }).click();
  await page.getByTestId('plik-importu').setInputFiles(await plikProjektu());
  await expect(page.locator('.kafelek-projektu')).toHaveCount(1);
  await page.keyboard.press('Escape');
  const adres = await page
    .getByRole('link', { name: 'Mieszane', exact: true })
    .first()
    .getAttribute('href');
  await page.goto(adres!.replace(/\/karty$/, '/drukuj'));
  await expect(panelDruku(page)).toBeVisible({ timeout: 15000 });
  const karta = (id: string) => page.locator(`.strona-kartki [data-karta="${id}"]`).first();
  await expect(page.locator('.strona-kartki [data-karta]')).toHaveCount(10, { timeout: 15000 });

  const czar1 = (await karta('czar-1').boundingBox())!;
  await przeciagnij(page, await srodek(page, karta('czar-3')), {
    x: czar1.x + czar1.width * 0.2,
    y: czar1.y + czar1.height / 2,
  });
  await expect(page.getByRole('status').filter({ hasText: 'Kolejność własna' })).toBeVisible();
  let p = await polozenia(page);
  bliskie(p['czar-3']!, [10, 130, 63, 88]);
  bliskie(p['czar-1']!, [73, 130, 63, 88]);
  await page.keyboard.press('Control+z');
  p = await polozenia(page);
  bliskie(p['czar-3']!, [136, 130, 63, 88]);

  // Pasek zaznaczonej karty w Druku: tylko kolejność, bez „Duplikuj” i „Usuń”.
  await karta('czar-1').click();
  const pasek = page.locator('.pasek-karty');
  await expect(pasek.getByRole('button', { name: /Usuń/ })).toHaveCount(0);
  await expect(pasek.getByRole('button', { name: /Duplikuj/ })).toHaveCount(0);
  await pasek.getByRole('button', { name: /Później/ }).click();
  p = await polozenia(page);
  bliskie(p['czar-2']!, [10, 130, 63, 88]);
  bliskie(p['czar-1']!, [73, 130, 63, 88]);
  // Delete w Druku nic nie usuwa.
  await page.keyboard.press('Delete');
  await expect(page.locator('.strona-kartki [data-karta]')).toHaveCount(10);
  // Brak wolnych miejsc „Dodaj tutaj”.
  await expect(page.locator('.strona-kartki [data-wolne]')).toHaveCount(0);
});
