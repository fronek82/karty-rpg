import type { Arkusz } from './arkusz';
import type { Karta, Rewers, Szablon, Talia } from './szablon';

// Wybór tyłu karty i włączenie druku dwustronnego – w modelu, bo używa ich też warstwa `druk`
// (audyt W11: `druk` nie importuje z `dane`). `dane/rewers` eksportuje je dalej.

export function rewersKarty(
  rewersy: ReadonlyMap<string, Rewers>,
  karta: Pick<Karta, 'rewersId'>,
  szablon: Pick<Szablon, 'rewersId'>,
  talia: Pick<Talia, 'rewersId'>,
): Rewers | undefined {
  const id =
    karta.rewersId !== undefined
      ? karta.rewersId
      : szablon.rewersId !== undefined
        ? szablon.rewersId
        : talia.rewersId;
  return typeof id === 'string' ? rewersy.get(id) : undefined;
}

/**
 * Czy druk dwustronny jest aktywny dla arkusza: jawne ustawienie ma pierwszeństwo,
 * a bez niego druk dwustronny włącza się domyślnie, gdy talia lub choć jedna karta ma rewers.
 */
export function czyDwustronnyWlaczony(
  arkusz: Pick<Arkusz, 'taliaId' | 'ustawienia'>,
  talia: Talia | undefined,
  szablony: ReadonlyMap<string, Szablon>,
  rewersy: ReadonlyMap<string, Rewers>,
): boolean {
  if (arkusz.ustawienia.dwustronny !== undefined) return arkusz.ustawienia.dwustronny.wlaczony;
  if (rewersy.size === 0 || !talia) return false;
  if (typeof talia.rewersId === 'string' && rewersy.has(talia.rewersId)) return true;
  return talia.karty.some((k) => {
    const s = szablony.get(k.szablonId);
    return s ? !!rewersKarty(rewersy, k, s, talia) : false;
  });
}
