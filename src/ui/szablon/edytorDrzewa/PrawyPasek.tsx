import { t } from '../../../i18n';
import { IkonaKreskowa } from '../../ui2/Ikony';
import type { ZakladkaPrawa } from './typy';

/** Prawy pasek ikon przełączający zakładki prawego panelu. */
export function PrawyPasek(p: {
  prawyPanelOtwarty: boolean;
  ustawPrawyPanelOtwarty: React.Dispatch<React.SetStateAction<boolean>>;
  prawaZakladka: ZakladkaPrawa;
  ustawPrawaZakladka: (z: ZakladkaPrawa) => void;
}) {
  const { prawyPanelOtwarty, ustawPrawyPanelOtwarty, prawaZakladka, ustawPrawaZakladka } = p;
  return (
    <div
      className="edytor-ui2-prawy-pasek"
      role="toolbar"
      aria-orientation="vertical"
      aria-label={t('edytor.przelaczPanel')}
    >
      <button
        type="button"
        className="edytor-ui2-prawy-btn ui2-z-dymkiem"
        aria-label={t('edytor.zakladka.element')}
        aria-pressed={prawyPanelOtwarty && prawaZakladka === 'element'}
        onClick={() => {
          ustawPrawyPanelOtwarty(true);
          ustawPrawaZakladka('element');
        }}
      >
        <IkonaKreskowa sciezka="M4 6h16M4 12h16M4 18h10" rozmiar={20} />
        <span className="ui2-dymek ui2-dymek-lewo" aria-hidden="true">
          {t('edytor.zakladka.element')}
        </span>
      </button>
      <button
        type="button"
        className="edytor-ui2-prawy-btn ui2-z-dymkiem"
        aria-label={t('edytor.zakladka.karta')}
        aria-pressed={prawyPanelOtwarty && prawaZakladka === 'karta'}
        onClick={() => {
          ustawPrawyPanelOtwarty(true);
          ustawPrawaZakladka('karta');
        }}
      >
        <IkonaKreskowa
          sciezka="M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"
          rozmiar={20}
        />
        <span className="ui2-dymek ui2-dymek-lewo" aria-hidden="true">
          {t('edytor.zakladka.karta')}
        </span>
      </button>
      <button
        type="button"
        className="edytor-ui2-prawy-btn ui2-z-dymkiem"
        aria-label={t('edytor.zakladka.style')}
        aria-pressed={prawyPanelOtwarty && prawaZakladka === 'style'}
        onClick={() => {
          ustawPrawyPanelOtwarty(true);
          ustawPrawaZakladka('style');
        }}
      >
        <IkonaKreskowa
          sciezka="M12 2a10 10 0 1 0 10 10c0-1.5-1.2-2.5-2.5-2.5H17a2 2 0 0 1-2-2V5.5A3.5 3.5 0 0 0 12 2zM7.5 11.5h.01M10.5 7.5h.01M15.5 15.5h.01"
          rozmiar={20}
        />
        <span className="ui2-dymek ui2-dymek-lewo" aria-hidden="true">
          {t('edytor.zakladka.style')}
        </span>
      </button>
      <button
        type="button"
        className="edytor-ui2-prawy-btn ui2-z-dymkiem"
        aria-label={t('edytor.zakladka.biblioteka')}
        aria-pressed={prawyPanelOtwarty && prawaZakladka === 'biblioteka'}
        onClick={() => {
          ustawPrawyPanelOtwarty(true);
          ustawPrawaZakladka('biblioteka');
        }}
      >
        <IkonaKreskowa
          sciezka="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"
          rozmiar={20}
        />
        <span className="ui2-dymek ui2-dymek-lewo" aria-hidden="true">
          {t('edytor.zakladka.biblioteka')}
        </span>
      </button>
      <button
        type="button"
        className="edytor-ui2-prawy-btn edytor-ui2-prawy-zwin ui2-z-dymkiem"
        aria-label={t('edytor.przelaczPanel')}
        aria-expanded={prawyPanelOtwarty}
        onClick={() => ustawPrawyPanelOtwarty((v) => !v)}
      >
        <span aria-hidden="true">{prawyPanelOtwarty ? '»' : '«'}</span>
        <span className="ui2-dymek ui2-dymek-lewo" aria-hidden="true">
          {t('edytor.przelaczPanel')}
        </span>
      </button>
    </div>
  );
}
