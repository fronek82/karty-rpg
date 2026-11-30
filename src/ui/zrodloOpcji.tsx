import type { ChangeEvent } from 'react';

/**
 * Skąd pochodzi pozycja listy wyboru: z bieżącego projektu albo z innego projektu zapisanego
 * w przeglądarce. Wartość `<option>` to zwykłe id (klucz
 * wpisu), a źródło niesie atrybut `data-zrodlo` – pozycje bez niego należą do projektu.
 */
export type ZrodloOpcji = 'projekt' | 'inny-projekt';

/** Atrybuty `<option>` pozycji spoza bieżącego projektu. */
export const atrybutyZrodla = (zrodlo: Exclude<ZrodloOpcji, 'projekt'>) => ({
  'data-zrodlo': zrodlo,
});

/** Id i źródło pozycji wybranej na liście. */
export function wybranaOpcja(e: ChangeEvent<HTMLSelectElement>): {
  id: string;
  zrodlo: ZrodloOpcji;
} {
  const zrodlo = e.target.selectedOptions[0]?.dataset.zrodlo as ZrodloOpcji | undefined;
  return { id: e.target.value, zrodlo: zrodlo ?? 'projekt' };
}
