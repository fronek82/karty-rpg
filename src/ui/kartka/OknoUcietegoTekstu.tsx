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
  pokazPrzyciskKart = true,
  onPokazKarty,
  onDrukujMimoTo,
  onAnuluj,
}: {
  nazwyKart: readonly string[];
  /** Czy pokazywać przycisk „Pokaż karty” (ukrywany dla projektów gry bez kroku Karty). */
  pokazPrzyciskKart?: boolean;
  onPokazKarty?: () => void;
  onDrukujMimoTo: () => void;
  onAnuluj: () => void;
}) {
  // Fokus na „Pokaż karty” – bezpieczny wybór domyślny (gdy ukryty, fokus zostaje na zamknięciu).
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
        {pokazPrzyciskKart && onPokazKarty && (
          <button ref={przyciskPokaz} type="button" className="glowny" onClick={onPokazKarty}>
            {t('druk.ucietyTekst.pokazKarty')}
          </button>
        )}
      </div>
    </OknoModalne>
  );
}

/**
 * Hook zarządzający oknem ostrzeżenia o uciętym tekście (wzór: `useZgodnoscTylu`).
 * Dla pustej listy zwraca od razu `'drukuj'`; w przeciwnym razie czeka na wybór użytkownika.
 * Ponowne wywołanie `pytaj` przy nierozstrzygniętym poprzednim pytaniu zamyka poprzednie jako `'anuluj'`.
 */
export function useOknoUcietegoTekstu(opcje?: { pokazPrzyciskKart?: boolean }) {
  const pokazPrzyciskKart = opcje?.pokazPrzyciskKart ?? true;
  const [pytanie, ustawPytanie] = useState<{
    nazwyKart: string[];
    rozwiaz: (decyzja: DecyzjaUcietegoTekstu) => void;
  }>();
  const aktywneRozwiaz = useRef<((decyzja: DecyzjaUcietegoTekstu) => void) | undefined>(undefined);

  useEffect(
    () => () => {
      const poprzednie = aktywneRozwiaz.current;
      aktywneRozwiaz.current = undefined;
      poprzednie?.('anuluj');
    },
    [],
  );

  const pytaj = (nazwyKart: string[]): Promise<DecyzjaUcietegoTekstu> => {
    const poprzednie = aktywneRozwiaz.current;
    aktywneRozwiaz.current = undefined;
    poprzednie?.('anuluj');
    if (nazwyKart.length === 0) {
      ustawPytanie(undefined);
      return Promise.resolve('drukuj');
    }
    return new Promise((rozwiaz) => {
      aktywneRozwiaz.current = rozwiaz;
      ustawPytanie({ nazwyKart, rozwiaz });
    });
  };

  const zakoncz = (decyzja: DecyzjaUcietegoTekstu) => {
    const rozwiaz = aktywneRozwiaz.current;
    aktywneRozwiaz.current = undefined;
    ustawPytanie(undefined);
    rozwiaz?.(decyzja);
  };

  const okno = pytanie && (
    <OknoUcietegoTekstu
      nazwyKart={pytanie.nazwyKart}
      pokazPrzyciskKart={pokazPrzyciskKart}
      onPokazKarty={() => zakoncz('pokaz')}
      onDrukujMimoTo={() => zakoncz('drukuj')}
      onAnuluj={() => zakoncz('anuluj')}
    />
  );

  return { okno, pytaj };
}
