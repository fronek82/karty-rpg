import { t } from '../../../i18n';
import type { Projekt } from '../../../model/projekt';
import { MenuWidoku } from './MenuWidoku';
import type { WpisKarty } from './pamiec';
import type { PoleSortowania } from './porzadekKart';
import type { KierunekSortowania, StronaKart, WidokKart } from './typy';

/** Pasek nad kartami: widok, strona, szukanie, filtr szablonu, filtr problemów, menu Widok i „Zaznacz wszystkie”. */
export function PasekFiltrow(p: {
  widok: WidokKart;
  ustawWidok: (w: WidokKart) => void;
  strona: StronaKart;
  ustawStrona: (s: StronaKart) => void;
  wielkoscKafelkow: number;
  ustawWielkoscKafelkow: (n: number) => void;
  szukaj: string;
  ustawSzukaj: (v: string) => void;
  liczbaProblemow: number;
  tylkoProblemy: boolean;
  ustawTylkoProblemy: (v: boolean) => void;
  polaSortowania: readonly PoleSortowania[];
  poleSortowania: string;
  ustawPoleSortowania: (v: string) => void;
  kierunekSortowania: KierunekSortowania;
  ustawKierunekSortowania: (k: KierunekSortowania) => void;
  poleGrupowania: string;
  ustawPoleGrupowania: (v: string) => void;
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
    liczbaProblemow,
    tylkoProblemy,
    ustawTylkoProblemy,
    polaSortowania,
    poleSortowania,
    ustawPoleSortowania,
    kierunekSortowania,
    ustawKierunekSortowania,
    poleGrupowania,
    ustawPoleGrupowania,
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

      <input
        type="search"
        className="karty-ui2-szukaj"
        aria-label={t('karty.szukaj')}
        placeholder={t('karty.szukaj')}
        value={szukaj}
        onChange={(e) => ustawSzukaj(e.target.value)}
      />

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

      {(liczbaProblemow > 0 || tylkoProblemy) && (
        <button
          type="button"
          className="karty-ui2-seg karty-ui2-problemy-btn"
          aria-pressed={tylkoProblemy}
          aria-label={`${t('karty.pokazTylkoProblemy')} (${liczbaProblemow})`}
          title={t('karty.pokazTylkoProblemy')}
          onClick={() => ustawTylkoProblemy(!tylkoProblemy)}
        >
          <span className="karty-ui2-problemy-ikona" aria-hidden="true">
            ⚠
          </span>
          <span>{liczbaProblemow}</span>
        </button>
      )}

      <MenuWidoku
        widok={widok}
        wielkoscKafelkow={wielkoscKafelkow}
        ustawWielkoscKafelkow={ustawWielkoscKafelkow}
        polaSortowania={polaSortowania}
        poleSortowania={poleSortowania}
        ustawPoleSortowania={ustawPoleSortowania}
        kierunekSortowania={kierunekSortowania}
        ustawKierunekSortowania={ustawKierunekSortowania}
        poleGrupowania={poleGrupowania}
        ustawPoleGrupowania={ustawPoleGrupowania}
        tylkoProblemy={tylkoProblemy}
        odswiezKolejnosc={odswiezKolejnosc}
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
    </div>
  );
}
