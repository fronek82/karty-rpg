import { expect, type Locator, type Page } from '@playwright/test';
import { zapisano } from './pomoc';

/**
 * Kroki budowania szablonu wyłącznie przez interfejs edytora (kreator, drzewo, panel
 * właściwości) – do testów przykładów M2-5. Każdy krok to to, co zrobiłby użytkownik.
 */

/** Tekst jako dosłowny fragment wyrażenia regularnego. */
export const dokladnie = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const drzewo = (page: Page) => page.getByRole('tree', { name: 'Struktura karty' });
export const panel = (page: Page) => page.getByRole('complementary', { name: 'Właściwości' });

/** Dawne nazwy układów kreatora → przyciski „Układ startowy” w oknie „Nowy szablon”. */
const UKLADY_OKNA: Record<string, string> = {
  'Pusta karta': 'Pusta, w kolumnie',
  Swobodny: 'Pusta, swobodna',
  'Swobodny: pola w dowolnych miejscach': 'Pusta, swobodna',
  'Tytuł i opis': 'Tytuł i opis',
  'Tytuł, siatka 2×2, opis i stopka': 'Tytuł, siatka 2×2, stopka',
  // Układy tyłu.
  'Ramka z ornamentem': 'Ozdobna ramka',
  'Wzór na całą kartę': 'Wzór',
};

/** Pola z białym panelem w układach dawnego kreatora (przy kolorowym tle karty). */
const PANELE_UKLADU: Record<string, string[]> = {
  'Tytuł i opis': ['Opis'],
  'Tytuł, siatka 2×2, opis i stopka': ['Pole 1', 'Pole 2', 'Pole 3', 'Pole 4', 'Opis'],
};

/**
 * Nowy szablon w „Moich szablonach”: Start → „Nowy szablon” (nazwa, rozmiar, strona, układ
 * startowy) → edytor `#/szablon/<id>`. Zwraca adres edytora.
 */
