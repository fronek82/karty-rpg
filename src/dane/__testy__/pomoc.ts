import type { Projekt } from '../../model/projekt';
import type { ElementOzdobny } from '../../ozdobniki';
import { elementyProjektu, noweIdElementu } from '../biblioteka';
import { nowyTyl } from '../rewers';

/** Dodaje element do biblioteki projektu (pomocnik testów; id i nazwa jak w aplikacji). */
export function dodajElement(
  p: Projekt,
  nazwa: string,
  element: Omit<ElementOzdobny, 'id' | 'nazwa'>,
): { projekt: Projekt; id: string } {
  const id = noweIdElementu(nazwa, p);
  const nowy: ElementOzdobny = { ...element, id, nazwa: nazwa.slice(0, 200) };
  return { projekt: { ...p, biblioteka: { ozdobniki: [...elementyProjektu(p), nowy] } }, id };
}

/** Dodaje do projektu pusty tył 63×88 mm o podanej nazwie (pomocnik testów). */
export function dodajTyl(p: Projekt, nazwa: string): { projekt: Projekt; id: string } {
  const zajete = new Set((p.rewersy ?? []).map((r) => r.id));
  let id = 'rewers';
  for (let n = 2; zajete.has(id); n++) id = `rewers-${n}`;
  const tyl = nowyTyl(
    id,
    { nazwa, szer: 63, wys: 88, promien: 0, tlo: '#ffffff', uklad: 'pusty' },
    '',
  );
  return { projekt: { ...p, rewersy: [...(p.rewersy ?? []), tyl] }, id };
}
