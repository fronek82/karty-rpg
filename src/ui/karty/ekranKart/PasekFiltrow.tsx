import { t } from '../../../i18n';
import type { Projekt } from '../../../model/projekt';
import {
  WIELKOSC_KAFELKA_KROK,
  WIELKOSC_KAFELKA_MAKS,
  WIELKOSC_KAFELKA_MIN,
  type WpisKarty,
} from './pamiec';
import type { KierunekSortowania, PoleSortowania } from './porzadekKart';
import type { StronaKart, WidokKart } from './typy';

/** Pasek nad kartami: widok, strona, wielkość kafelków, filtry, sortowanie i „Zaznacz wszystkie”. */
export function PasekFiltrow(p: {
  widok: WidokKart;
  ustawWidok: (w: WidokKart) => void;
  strona: StronaKart;
  ustawStrona: (s: StronaKart) => void;
  wielkoscKafelkow: number;
  ustawWielkoscKafelkow: (n: number) => void;
  szukaj: string;
  ustawSzukaj: (v: string) => void;
  tylkoProblemy: boolean;
  ustawTylkoProblemy: (v: boolean) => void;
  polaSortowania: readonly PoleSortowania[];
  poleSortowania: string;
  ustawPoleSortowania: (v: string) => void;
  kierunekSortowania: KierunekSortowania;
  ustawKierunekSortowania: (k: KierunekSortowania) => void;
  odswiezKolejnosc: () => void;
  widoczneWpisy: WpisKarty[];
  zaznaczWszystkie: () => void;
  projekt: Projekt;
  filtrSzablonu: string;
  ustawFiltrSzablonu: (v: string) => void;
}) {
  const {
    widok,
    ustawWidok,
    strona,
    ustawStrona,
    wielkoscKafelkow,
    ustawWielkoscKafelkow,
    szukaj,
    ustawSzukaj,
    tylkoProblemy,
    ustawTylkoProblemy,
    polaSortowania,
    poleSortowania,
    ustawPoleSortowania,
    kierunekSortowania,
    ustawKierunekSortowania,
    odswiezKolejnosc,
    widoczneWpisy,
    zaznaczWszystkie,
    projekt,
    filtrSzablonu,
    ustawFiltrSzablonu,
  } = p;
  return (
    <div className="karty-ui2-pasek">
      <div className="karty-ui2-segmenty" role="tablist" aria-label={t('karty.widok')}>
        <button
          type="button"
          role="tab"
          className="karty-ui2-seg"
          aria-selected={widok === 'podglad'}
          onClick={() => ustawWidok('podglad')}
        >
          {t('karty.widokPodglad')}
        </button>
        <button
          type="button"
          role="tab"
          className="karty-ui2-seg"
          aria-selected={widok === 'tabela'}
          onClick={() => ustawWidok('tabela')}
        >
          {t('karty.widokTabela')}
        </button>
      </div>

      <div className="karty-ui2-segmenty" role="tablist" aria-label={t('karty.strona')}>
        <button
          type="button"
          role="tab"
          className="karty-ui2-seg"
          aria-selected={strona === 'przod'}
          onClick={() => ustawStrona('przod')}
        >
          {t('karty.stronaPrzod')}
        </button>
        <button
          type="button"
          role="tab"
          className="karty-ui2-seg"
          aria-selected={strona === 'tyl'}
          onClick={() => ustawStrona('tyl')}
        >
          {t('karty.stronaTyl')}
        </button>
        <button
          type="button"
          role="tab"
          className="karty-ui2-seg"
          aria-selected={strona === 'obie'}
          onClick={() => ustawStrona('obie')}
        >
          {t('karty.stronaObie')}
        </button>
      </div>

      {widok === 'podglad' && (
        <input
          type="range"
          className="karty-ui2-suwak"
          min={WIELKOSC_KAFELKA_MIN}
          max={WIELKOSC_KAFELKA_MAKS}
          step={WIELKOSC_KAFELKA_KROK}
          value={wielkoscKafelkow}
          aria-label={t('karty.wielkoscKafelkow')}
          title={t('karty.wielkoscKafelkow')}
          onChange={(e) => ustawWielkoscKafelkow(Number(e.target.value))}
        />
      )}

      <label className="karty-ui2-filtr-problemy">
        <input
          type="checkbox"
          checked={tylkoProblemy}
          onChange={(e) => ustawTylkoProblemy(e.target.checked)}
        />
        <span>{t('karty.tylkoProblemy')}</span>
      </label>

      {polaSortowania.length > 0 && (
        <div className="karty-ui2-sort">
          <select
            className="karty-ui2-filtr"
            aria-label={t('karty.sortujWg')}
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
          <button
            type="button"
            className="karty-ui2-sort-kierunek"
            disabled={!poleSortowania}
            aria-label={
              kierunekSortowania === 'rosnaco'
                ? t('karty.sortujMalejaco')
                : t('karty.sortujRosnaco')
            }
            title={
              kierunekSortowania === 'rosnaco'
                ? t('karty.sortujRosnaco')
                : t('karty.sortujMalejaco')
            }
            onClick={() =>
              ustawKierunekSortowania(kierunekSortowania === 'rosnaco' ? 'malejaco' : 'rosnaco')
            }
          >
            {kierunekSortowania === 'rosnaco' ? '↑' : '↓'}
          </button>
          {poleSortowania && (
            <button
              type="button"
              className="karty-ui2-sort-kierunek"
              aria-label={t('karty.odswiezKolejnosc')}
              title={t('karty.odswiezKolejnosc')}
              data-testid="odswiez-kolejnosc"
              onClick={odswiezKolejnosc}
            >
              ↻
            </button>
          )}
        </div>
      )}

      <input
        type="search"
        className="karty-ui2-szukaj"
        aria-label={t('karty.szukaj')}
        placeholder={t('karty.szukaj')}
        value={szukaj}
        onChange={(e) => ustawSzukaj(e.target.value)}
      />

      <button
        type="button"
        className="karty-ui2-zaznacz-wszystkie"
        disabled={widoczneWpisy.length === 0}
        onClick={zaznaczWszystkie}
        title={t('karty.zaznaczWszystkieSkrot')}
      >
        {t('lista.zaznaczWszystkie')}
      </button>

      {projekt.szablony.length > 1 && (
        <select
          className="karty-ui2-filtr"
          aria-label={t('karty.wszystkieSzablony')}
          value={filtrSzablonu}
          onChange={(e) => ustawFiltrSzablonu(e.target.value)}
        >
          <option value="">{t('karty.wszystkieSzablony')}</option>
          {projekt.szablony.map((sz) => (
            <option key={sz.id} value={sz.id}>
              {sz.nazwa}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