export async function nowySzablon(
  page: Page,
  o: {
    nazwa: string;
    tyl?: boolean;
    format?: string;
    pozioma?: boolean;
    uklad?: string;
    /** Własny rozmiar w mm (kafelek „Własny”). */
    wymiary?: [number, number];
  },
) {
  await page.goto('./');
  await page.getByTestId('start-nowy-szablon').click();
  const okno = page.getByTestId('okno-nowy-szablon');
  await okno.getByLabel('Nazwa szablonu').fill(o.nazwa);
  if (o.pozioma) await okno.getByRole('button', { name: 'Poziomo', exact: true }).click();
  if (o.format) await okno.locator('.np-format-btn', { hasText: o.format }).first().click();
  if (o.wymiary) {
    await okno.locator('.np-format-btn', { hasText: 'Własny' }).click();
    await okno.getByLabel('Szerokość (mm)').fill(String(o.wymiary[0]));
    await okno.getByLabel('Wysokość (mm)').fill(String(o.wymiary[1]));
  }
  if (o.tyl) await okno.getByRole('button', { name: /^Tył/ }).click();
  if (o.uklad)
    await okno
      .getByRole('group', { name: 'Układ startowy' })
      .getByRole('button', { name: UKLADY_OKNA[o.uklad] ?? o.uklad, exact: true })
      .click();
  await okno.getByRole('button', { name: 'Utwórz szablon' }).click();
  await expect(page).toHaveURL(/#\/szablon\/[^/]+$/, { timeout: 15000 });
  await expect(drzewo(page)).toBeVisible({ timeout: 15000 });
  return page.url();
}

/**
 * Import pliku `.kartyrpg-szablon` do „Moich szablonów”: Start → „Nowy szablon” → „Import pliku…”
 * (dawniej „Importuj szablon” na ekranie `#/wlasne`) → edytor `#/szablon/<id>`.
 */
export async function importujSzablon(page: Page, plik: Parameters<Locator['setInputFiles']>[0]) {
  await page.goto('./');
  await page.getByTestId('start-nowy-szablon').click();
  const okno = page.getByTestId('okno-nowy-szablon');
  await okno.getByRole('button', { name: /^Import pliku \.kartyrpg-szablon/ }).click();
  await okno.getByTestId('ns-plik-szablonu').setInputFiles(plik);
  const utworz = okno.getByRole('button', { name: 'Utwórz szablon' });
  await expect(utworz).toBeEnabled();
  await utworz.click();
  await expect(page).toHaveURL(/#\/szablon\/[^/]+$/, { timeout: 15000 });
  await expect(drzewo(page)).toBeVisible({ timeout: 15000 });
}

/**
 * Jak dawny pomocnik `kreator` (ekran `#/wlasne/nowy/awers`), ale ścieżką „Moich szablonów” (A2): okno „Nowy szablon”, a rogi i kolor
 * karty w panelu „Karta” edytora `#/szablon/<id>`. Kroki Karty – `kartaWKrokuKart`.
 */
export async function kreatorSzablonu(
  page: Page,
  o: {
    nazwa: string;
    format?: string;
    pozioma?: boolean;
    rogi?: number;
    kolor?: string;
    uklad: string;
  },
) {
  const adres = await nowySzablon(page, o);
  if (o.rogi !== undefined || o.kolor) {
    await karta(page);
    if (o.rogi !== undefined) {
      await page.locator('#karta-promien').fill(String(o.rogi));
      await page.locator('#karta-promien').press('Tab');
    }
    if (o.kolor) {
      const tlo = await sekcja(page, 'Tło karty');
      await tlo.locator('#karta-tlo-kolor').fill(o.kolor);
      // Dawny kreator przy kolorowym tle dawał białe panele (tło #ffffff, rogi 1 mm) pod polami
      // treści (`nowySzablon` w dane/szablon.ts). W oknie nie ma koloru – te same kroki w panelu.
      const panele = PANELE_UKLADU[o.uklad] ?? [];
      if (o.kolor.toLowerCase() !== '#ffffff')
        for (const nazwa of panele) {
          await zaznacz(page, nazwa);
          await wyglad(page, { tlo: '#ffffff', promien: 1 });
        }
    }
    // Dawny kreator kończył się zapisanym szablonem – tu tak samo.
    await zapisano(page);
  }
  return adres;
}

/**
 * TYLKO STARY EDYTOR (A3): kreator szablonu w projekcie (`#/projekt/<id>/nowy-szablon`) – ten sam
 * komponent co dawny ekran `#/wlasne/nowy/awers`. Projekt z pustego szablonu „Moich szablonów”
 * („Zrób karty…”, zapis Ctrl+S – kreator czyta projekty z bazy). Zwraca id projektu.
 */
export async function doKreatoraWProjekcie(page: Page) {
  await nowySzablon(page, { nazwa: 'Szablon startowy' });
  await zrobKarty(page);
  await expect(page.getByRole('navigation', { name: /^(Dodaj karty|Add cards)$/ })).toBeVisible();
  await page.keyboard.press('Control+s');
  await zapisano(page);
  const id = /#\/projekt\/([^/]+)\//.exec(page.url())![1]!;
  await page.goto(`./#/projekt/${id}/nowy-szablon`);
  await expect(
    page.getByRole('button', { name: /Dalej: układ pól|Next: field layout/ }),
  ).toBeVisible({
    timeout: 15000,
  });
  return id;
}

/** „Zrób karty z tego szablonu →” (albo „…z tym tyłem →”): nowy projekt, krok Karty. */
export async function zrobKarty(page: Page) {
  await page.getByTestId('zrob-karty-z-szablonu').click();
  await expect(page).toHaveURL(/#\/projekt\/[^/]+\/karty$/, { timeout: 15000 });
}

/** Zaznacza element w drzewie po nazwie (początek etykiety „Nazwa – Typ”). */
export async function zaznacz(page: Page, nazwa: string, nr = 0) {
  const el = drzewo(page)
    .getByRole('treeitem', {
      name: new RegExp(`^${dokladnie(nazwa)} – `),
    })
    .nth(nr);
  await el.locator(':scope > .wezel-etykieta').click();
  await expect(el).toHaveAttribute('aria-selected', 'true');
}

/** Dodaje element z lewego paska „Dodaj element” do zaznaczonego kontenera (albo za polem). */
export async function dodaj(page: Page, rodzaj: string, nazwa?: string) {
  await page
    .getByRole('navigation', { name: 'Dodaj element' })
    .getByRole('button', { name: rodzaj, exact: true })
    .click();
  if (nazwa) await nazwij(page, nazwa);
}

export async function nazwij(page: Page, nazwa: string) {
  await panel(page).getByLabel('Nazwa', { exact: true }).fill(nazwa);
}

/** Otwiera zwijaną sekcję panelu (np. „Styl tekstu”) i ją zwraca. */
export async function sekcja(page: Page, tytul: string, nr = 0): Promise<Locator> {
  const s = panel(page)
    // Nagłówek sekcji bezpośrednio w niej (sekcja zawiera też nagłówki sekcji zagnieżdżonych).
    .locator('details.sekcja-panelu', { has: page.locator(`:scope > summary:text-is("${tytul}")`) })
    .nth(nr);
  // Otwiera kliknięciem w nagłówek – najpierw sekcje nadrzędne (np. „Etykieta” dla „Styl
  // etykiety”), potem samą sekcję.
  const zamkniete = s.locator('xpath=ancestor-or-self::details[not(@open)]');
  while ((await zamkniete.count()) > 0) {
    await zamkniete.first().locator(':scope > summary').click();
  }
  await expect(s).toHaveAttribute('open', '');
  return s;
}

const przycisk = (s: Locator, nazwa: string) => s.getByRole('button', { name: nazwa, exact: true });
const wlacz = async (s: Locator, nazwa: string, wartosc: boolean) => {
  const b = przycisk(s, nazwa);
  if ((await b.getAttribute('aria-pressed')) !== String(wartosc)) await b.click();
  await expect(b).toHaveAttribute('aria-pressed', String(wartosc));
};

/** Styl tekstu w podanej sekcji (styl pola, etykiety, nagłówków). */
export async function styl(
  s: Locator,
  o: {
    rozmiar?: number;
    kolor?: string;
    pogrubienie?: boolean;
    kursywa?: boolean;
    wielkie?: boolean;
    kapitaliki?: boolean;
    wyrownanie?: 'lewo' | 'środek' | 'prawo' | 'justuj';
    wciecie?: number;
    odstepAkapitow?: number;
    minRozmiar?: number;
  },
) {
  if (o.rozmiar !== undefined) await s.getByLabel('Rozmiar (pt)').fill(String(o.rozmiar));
  if (o.kolor) await s.getByLabel('Kolor tekstu').fill(o.kolor);
  if (o.pogrubienie !== undefined) await wlacz(s, 'B', o.pogrubienie);
  if (o.kursywa !== undefined) await wlacz(s, 'I', o.kursywa);
  if (o.wielkie !== undefined) await wlacz(s, 'WIELKIE', o.wielkie);
  if (o.kapitaliki !== undefined) await wlacz(s, 'Kapitaliki', o.kapitaliki);
  if (o.wyrownanie)
    await s
      .getByRole('group', { name: 'Wyrównanie', exact: true })
      .getByRole('button', { name: o.wyrownanie, exact: true })
      .click();
  if (o.wciecie !== undefined) await s.getByLabel('Wcięcie akapitu (mm)').fill(String(o.wciecie));
  if (o.odstepAkapitow !== undefined)
    await s.getByLabel('Odstęp po akapicie (mm)').fill(String(o.odstepAkapitow));
  if (o.minRozmiar !== undefined) {
    await s.getByLabel('Zmniejszaj tekst, gdy się nie mieści').check();
    await s.getByLabel('Najmniejszy rozmiar (pt)').fill(String(o.minRozmiar));
  }
}

/** Szerokość albo wysokość zaznaczonego elementu. */
export async function rozmiar(
  page: Page,
  os: 'Szerokość' | 'Wysokość',
  tryb: 'domyślnie' | 'wg treści' | 'wypełnij' | 'mm',
  liczba?: number,
) {
  const s = panel(page)
    .locator('details.sekcja-panelu', {
      has: page.locator(':scope > summary', { hasText: /^(Położenie i rozmiar|Rozmiar)$/ }),
    })
    .first();
  if ((await s.getAttribute('open')) === null) await s.locator(':scope > summary').click();
  const p = s.locator('.pole-rozmiaru', { has: page.locator(`label:text-is("${os}")`) });
  await p.locator('select').selectOption({ label: tryb });
  if (liczba !== undefined) await p.locator('input[type=number]').fill(String(liczba));
}

/** Wygląd: tło, ramka z linii, zaokrąglenie. */
export async function wyglad(
  page: Page,
  o: { tlo?: string | null; ramka?: { grubosc: number; kolor: string }; promien?: number },
) {
  const s = await sekcja(page, 'Wygląd (tło, ramka, rogi)');
  if (o.tlo === null) await s.getByLabel('Włącz: Tło').uncheck();
  else if (o.tlo) {
    await s.getByLabel('Włącz: Tło').check();
    await s.getByLabel('Tło', { exact: true }).fill(o.tlo);
  }
  if (o.ramka) {
    await s.getByLabel('Ramka z linii', { exact: true }).selectOption('linia');
    await s.getByLabel('Grubość linii (mm)').fill(String(o.ramka.grubosc));
    await s.getByLabel('Kolor linii').fill(o.ramka.kolor);
  }
  if (o.promien !== undefined)
    await s.getByLabel('Zaokrąglenie rogów (mm)').fill(String(o.promien));
}

/** Odstępy zaznaczonego elementu (padding / margines – wszystkie strony). */
export async function odstepy(page: Page, o: { padding?: number; margines?: number }) {
  const s = await sekcja(page, 'Odstępy');
  if (o.padding !== undefined)
    await s
      .locator('fieldset.odstepy', {
        has: page.locator('legend:text-is("Margines wewnętrzny (mm)")'),
      })
      .getByLabel('Wszystkie strony')
      .fill(String(o.padding));
  if (o.margines !== undefined)
    await s
      .locator('fieldset.odstepy', {
        has: page.locator('legend:text-is("Margines zewnętrzny (mm)")'),
      })
      .getByLabel('Wszystkie strony')
      .fill(String(o.margines));
}

/** Etykieta zaznaczonego pola: włączona, położenie, styl. */
export async function etykieta(
  page: Page,
  o: {
    tekst?: string;
    pozycja?: 'nad' | 'przed (w linii)' | 'pod';
    styl?: Parameters<typeof styl>[1];
  },
) {
  const s = await sekcja(page, 'Etykieta');
  await s.getByLabel('Pokaż etykietę').check();
  if (o.tekst !== undefined) await s.getByLabel('Tekst etykiety').fill(o.tekst);
  if (o.pozycja)
    await s.getByLabel('Położenie etykiety', { exact: true }).selectOption({ label: o.pozycja });
  if (o.styl) await styl(await sekcja(page, 'Styl etykiety'), o.styl);
}

/** Zaznacza korzeń „Karta”: panel ustawień karty, a „+ Dodaj” dokłada na koniec karty. */
export async function karta(page: Page) {
  await zaznacz(page, 'Karta');
  await expect(panel(page).getByRole('heading', { name: 'Karta', exact: true })).toBeVisible();
}

/**
 * Z edytora szablonu w projekcie do kroku Karty („Przejdź do kart →”; pomija, gdy już tam
 * jesteśmy): nowa karta szablonu
 * z lewego paska „W projekcie”, pola wypełnione w prawym panelu „Karta”. Zwraca ten panel.
 */
export async function kartaWKrokuKart(
  page: Page,
  szablon: string,
  dane: Record<string, string>,
  /** Grupa lewego paska: szablon w projekcie albo z „Moich szablonów” (kopia trafia do projektu). */
  grupa: 'w-projekcie' | 'moje-szablony' = 'w-projekcie',
) {
  if (/#\/szablon\//.test(page.url())) await zrobKarty(page);
  else if (!/\/karty$/.test(page.url()))
    await page.getByRole('button', { name: 'Przejdź do kart →' }).click();
  await expect(page).toHaveURL(/#\/projekt\/[^/]+\/karty$/, { timeout: 15000 });
  // Pasek i kafelki rysują się razem – liczba kart dopiero po pojawieniu się paska.
  const pasek = page.getByRole('navigation', { name: 'Dodaj karty' });
  await expect(pasek).toBeVisible({ timeout: 15000 });
  const kafelki = page.getByTestId('kafelek-karty');
  const przed = await kafelki.count();
  await pasek
    .locator(`[data-grupa="${grupa}"]`)
    .getByRole('button', { name: szablon, exact: true })
    .click();
  await expect(kafelki).toHaveCount(przed + 1);
  const p = page.getByRole('complementary', { name: 'Karta', exact: true });
  for (const [pole, wartosc] of Object.entries(dane))
    await p.getByRole('textbox', { name: pole, exact: true }).fill(wartosc);
  return p;
}

/**
 * TYLKO STARY EDYTOR KART (do decyzji w A3): z edytora `#/szablon/<id>` („Zrób karty…”) albo
 * z kroku Karty na adres `#/projekt/<id>` (dawny Edytor kart) z jedną pustą stroną kartki.
 */
export async function doStaregoEdytoraKart(page: Page) {
  if (/#\/szablon\//.test(page.url())) {
    await zrobKarty(page);
    // Nowy projekt trafia do bazy przy pierwszym zapisie (przeładowanie strony go nie zgubi).
    await expect(page.getByRole('navigation', { name: 'Dodaj karty' })).toBeVisible();
    await page.keyboard.press('Control+s');
  }
  const id = /#\/projekt\/([^/?]+)/.exec(page.url())![1]!;
  await zapisano(page);
  await page.goto(`./#/projekt/${id}`);
  // Edytor gotowy: pusty slot albo (kartka bez przodu) wybór „Przód dla wszystkich kart”.
  await expect(
    page
      .getByRole('button', { name: /^Pusty slot – strona 1, kolumna 1, rząd 1/ })
      .or(page.getByLabel('Przód dla wszystkich kart'))
      .first(),
  ).toBeVisible({ timeout: 15000 });
  return id;
}

/**
 * TYLKO STARY EDYTOR KART: karta szablonu w pierwszym slocie strony 1 i jej zaznaczenie. Kartka
 * projektu z „Zrób karty…” nie ma przodu ani siatki slotów – wtedy „Przód dla wszystkich kart”
 * (tworzy pierwszą kartę), inaczej menu pustego slotu.
 */
export async function kartaNaPierwszejStronie(page: Page, szablon: string) {
  const slot = page.getByRole('button', { name: /^Pusty slot – strona 1, kolumna 1, rząd 1/ });
  const przod = page.getByLabel('Przód dla wszystkich kart');
  await expect(slot.or(przod).first()).toBeVisible({ timeout: 15000 });
  if (await slot.isVisible()) {
    await slot.click();
    await page.getByRole('menuitem', { name: new RegExp(dokladnie(szablon)) }).click();
    return;
  }
  await przod.selectOption({ label: szablon });
  const karta = page.locator('.strona-kartki [data-karta]').first();
  await expect(karta).toBeVisible();
  await karta.click();
}

/**
 * TYLKO STARY EDYTOR KART (do decyzji w A3): z edytora szablonu w projekcie wprost na adres
 * `#/projekt/<id>` (bez przycisku), karta z menu w pustym slocie, pola w panelu „Zaznaczone
 * karty”. Dla testów funkcji, których krok Karty jeszcze nie ma (pola obrazu, wybór odmiany…).
 */
export async function kartaWStarymEdytorze(
  page: Page,
  szablon: string,
  dane: Record<string, string>,
) {
  await doStaregoEdytoraKart(page);
  await kartaNaPierwszejStronie(page, szablon);
  const p = page.getByRole('complementary', { name: 'Zaznaczone karty' });
  for (const [pole, wartosc] of Object.entries(dane))
    await p.getByLabel(pole, { exact: true }).fill(wartosc);
  return p;
}

/**
 * Z edytora szablonu do Biblioteki → Ozdobniki (N8: jedna biblioteka użytkownika). Niezapisane
 * zmiany edytora – „Zapisz i wyjdź” w oknie straży wyjścia.
 */
export async function doBibliotekiOzdobnikow(page: Page) {
  await page.getByRole('button', { name: 'Biblioteka', exact: true }).click();
  await page.getByRole('link', { name: /Otwórz całą bibliotekę/ }).click();
  const zapisz = page.getByRole('button', { name: 'Zapisz i wyjdź' });
  await expect(
    page
      .getByTestId('siatka-biblioteki')
      .or(page.getByText('Nie ma jeszcze zapisanych ozdobników.'))
      .or(zapisz),
  ).toBeVisible();
  if (await zapisz.isVisible()) await zapisz.click();
  await expect(page).toHaveURL(/#\/biblioteki\/ozdobniki\?powrot=/);
}

/** Z Biblioteki z powrotem do edytora („Gotowe”). */
export async function zBiblioteki(page: Page) {
  await page.getByTestId('biblioteka-gotowe').click();
  await expect(page.getByRole('tree', { name: 'Struktura karty' })).toBeVisible({ timeout: 15000 });
}
