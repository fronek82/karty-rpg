import { t } from '../../../i18n';
import type { Projekt } from '../../../model/projekt';
import type { StronaKart, WidokKart } from './typy';
import { type WpisKarty } from './pamiec';

/** Pasek nad kartami: widok, strona, wyszukiwanie, „Zaznacz wszystkie” i filtr szablonu. */
export function PasekFiltrow(p: {
  widok: WidokKart;
  ustawWidok: (w: WidokKart) => void;
  strona: StronaKart;
  ustawStrona: (s: StronaKart) => void;
  szukaj: string;
  ustawSzukaj: (v: string) => void;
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
    szukaj,
    ustawSzukaj,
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
