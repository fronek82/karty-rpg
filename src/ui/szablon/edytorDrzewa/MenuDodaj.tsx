import { useEffect, useRef, useState } from 'react';
import { type RodzajNowego } from '../../../dane/szablon';
import { t } from '../../../i18n';
import { PozycjeMenuDodaj } from '../PozycjeMenuDodaj';

/** Menu „+ Dodaj”: fokus na pierwszej pozycji, strzałki, Escape i Tab wracają na przycisk. */
export function MenuDodaj({
  rodzaje,
  dodaj,
  przycisk: wyglad,
}: {
  rodzaje: readonly RodzajNowego[];
  dodaj: (r: RodzajNowego) => void;
  /** Inny wygląd przycisku otwierającego (puste stany drzewa i podglądu) – to samo menu. */
  przycisk?: { tresc: React.ReactNode; className: string; etykieta?: string; testId: string };
}) {
  const [otwarte, ustawOtwarte] = useState(false);
  const przycisk = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!otwarte) return;
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const poza = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node) && e.target !== przycisk.current)
        ustawOtwarte(false);
    };
    window.addEventListener('pointerdown', poza);
    return () => window.removeEventListener('pointerdown', poza);
  }, [otwarte]);
  const klawisz = (e: React.KeyboardEvent) => {
    const pozycje = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const i = pozycje.indexOf(document.activeElement as HTMLElement);
    const cel =
      e.key === 'ArrowDown'
        ? pozycje[(i + 1) % pozycje.length]
        : e.key === 'ArrowUp'
          ? pozycje[(i - 1 + pozycje.length) % pozycje.length]
          : e.key === 'Home'
            ? pozycje[0]
            : e.key === 'End'
              ? pozycje.at(-1)
              : undefined;
    if (cel) {
      e.preventDefault();
      cel.focus();
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();
      ustawOtwarte(false);
      przycisk.current?.focus();
    }
  };
  return (
    <div className={`menu-dodaj${wyglad ? ` ${wyglad.className}` : ''}`}>
      <button
        ref={przycisk}
        type="button"
        aria-haspopup="menu"
        aria-expanded={otwarte}
        {...(wyglad?.etykieta ? { 'aria-label': wyglad.etykieta } : {})}
        {...(wyglad ? { 'data-testid': wyglad.testId } : {})}
        onClick={() => ustawOtwarte((x) => !x)}
      >
        {wyglad ? wyglad.tresc : t('szablon.dodaj')}
      </button>
      {otwarte && (
        <div
          ref={menu}
          className="menu-typu"
          role="menu"
          aria-label={t('szablon.dodaj')}
          onKeyDown={klawisz}
        >
          <PozycjeMenuDodaj
            rodzaje={rodzaje}
            dodaj={(r) => {
              dodaj(r);
              ustawOtwarte(false);
            }}
          />
        </div>
      )}
    </div>
  );
}
