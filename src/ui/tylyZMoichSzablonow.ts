import { useEffect, useMemo, useState } from 'react';
import type { WpisSzablonu } from '../dane/bibliotekaSzablonow';
import type { Projekt } from '../model/projekt';
import { baza } from './bazaUI';

/** Przedrostek wartości `<option>` tyłu z „Moich szablonów” (wybór robi kopię w projekcie). */
export const PRZEDROSTEK_TYLU_Z_MOICH = 'bib:';

/**
 * Tyły z „Moich szablonów” do wyboru w projekcie – bez tych, których kopia (`zrodlo`) już jest
 * w projekcie (te są w grupie „W projekcie”).
 */
export function useTylyZMoichSzablonow(projekt: Projekt): WpisSzablonu[] {
  const [wpisy, ustawWpisy] = useState<WpisSzablonu[]>([]);
  useEffect(() => {
    let aktywny = true;
    void baza()
      .szablonyBiblioteki()
      .then((lista) => {
        if (aktywny) ustawWpisy(lista);
      })
      .catch(() => undefined);
    return () => {
      aktywny = false;
    };
  }, []);
  const wProjekcie = useMemo(
    () => new Set((projekt.rewersy ?? []).map((r) => r.zrodlo?.id).filter((x): x is string => !!x)),
    [projekt.rewersy],
  );
  return useMemo(
    () => wpisy.filter((w) => w.rodzaj === 'rewers' && !wProjekcie.has(w.id)),
    [wpisy, wProjekcie],
  );
}
