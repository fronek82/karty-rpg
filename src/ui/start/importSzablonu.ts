import { BladDanych } from '../../dane/schemat';
import { t } from '../../i18n';
import { baza, nowyProjektZSzablonu } from '../bazaUI';

/** Komunikat błędu importu dla użytkownika (błąd danych ma własne zdanie). */
export const opisBleduImportu = (e: unknown) =>
  e instanceof BladDanych
    ? e.message
    : t('projekty.bladNieoczekiwany', { szczegoly: e instanceof Error ? e.message : String(e) });

/** Adres edytora szablonu z „Moich szablonów”. */
export const adresSzablonu = (id: string) => `#/szablon/${encodeURIComponent(id)}`;

/** Adres edytora kartki projektu. */
export const adresProjektu = (id: string) => `#/projekt/${encodeURIComponent(id)}`;

/**
 * Wspólny import pliku szablonu (`.kartyrpg-szablon`): nowy projekt własnych kart z kartką
 * dopasowaną do karty, zapisany w bazie. Zwraca id projektu albo gotowy komunikat błędu.
 * Przejście do edytora robi wołający (przy wielu plikach import nie przechodzi nigdzie).
 */
export async function importujPlikSzablonu(
  bajty: Uint8Array,
): Promise<{ id: string } | { blad: string }> {
  try {
    return { id: await nowyProjektZSzablonu(bajty) };
  } catch (e) {
    return { blad: t('szablony.bladImportu', { szczegoly: opisBleduImportu(e) }) };
  }
}

/**
 * Import pliku szablonu (`.kartyrpg-szablon`) ze Startu do „Moich szablonów” (tabela `szablony`);
 * zasoby trafiają do biblioteki użytkownika. Zwraca id wpisu albo gotowy komunikat błędu.
 * Przejście do edytora robi wołający (przy wielu plikach import nie przechodzi nigdzie).
 */
export async function importujPlikDoMoichSzablonow(
  bajty: Uint8Array,
): Promise<{ id: string } | { blad: string }> {
  try {
    return { id: (await baza().importujSzablonDoBiblioteki(bajty, { bezDeduplikacji: true })).id };
  } catch (e) {
    return { blad: t('szablony.bladImportu', { szczegoly: opisBleduImportu(e) }) };
  }
}
