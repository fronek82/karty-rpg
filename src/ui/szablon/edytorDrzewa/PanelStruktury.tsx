import { doPoprzedniegoKontenera, przesunWezel, wyzej } from '../../../dane/szablon';
import { t } from '../../../i18n';
import { type Szablon, type Wezel } from '../../../model/szablon';
import { DrzewoSzablonu } from '../DrzewoSzablonu';
import { elementyPozaKarta } from '../../../dane/zgodnosc';
import { WYSOKOSC_STRUKTURY_MAX, WYSOKOSC_STRUKTURY_MIN } from './hooki';
import type { UstawieniaEdytoraDrzewa } from './typy';

/** Struktura: granica zmiany wysokości, akcje na zaznaczeniu i drzewo elementów. */
export function PanelStruktury(p: {
  u: UstawieniaEdytoraDrzewa;
  szablon: Szablon;
  strukturaOtwarta: boolean;
  ustawStrukturaOtwarta: React.Dispatch<React.SetStateAction<boolean>>;
  wysokoscStruktury: number;
  ustawWysokoscStruktury: (h: number) => void;
  gestGranicyRef: React.RefObject<{ startY: number; startH: number } | undefined>;
  zakonczGestGranicy: () => void;
  moznaWyzej: boolean;
  moznaNizej: boolean;
  moznaDoKontenera: boolean;
  moznaWyjac: boolean;
  moznaOpakowac: boolean;
  ruch: (f: (s: Szablon, x: string) => Szablon) => void;
  jeden: Wezel | undefined;
  korzenZazn: boolean;
  duplikuj: () => void;
  usun: () => void;
  aktywne: string[];
  menuStrukturaRef: React.RefObject<HTMLDivElement | null>;
  menuStrukturaOtwarte: boolean;
  ustawMenuStrukturaOtwarte: React.Dispatch<React.SetStateAction<boolean>>;
  opakujW: (typ: 'wiersz' | 'kolumna' | 'warstwy') => void;
  drzewo: React.RefObject<HTMLDivElement | null>;
  wybierz: (x: string, dodajDo: boolean) => void;
  pozaKarta: ReturnType<typeof elementyPozaKarta> | undefined;
  pustaKarta: boolean;
}) {
  const {
    u,
    szablon,
    strukturaOtwarta,
    ustawStrukturaOtwarta,
    wysokoscStruktury,
    ustawWysokoscStruktury,
    gestGranicyRef,
    zakonczGestGranicy,
    moznaWyzej,
    moznaNizej,
    moznaDoKontenera,
    moznaWyjac,
    moznaOpakowac,
    ruch,
    jeden,
    korzenZazn,
    duplikuj,
    usun,
    aktywne,
    menuStrukturaRef,
    menuStrukturaOtwarte,
    ustawMenuStrukturaOtwarte,
    opakujW,
    drzewo,
    wybierz,
    pozaKarta,
    pustaKarta,
  } = p;
  return (
    <>
      {strukturaOtwarta && (
        <div
          className="edytor-ui2-granica"
          role="separator"
          aria-orientation="horizontal"
          aria-label={t('edytor.zmienWysokoscStruktury')}
          data-testid="granica-struktury"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            gestGranicyRef.current = { startY: e.clientY, startH: wysokoscStruktury };
          }}
          onPointerMove={(e) => {
            if (!gestGranicyRef.current) return;
            const dy = gestGranicyRef.current.startY - e.clientY;
            const nowa = Math.max(
              WYSOKOSC_STRUKTURY_MIN,
              Math.min(WYSOKOSC_STRUKTURY_MAX, Math.round(gestGranicyRef.current.startH + dy)),
            );
            ustawWysokoscStruktury(nowa);
          }}
          onPointerUp={zakonczGestGranicy}
          // Przerwany gest (np. alert, utrata przechwycenia) też go kończy (audyt W16).
          onPointerCancel={zakonczGestGranicy}
          onLostPointerCapture={zakonczGestGranicy}
        >
          <span className="edytor-ui2-granica-uchwyt" aria-hidden="true" />
        </div>
      )}

      <aside
        className={`panel-drzewa edytor-ui2-struktura${strukturaOtwarta ? ' z-granica' : ''}`}
        aria-label={u.teksty.drzewo}
        style={strukturaOtwarta ? { height: `${wysokoscStruktury}px` } : undefined}
      >
        <div className="edytor-ui2-struktura-naglowek">
          <h2 className="edytor-ui2-struktura-tytul">
            <button
              type="button"
              className="edytor-ui2-struktura-przelacz"
              aria-expanded={strukturaOtwarta}
              data-testid="przelacz-strukture"
              onClick={() => ustawStrukturaOtwarta((v) => !v)}
            >
              <span aria-hidden="true">{strukturaOtwarta ? '▾' : '▸'}</span>
              <span>{u.teksty.drzewo}</span>
            </button>
          </h2>
          <div className="edytor-ui2-struktura-akcje" data-testid="struktura-akcje">
            <button
              type="button"
              className="edytor-ui2-struktura-ikona ui2-z-dymkiem"
              aria-label={t('szablon.wyzej')}
              disabled={!moznaWyzej}
              onClick={() => ruch((s, x) => przesunWezel(s, x, -1))}
            >
              <span aria-hidden="true">↑</span>
              <span className="ui2-dymek ui2-dymek-lewo" aria-hidden="true">
                {t('szablon.wyzej')}
              </span>
            </button>
            <button
              type="button"
              className="edytor-ui2-struktura-ikona ui2-z-dymkiem"
              aria-label={t('szablon.nizej')}
              disabled={!moznaNizej}
              onClick={() => ruch((s, x) => przesunWezel(s, x, 1))}
            >
              <span aria-hidden="true">↓</span>
              <span className="ui2-dymek ui2-dymek-lewo" aria-hidden="true">
                {t('szablon.nizej')}
              </span>
            </button>
            <button
              type="button"
              className="edytor-ui2-struktura-ikona ui2-z-dymkiem"
              aria-label={t('kartka.duplikuj')}
              disabled={!jeden || korzenZazn}
              onClick={duplikuj}
            >
              <span aria-hidden="true">⧉</span>
              <span className="ui2-dymek ui2-dymek-lewo" aria-hidden="true">
                {t('kartka.duplikuj')}
              </span>
            </button>
            <button
              type="button"
              className="edytor-ui2-struktura-ikona niebezpieczny ui2-z-dymkiem"
              aria-label={t('kartka.usun')}
              disabled={aktywne.length === 0 || aktywne.includes(szablon.korzen.id)}
              onClick={usun}
            >
              <span aria-hidden="true">✕</span>
              <span className="ui2-dymek ui2-dymek-lewo" aria-hidden="true">
                {t('kartka.usun')}
              </span>
            </button>
            <div className="edytor-ui2-menu-opakowanie" ref={menuStrukturaRef}>
              <button
                type="button"
                className="edytor-ui2-struktura-ikona ui2-z-dymkiem"
                aria-label={t('edytor.struktura.wiecej')}
                aria-haspopup="menu"
                aria-expanded={menuStrukturaOtwarte}
                onClick={() => ustawMenuStrukturaOtwarte((v) => !v)}
              >
                <span aria-hidden="true">⋯</span>
                <span className="ui2-dymek ui2-dymek-lewo" aria-hidden="true">
                  {t('edytor.struktura.wiecej')}
                </span>
              </button>
              {menuStrukturaOtwarte && (
                <div
                  role="menu"
                  className="edytor-ui2-menu-popup edytor-ui2-menu-gora-prawo"
                  data-testid="menu-struktura-wiecej"
                  aria-label={t('edytor.struktura.wiecej')}
                >
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!moznaDoKontenera}
                    onClick={() => {
                      ustawMenuStrukturaOtwarte(false);
                      ruch(doPoprzedniegoKontenera);
                    }}
                  >
                    {t('szablon.doKontenera')}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!moznaWyjac}
                    onClick={() => {
                      ustawMenuStrukturaOtwarte(false);
                      ruch(wyzej);
                    }}
                  >
                    {t('szablon.wyjmij')}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!moznaOpakowac}
                    onClick={() => {
                      ustawMenuStrukturaOtwarte(false);
                      opakujW('wiersz');
                    }}
                  >
                    {t('szablon.opakujWiersz')}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!moznaOpakowac}
                    onClick={() => {
                      ustawMenuStrukturaOtwarte(false);
                      opakujW('kolumna');
                    }}
                  >
                    {t('szablon.opakujKolumne')}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!moznaOpakowac}
                    onClick={() => {
                      ustawMenuStrukturaOtwarte(false);
                      opakujW('warstwy');
                    }}
                  >
                    {t('edytor.struktura.opakujWarstwy')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        {strukturaOtwarta && (
          <div className="edytor-ui2-struktura-cialo">
            <div ref={drzewo}>
              <DrzewoSzablonu
                korzen={szablon.korzen}
                zaznaczone={aktywne}
                wybierz={wybierz}
                pozaKarta={pozaKarta}
              />
            </div>
            {pustaKarta && (
              <div className="pusta-lista-drzewa" data-testid="pusty-stan-drzewa">
                <p className="podpis">{t('szablon.brakElementow')}</p>
              </div>
            )}
          </div>
        )}
      </aside>
    </>
  );
}
