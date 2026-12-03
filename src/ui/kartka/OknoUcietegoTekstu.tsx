import { useEffect, useRef, useState } from 'react';
import { t, tn } from '../../i18n';
import { OknoModalne } from '../OknoModalne';

/** Decyzja użytkownika w oknie ostrzeżenia o uciętym tekście przed eksportem. */
export type DecyzjaUcietegoTekstu = 'drukuj' | 'pokaz' | 'anuluj';

/**
 * Okno ostrzeżenia przed eksportem PDF lub obrazów stron, gdy karty w druku mają ucięty tekst.
 * Korzysta ze wspólnego `OknoModalne` (Esc / klik tła / ✕ = anuluj).
 */
export function OknoUcietegoTekstu({
  nazwyKart,
  onPokazKarty,
  onDrukujMimoTo,
  onAnuluj,
}: {
  nazwyKart: readonly string[];
  onPokazKarty: () => void;
  onDrukujMimoTo: () => void;
  onAnuluj: () => void;
}) {
  // Fokus na „Pokaż karty” – bezpieczny wybór domyślny.
  const przyciskPokaz = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const z = requestAnimationFrame(() => przyciskPokaz.current?.focus());
    return () => cancelAnimationFrame(z);
  }, []);

  return (
    <OknoModalne tytul={tn('druk.ucietyTekst.tytul', nazwyKart.length)} zamknij={onAnuluj}>
      <p>{t('druk.ucietyTekst.opis')}</p>
      <ul>
        {nazwyKart.map((nazwa, i) => (
          <li key={`${i}-${nazwa}`}>{nazwa}</li>
        ))}
      </ul>
      <div className="wiersz-przyciskow">
        <button type="button" onClick={onDrukujMimoTo}>
          {t('druk.ucietyTekst.drukujMimoTo')}
        </button>
        <button ref={przyciskPokaz} type="button" className="glowny" onClick={onPokazKarty}>
          {t('druk.ucietyTekst.pokazKarty')}
        </button>
      </div>
    </OknoModalne>
  );
}

/**
 * Hook zarządzający oknem ostrzeżenia o uciętym tekście (wzór: `useZgodnoscTylu`).
 * Dla pustej listy zwraca od razu `'drukuj'`; w przeciwnym razie czeka na wybór użytkownika.
 */
export function useOknoUcietegoTekstu() {
  const [pytanie, ustawPytanie] = useState<{
    nazwyKart: string[];
    rozwiaz: (decyzja: DecyzjaUcietegoTekstu) => void;
  }>();

  const pytaj = (nazwyKart: string[]): Promise<DecyzjaUcietegoTekstu> =>
    nazwyKart.length === 0
      ? Promise.resolve('drukuj')
      : new Promise((rozwiaz) => ustawPytanie({ nazwyKart, rozwiaz }));

  const zakoncz = (decyzja: DecyzjaUcietegoTekstu) => {
    pytanie?.rozwiaz(decyzja);
    ustawPytanie(undefined);
  };

  const okno = pytanie && (
    <OknoUcietegoTekstu
      nazwyKart={pytanie.nazwyKart}
      onPokazKarty={() => zakoncz('pokaz')}
      onDrukujMimoTo={() => zakoncz('drukuj')}
      onAnuluj={() => zakoncz('anuluj')}
    />
  );

  return { okno, pytaj };
}
