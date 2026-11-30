import { useEffect, type ReactNode } from 'react';
import { t } from '../../i18n';

// Zdarzenia, które mogłyby zmienić szablon mimo nakładki (skróty klawiszowe nasłuchują na `window`).
const ZDARZENIA = ['keydown', 'keyup', 'paste', 'cut', 'drop', 'dragover'] as const;

// Klawisze przeglądarki, które zostają dostępne (np. przeładowanie przy zawieszonym zapisie).
const KLAWISZE_PRZEGLADARKI = new Set(['F5', 'F11', 'F12']);
const SKROTY_PRZEGLADARKI = new Set(['r', 'w', 'l', 't', 'q']);

function skrotPrzegladarki(e: Event): boolean {
  if (!(e instanceof KeyboardEvent)) return false;
  if (KLAWISZE_PRZEGLADARKI.has(e.key)) return true;
  return (e.ctrlKey || e.metaKey) && SKROTY_PRZEGLADARKI.has(e.key.toLowerCase());
}

/**
 * Blokuje edytor na czas operacji, która zapisuje jego stan (np. „Zrób karty…”):
 * zawartość dostaje `inert` (bez fokusu i kliknięć), a na wierzchu leży wyszarzająca nakładka
 * z napisem „Zapisywanie…”. Zdarzenia klawiatury, wklejania i upuszczania są zatrzymywane
 * w fazie przechwytywania, zanim dotrą do skrótów edytora.
 */
export function BlokadaEdytora({ aktywna, children }: { aktywna: boolean; children: ReactNode }) {
  useEffect(() => {
    if (!aktywna) return;
    const zatrzymaj = (e: Event) => {
      if (skrotPrzegladarki(e)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    for (const z of ZDARZENIA) window.addEventListener(z, zatrzymaj, true);
    (document.activeElement as HTMLElement | null)?.blur?.();
    return () => {
      for (const z of ZDARZENIA) window.removeEventListener(z, zatrzymaj, true);
    };
  }, [aktywna]);

  return (
    <>
      <div className="blokada-edytora-tresc" inert={aktywna} aria-busy={aktywna}>
        {children}
      </div>
      {aktywna && (
        <div className="blokada-edytora" role="status" data-testid="blokada-edytora">
          <span className="blokada-edytora-napis">{t('ui2.stan.zapisywanie')}</span>
        </div>
      )}
    </>
  );
}
