import { useEffect, useId, useRef, useState } from 'react';
import { t } from '../../../i18n';
import {
  czyWidokDomyslny,
  DOMYSLNE_USTAWIENIA_WIDOKU_KART,
  WIELKOSC_KAFELKA_DOMYSLNA,
  WIELKOSC_KAFELKA_KROK,
  WIELKOSC_KAFELKA_MAKS,
  WIELKOSC_KAFELKA_MIN,
} from './pamiec';
import type { PoleSortowania } from './porzadekKart';
import type { KierunekSortowania, WidokKart } from './typy';

/** Rozwijany panel „Widok ▾” na pasku narzędzi: wielkość kafelków, sortowanie, grupowanie i reset. */
export function MenuWidoku(p: {
  widok: WidokKart;
  wielkoscKafelkow: number;
  ustawWielkoscKafelkow: (n: number) => void;
  polaSortowania: readonly PoleSortowania[];
  poleSortowania: string;
  ustawPoleSortowania: (v: string) => void;
  kierunekSortowania: KierunekSortowania;
  ustawKierunekSortowania: (k: KierunekSortowania) => void;
  poleGrupowania: string;
  ustawPoleGrupowania: (v: string) => void;
  tylkoProblemy: boolean;
  odswiezKolejnosc: () => void;
}) {
  const {
    widok,
    wielkoscKafelkow,
    ustawWielkoscKafelkow,
    polaSortowania,
    poleSortowania,
    ustawPoleSortowania,
    kierunekSortowania,
    ustawKierunekSortowania,
    poleGrupowania,
    ustawPoleGrupowania,
    tylkoProblemy,
    odswiezKolejnosc,
  } = p;

  const [otwarte, ustawOtwarte] = useState(false);
  const opakowanie = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const przycisk = useRef<HTMLButtonElement>(null);
  const idPanelu = useId();
  const idWielkosc = useId();
  const idSortuj = useId();
  const idGrupuj = useId();

  useEffect(() => {
    if (!otwarte) return;
    panel.current
      ?.querySelector<HTMLElement>(
        'input:not(:disabled), select:not(:disabled), button:not(:disabled)',
      )
      ?.focus();
    const klikPoza = (e: Event) => {
      if (opakowanie.current && !opakowanie.current.contains(e.target as Node)) {
        ustawOtwarte(false);
      }
    };
    document.addEventListener('pointerdown', klikPoza);
    return () => {
      document.removeEventListener('pointerdown', klikPoza);
    };
  }, [otwarte]);

  const domyslny = czyWidokDomyslny(
    { pole: poleSortowania, kierunek: kierunekSortowania, grupuj: poleGrupowania },
    wielkoscKafelkow,
  );
  const etykietaPrzycisku = domyslny
    ? t('karty.widokMenu')
    : `${t('karty.widokMenu')} ${t('karty.widokZmieniony')}`;
  const aktywneZamrozenie = Boolean(poleSortowania || poleGrupowania || tylkoProblemy);

  return (
    <div
      className="karty-ui2-menu-widoku"
      ref={opakowanie}
      onKeyDown={(e) => {
        if (otwarte && e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          ustawOtwarte(false);
          przycisk.current?.focus();
        }
      }}
    >
      <button
        ref={przycisk}
        type="button"
        className="karty-ui2-seg karty-ui2-widok-btn"
        aria-haspopup="dialog"
        aria-expanded={otwarte}
        aria-controls={otwarte ? idPanelu : undefined}
        aria-label={etykietaPrzycisku}
        onClick={() => ustawOtwarte((x) => !x)}
      >
        {!domyslny && (
          <span
            className="karty-ui2-widok-kropka"
            aria-hidden="true"
            data-testid="widok-zmieniony-kropka"
          />
        )}
        <span>{t('karty.widokMenu')}</span>
        <span aria-hidden="true">▾</span>
      </button>

      {otwarte && (
        <div
          ref={panel}
          id={idPanelu}
          className="karty-ui2-menu-widoku-panel"
          role="dialog"
          aria-label={t('karty.widokMenu')}
        >
          {widok === 'podglad' && (
            <div className="karty-ui2-menu-widoku-sekcja">
              <div className="karty-ui2-menu-widoku-naglowek">
                <label htmlFor={idWielkosc}>{t('karty.wielkoscKafelkow')}</label>
                <span className="karty-ui2-menu-widoku-wartosc">
                  {t('karty.wielkoscKafelkowPx', { n: wielkoscKafelkow })}
                </span>
              </div>
              <input
                id={idWielkosc}
                type="range"
                className="karty-ui2-suwak"
                min={WIELKOSC_KAFELKA_MIN}
                max={WIELKOSC_KAFELKA_MAKS}
                step={WIELKOSC_KAFELKA_KROK}
                value={wielkoscKafelkow}
                onChange={(e) => ustawWielkoscKafelkow(Number(e.target.value))}
              />
            </div>
          )}

          <div className="karty-ui2-menu-widoku-sekcja">
            <label htmlFor={idSortuj}>{t('karty.sortujWedlug')}</label>
            <select
              id={idSortuj}
              className="karty-ui2-filtr"
              value={poleSortowania}
              onChange={(e) => ustawPoleSortowania(e.target.value)}
            >
              <option value="">{t('karty.kolejnoscProjektu')}</option>
              {polaSortowania.map((pole) => (
                <option key={pole.klucz} value={pole.klucz}>
                  {pole.nazwa}
                </option>
              ))}
            </select>
            <div
              className="karty-ui2-segmenty karty-ui2-menu-widoku-kierunek"
              role="group"
              aria-label={t('karty.kierunekSortowania')}
            >
              <button
                type="button"
                className="karty-ui2-seg"
                disabled={!poleSortowania}
                aria-pressed={kierunekSortowania === 'rosnaco'}
                onClick={() => ustawKierunekSortowania('rosnaco')}
              >
                {t('karty.rosnaco')}
              </button>
              <button
                type="button"
                className="karty-ui2-seg"
                disabled={!poleSortowania}
                aria-pressed={kierunekSortowania === 'malejaco'}
                onClick={() => ustawKierunekSortowania('malejaco')}
              >
                {t('karty.malejaco')}
              </button>
            </div>
          </div>

          <div
            className="karty-ui2-menu-widoku-sekcja"
            title={widok === 'tabela' ? t('karty.grupowanieTylkoPodglad') : undefined}
          >
            <label htmlFor={idGrupuj}>{t('karty.grupujWedlug')}</label>
            <select
              id={idGrupuj}
              className="karty-ui2-filtr"
              value={poleGrupowania}
              disabled={widok === 'tabela'}
              onChange={(e) => ustawPoleGrupowania(e.target.value)}
            >
              <option value="">{t('karty.bezGrupowania')}</option>
              {polaSortowania.map((pole) => (
                <option key={pole.klucz} value={pole.klucz}>
                  {pole.nazwa}
                </option>
              ))}
            </select>
          </div>

          <div className="karty-ui2-menu-widoku-akcje">
            {aktywneZamrozenie && (
              <button
                type="button"
                className="karty-ui2-menu-widoku-akcja"
                data-testid="odswiez-kolejnosc"
                onClick={odswiezKolejnosc}
              >
                {t('karty.odswiezKolejnosc')}
              </button>
            )}
            <button
              type="button"
              className="karty-ui2-menu-widoku-akcja"
              disabled={domyslny}
              onClick={() => {
                ustawPoleSortowania(DOMYSLNE_USTAWIENIA_WIDOKU_KART.pole);
                ustawKierunekSortowania(DOMYSLNE_USTAWIENIA_WIDOKU_KART.kierunek);
                ustawPoleGrupowania(DOMYSLNE_USTAWIENIA_WIDOKU_KART.grupuj);
                ustawWielkoscKafelkow(WIELKOSC_KAFELKA_DOMYSLNA);
              }}
            >
              {t('karty.przywrocDomyslne')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
