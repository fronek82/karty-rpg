import { t } from '../../../i18n';
import { useStrazWyjscia } from '../../zapisReczny';
import type { UstawieniaEdytoraDrzewa, ZakladkaPrawa } from './typy';

/** Pasek nad podglądem: menu „Szablon ▾” i przełącznik Przód | Tył. */
export function PasekZakladek(p: {
  u: UstawieniaEdytoraDrzewa;
  stronaAktywna: 'przod' | 'tyl';
  menuSzablonRef: React.RefObject<HTMLDivElement | null>;
  przyciskAi: React.RefObject<HTMLButtonElement | null>;
  menuSzablonOtwarte: boolean;
  ustawMenuSzablonOtwarte: React.Dispatch<React.SetStateAction<boolean>>;
  eksportujPlik: () => void;
  plikImportu: React.RefObject<HTMLInputElement | null>;
  ustawOknoAi: (v: boolean) => void;
  ustawPrawyPanelOtwarty: React.Dispatch<React.SetStateAction<boolean>>;
  ustawPrawaZakladka: (z: ZakladkaPrawa) => void;
  maRewers: boolean;
  adresPrzod: string;
  adresTyl: string | undefined;
  sprawdzWyjscie: ReturnType<typeof useStrazWyjscia>['sprawdzWyjscie'];
}) {
  const {
    u,
    stronaAktywna,
    menuSzablonRef,
    przyciskAi,
    menuSzablonOtwarte,
    ustawMenuSzablonOtwarte,
    eksportujPlik,
    plikImportu,
    ustawOknoAi,
    ustawPrawyPanelOtwarty,
    ustawPrawaZakladka,
    maRewers,
    adresPrzod,
    adresTyl,
    sprawdzWyjscie,
  } = p;
  return (
    <div className="edytor-ui2-zakladki" role="toolbar" aria-label={t('edytor.menuSzablon')}>
      {u.trybBiblioteki ? (
        <div className="edytor-ui2-strony-info">
          <span className="edytor-ui2-strona-aktywna-etykieta">
            {stronaAktywna === 'tyl' ? t('edytor.tyl') : t('edytor.przod')}
          </span>
        </div>
      ) : null}
      <div className="edytor-ui2-menu-opakowanie" ref={menuSzablonRef}>
        <button
          ref={przyciskAi}
          type="button"
          className="edytor-ui2-szablon-menu-btn"
          data-testid="menu-szablon-przycisk"
          aria-haspopup="menu"
          aria-expanded={menuSzablonOtwarte}
          onClick={() => ustawMenuSzablonOtwarte((v) => !v)}
        >
          {t('edytor.menuSzablon')}
        </button>
        {menuSzablonOtwarte && (
          <div
            role="menu"
            className="edytor-ui2-menu-popup"
            data-testid="menu-szablon"
            aria-label={t('edytor.menuSzablon')}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                ustawMenuSzablonOtwarte(false);
                u.duplikuj();
              }}
            >
              {t('edytor.menuSzablon.duplikuj')}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                ustawMenuSzablonOtwarte(false);
                eksportujPlik();
              }}
            >
              {t('edytor.menuSzablon.eksport')}
            </button>
            {u.plikSzablonu.importuj && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  ustawMenuSzablonOtwarte(false);
                  plikImportu.current?.click();
                }}
              >
                {t('edytor.menuSzablon.importNowy')}
              </button>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                ustawMenuSzablonOtwarte(false);
                ustawOknoAi(true);
              }}
            >
              {t('edytor.menuSzablon.ai')}
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                ustawMenuSzablonOtwarte(false);
                ustawPrawyPanelOtwarty(true);
                ustawPrawaZakladka('karta');
              }}
            >
              {t('edytor.menuSzablon.rozmiar')}
            </button>
            {u.trybBiblioteki?.onUsun && (
              <button
                type="button"
                role="menuitem"
                className="edytor-ui2-menu-usun"
                onClick={() => {
                  ustawMenuSzablonOtwarte(false);
                  u.trybBiblioteki?.onUsun?.();
                }}
              >
                {t('edytor.menuSzablon.usun')}
              </button>
            )}
          </div>
        )}
      </div>
      {!u.trybBiblioteki && maRewers && adresTyl && (
        <div className="edytor-ui2-strony" role="tablist" aria-label={t('edytor.stronaKarty')}>
          <a
            role="tab"
            aria-selected={stronaAktywna === 'przod'}
            href={adresPrzod}
            className="edytor-ui2-strona-btn"
            onClick={(e) => sprawdzWyjscie(e, adresPrzod)}
          >
            {t('edytor.przod')}
          </a>
          <a
            role="tab"
            aria-selected={stronaAktywna === 'tyl'}
            href={adresTyl}
            className="edytor-ui2-strona-btn"
            onClick={(e) => sprawdzWyjscie(e, adresTyl)}
          >
            {t('edytor.tyl')}
          </a>
        </div>
      )}
    </div>
  );
}
