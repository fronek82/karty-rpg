import { useState } from 'react';
import { DOPASOWANIA_ZAWARTOSCI, type DopasowanieZawartosci } from '../../dane/zgodnosc';
import { t } from '../../i18n';
import { KLUCZ_DOPASOWANIA_ZAWARTOSCI } from '../../wspolne/ustawienia';

function odczytajDopasowanie(): DopasowanieZawartosci {
  try {
    const v = localStorage.getItem(KLUCZ_DOPASOWANIA_ZAWARTOSCI);
    return v === 'zostaw' ? 'zostaw' : 'skaluj';
  } catch {
    return 'skaluj';
  }
}

/** Zapamiętany (w przeglądarce) sposób dopasowania zawartości przy zmianie rozmiaru karty. */
export function useDopasowanieZawartosci(): [
  DopasowanieZawartosci,
  (d: DopasowanieZawartosci) => void,
] {
  const [d, ustaw] = useState(odczytajDopasowanie);
  return [
    d,
    (nowe) => {
      ustaw(nowe);
      try {
        localStorage.setItem(KLUCZ_DOPASOWANIA_ZAWARTOSCI, nowe);
      } catch {
        // Zablokowane localStorage – wybór działa do końca sesji strony.
      }
    },
  ];
}

/** Przełącznik „Przeskaluj zawartość / Zostaw elementy” (panel karty i okno zmiany rozmiaru). */
export function WyborDopasowania({
  wartosc,
  zmien,
  nazwa,
}: {
  wartosc: DopasowanieZawartosci;
  zmien: (d: DopasowanieZawartosci) => void;
  nazwa: string;
}) {
  return (
    <fieldset className="wybor-dopasowania">
      <legend>{t('dopasowanieZawartosci.tytul')}</legend>
      {DOPASOWANIA_ZAWARTOSCI.map((d) => (
        <label key={d} className="pole-wyboru">
          <input
            type="radio"
            name={nazwa}
            value={d}
            checked={wartosc === d}
            onChange={() => zmien(d)}
          />{' '}
          {t(`dopasowanieZawartosci.${d}`)}
        </label>
      ))}
    </fieldset>
  );
}
