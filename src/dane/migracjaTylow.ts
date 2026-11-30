import type { BazaDexie, BazaProjektow } from './baza';
import { migrujBajtyBazy, przygotujProjekt } from './schemat';
import { czyProjektWlasny } from './wlasneKarty';

/**
 * Klucz znacznika migracji zapisanych tyłów w tabeli `meta`: brak → do zrobienia, `proby:<n>` –
 * liczba nieudanych prób, `gotowa`.
 */
export const ZNACZNIK_MIGRACJI_TYLOW = 'migracjaZapisanychTylow';

/** Po tylu próbach z błędem migracja kończy się (nieprzeniesione paczki zostają nietknięte). */
export const MAKS_PROB_MIGRACJI_TYLOW = 3;

/** Przedrostek klucza kopii tyłu z projektu w dawnej bibliotece globalnej: `rewers:<projekt>:<tył>`. */
const PRZEDROSTEK_KOPII = 'rewers:';

/**
 * Jednorazowe przeniesienie dawnej listy „Zapisane tyły” do „Moich szablonów” (tabela `szablony`):
 * - paczki tyłów (i szablonów) z dawnej biblioteki globalnej (`bibliotekaGlobalna` +
 *   `paczkiBiblioteki`), które powstały po migracji S1 – zapisy tyłów z edytora projektu;
 * - tyły z projektów własnych (lista pokazywała je jako tyły „z innych projektów”).
 *
 * Bezpieczeństwo danych:
 * - projekty, szablony i biblioteka użytkownika nie są zmieniane ani usuwane – migracja tylko
 *   dopisuje rekordy do `szablony`; identyczne tyły (ten sam `hash`) łączą się w jeden rekord,
 *   więc powtórne uruchomienie (także po przerwaniu w połowie) nie tworzy duplikatów;
 * - dawna paczka jest usuwana dopiero po udanym zapisie jej treści w `szablony`;
 * - paczki, których lista nie pokazywała (kopie tyłów z usuniętych projektów albo usuniętych
 *   tyłów) oraz tyły ukryte przez użytkownika nie trafiają do „Moich szablonów” – paczki zostają
 *   nietknięte w dawnej tabeli;
 * - gdy coś się nie uda, migracja spróbuje ponownie przy następnym otwarciu (przeniesione wcześniej
 *   elementy dzięki deduplikacji nie powtórzą się); po `MAKS_PROB_MIGRACJI_TYLOW` nieudanych
 *   próbach kończy się, a to, czego nie dało się przenieść, zostaje w dawnej tabeli.
 */
export async function migrujZapisaneTyly(
  db: BazaDexie,
  baza: BazaProjektow,
  opcje: { ukryte?: ReadonlySet<string> } = {},
): Promise<void> {
  const stan = (await db.meta.get(ZNACZNIK_MIGRACJI_TYLOW))?.wartosc;
  if (stan === 'gotowa') return;
  const proby = Number(/^proby:(\d+)$/.exec(stan ?? '')?.[1] ?? 0);
  let bledy = 0;
  const projekty = await db.projekty.toArray();
  const istniejaceKopie = new Set(
    projekty.flatMap((w) =>
      (w.projekt.rewersy ?? []).map((r) => `${PRZEDROSTEK_KOPII}${w.id}:${r.id}`),
    ),
  );

  // 1. Paczki z dawnej biblioteki globalnej.
  const globalne = (await db.bibliotekaGlobalna.toArray()).filter(
    (w) => w.rodzaj === 'rewers' || w.rodzaj === 'szablon',
  );
  const przeniesione: string[] = [];
  for (const w of globalne) {
    if (w.id.startsWith(PRZEDROSTEK_KOPII) && !istniejaceKopie.has(w.id)) continue;
    try {
      const paczka = await db.paczkiBiblioteki.get(w.id);
      if (!paczka) continue;
      await baza.importujSzablonDoBiblioteki(await migrujBajtyBazy(paczka.dane), {
        jako: w.rodzaj === 'rewers' ? 'rewers' : 'awers',
        // Dane już są w przeglądarce – bez limitu wymiarów obrazów z obcych plików.
        bezLimituPikseli: true,
      });
      przeniesione.push(w.id);
    } catch (e) {
      bledy++;
      console.warn(`Migracja zapisanych tyłów: pominięto „${w.nazwa}”`, e);
    }
  }

  // 2. Tyły z projektów własnych (pakiety gier nie mają tyłów w „Moich szablonach”, D-S5).
  for (const w of projekty) {
    try {
      const projekt = przygotujProjekt(w.projekt);
      if (!czyProjektWlasny(projekt)) continue;
      for (const r of projekt.rewersy ?? []) {
        if (opcje.ukryte?.has(`${PRZEDROSTEK_KOPII}${w.id}:${r.id}`)) continue;
        await baza.dodajRewersDoBiblioteki(r, projekt.role, { zmieniono: projekt.zmieniono });
      }
    } catch (e) {
      bledy++;
      console.warn(`Migracja zapisanych tyłów: tyły projektu „${w.id}” pominięte`, e);
    }
  }

  // 3. Dopiero teraz usunięcie przeniesionych paczek i znacznik.
  await db.transaction('rw', [db.bibliotekaGlobalna, db.paczkiBiblioteki, db.meta], async () => {
    await db.bibliotekaGlobalna.bulkDelete(przeniesione);
    await db.paczkiBiblioteki.bulkDelete(przeniesione);
    const koniec = bledy === 0 || proby + 1 >= MAKS_PROB_MIGRACJI_TYLOW;
    await db.meta.put({
      klucz: ZNACZNIK_MIGRACJI_TYLOW,
      wartosc: koniec ? 'gotowa' : `proby:${proby + 1}`,
    });
  });
}
