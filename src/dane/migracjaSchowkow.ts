import type { BazaDexie, BazaProjektow } from './baza';
import { przygotujProjekt } from './schemat';

/** Klucz znacznika sprzątania schowków w tabeli `meta`: brak, `proby:<n>` albo `gotowa`. */
export const ZNACZNIK_MIGRACJI_SCHOWKOW = 'migracjaSchowkow';

/** Po tylu próbach z błędem sprzątanie się kończy (schowki, których nie dało się przenieść, zostają). */
export const MAKS_PROB_MIGRACJI_SCHOWKOW = 3;

/**
 * Jednorazowe sprzątanie ukrytych wpisów `tylkoSzablony` („schowków” po usuniętych projektach z N6),
 * które powstawały przy usuwaniu projektu także po migracji S1.
 *
 * Bezpieczeństwo danych: przed usunięciem schowka jego szablony i tyły są dopisywane do „Moich
 * szablonów” (`BazaProjektow.zachowajSzablonyProjektu`, deduplikacja po `hash`). Schowek jest
 * usuwany dopiero po udanym zapisie. Zasoby schowka (obrazy, czcionki, ozdobniki) są w bibliotece
 * użytkownika (N8) i nie są ruszane. Powtórzenie (także po przerwaniu) nie tworzy duplikatów;
 * błąd zostawia schowek nietknięty, a po `MAKS_PROB_MIGRACJI_SCHOWKOW` próbach sprzątanie kończy się.
 */
export async function usunSchowkiProjektow(db: BazaDexie, baza: BazaProjektow): Promise<void> {
  const stan = (await db.meta.get(ZNACZNIK_MIGRACJI_SCHOWKOW))?.wartosc;
  if (stan === 'gotowa') return;
  const proby = Number(/^proby:(\d+)$/.exec(stan ?? '')?.[1] ?? 0);
  let bledy = 0;
  for (const w of await db.projekty.toArray()) {
    if (!w.tylkoSzablony) continue;
    try {
      await baza.zachowajSzablonyProjektu(przygotujProjekt(w.projekt));
      await baza.usun(w.id);
    } catch (e) {
      bledy++;
      console.warn(`Sprzątanie schowków: wpis „${w.id}” zostaje bez zmian`, e);
    }
  }
  const koniec = bledy === 0 || proby + 1 >= MAKS_PROB_MIGRACJI_SCHOWKOW;
  await db.meta.put({
    klucz: ZNACZNIK_MIGRACJI_SCHOWKOW,
    wartosc: koniec ? 'gotowa' : `proby:${proby + 1}`,
  });
}
