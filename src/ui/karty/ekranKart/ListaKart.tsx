import { t } from '../../../i18n';
import { type Karta, type Rewers } from '../../../model/szablon';
import { type WyrenderowanaKarta } from '../../../silnik/karta';
import { przepelnionePoZmianie } from '../RozmiaryTekstu';
import type { OperacjeKart, StronaKart, WidokKart } from './typy';
import { type ReactNode } from 'react';
import { type WpisKarty } from './pamiec';

/** Lista kart: siatka kafelków z podglądem albo tabela danych. */
export function ListaKart(p: {
  widok: WidokKart;
  strona: StronaKart;
  widoczneWpisy: WpisKarty[];
  wszystkieWpisy: WpisKarty[];
  aktywneIds: string[];
  wybierzKarte: (id: string, e: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }) => void;
  svgPrzodu: (w: WpisKarty, sufiks: string) => string;
  svgTylu: (w: WpisKarty, sufiks: string) => string;
  renderPrzodu: (w: WpisKarty) => WyrenderowanaKarta | undefined;
  nadUpuszczaniem: boolean;
  tylSamodzielny: Rewers | undefined;
  otworzTylWMoichSzablonach: OperacjeKart['otworzTylWMoichSzablonach'];
  kolumnyTabeli: { klucz: string; nazwa: string }[];
  wielowierszowePoSzablonie: Map<string, Set<string>>;
  zmienPoleKarty: OperacjeKart['zmienPoleKarty'];
  zmienKopie: OperacjeKart['zmienKopie'];
  wartoscSelectTylu: (k: Karta) => string;
  zmienTylKarty: OperacjeKart['zmienTylKarty'];
  opcjeTylu: ReactNode;
}) {
  const {
    widok,
    strona,
    widoczneWpisy,
    wszystkieWpisy,
    aktywneIds,
    wybierzKarte,
    svgPrzodu,
    svgTylu,
    renderPrzodu,
    nadUpuszczaniem,
    tylSamodzielny,
    otworzTylWMoichSzablonach,
    kolumnyTabeli,
    wielowierszowePoSzablonie,
    zmienPoleKarty,
    zmienKopie,
    wartoscSelectTylu,
    zmienTylKarty,
    opcjeTylu,
  } = p;
  return (
    <>
      {widok === 'podglad' ? (
        <div className={`karty-ui2-siatka${strona === 'obie' ? ' obie' : ''}`}>
          {widoczneWpisy.map((w) => {
            const wybrany = aktywneIds.includes(w.karta.id);
            return (
              <button
                key={w.karta.id}
                type="button"
                className={`karty-ui2-kafelek${wybrany ? ' wybrany' : ''}`}
                data-testid="kafelek-karty"
                data-karta-id={w.karta.id}
                aria-pressed={wybrany}
                onClick={(e) => wybierzKarte(w.karta.id, e)}
              >
                <div className="karty-ui2-kafelek-obrazy">
                  {(strona === 'przod' || strona === 'obie') && (
                    <div
                      className="karty-ui2-svg-box"
                      data-testid="podglad-przod"
                      dangerouslySetInnerHTML={{ __html: svgPrzodu(w, 'g') }}
                    />
                  )}
                  {(strona === 'tyl' || strona === 'obie') && (
                    <div className="karty-ui2-svg-box" data-testid="podglad-tyl">
                      {w.rewers ? (
                        <div dangerouslySetInnerHTML={{ __html: svgTylu(w, 'g') }} />
                      ) : (
                        <span className="karty-ui2-brak-tylu">{t('karty.brakTyluPodglad')}</span>
                      )}
                    </div>
                  )}
                </div>
                <div className="karty-ui2-kafelek-stopka">
                  <span className="karty-ui2-kafelek-nazwa">{w.etykieta}</span>
                  {przepelnionePoZmianie(w.szablon, w.karta, renderPrzodu(w)?.polaTekstu) && (
                    <span
                      className="karty-ui2-rozmiar-ostrzezenie"
                      role="img"
                      aria-label={t('karty.rozmiar.nieMiesci')}
                      title={t('karty.rozmiar.nieMiesci')}
                      data-testid="kafelek-ostrzezenie"
                    >
                      ⚠
                    </span>
                  )}
                  {w.karta.ilosc !== 1 && (
                    <span className="karty-ui2-odznaka-kopii" data-testid="odznaka-kopii">
                      ×{w.karta.ilosc}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
          <div
            className={`karty-ui2-upusc${nadUpuszczaniem ? ' nad' : ''}`}
            data-testid="strefa-upuszczania-szablonu"
          >
            {wszystkieWpisy.length === 0 ? t('karty.brakKart') : t('karty.przeciagnijSzablon')}
            {tylSamodzielny && (
              <p data-testid="tyl-samodzielny">
                {t('karty.tylkoTyl', { nazwa: tylSamodzielny.nazwa })}{' '}
                <button
                  type="button"
                  className="karty-ui2-szablon-link"
                  data-testid="edytuj-tyl-samodzielny"
                  onClick={() => void otworzTylWMoichSzablonach(tylSamodzielny)}
                >
                  {t('karty.edytujTyl')}
                </button>
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="karty-ui2-tabela-opak">
          <table className="karty-ui2-tabela" data-testid="tabela-kart">
            <thead>
              <tr>
                <th>{t('karty.kolumnaNumer')}</th>
                <th>{t('karty.kolumnaSzablon')}</th>
                {kolumnyTabeli.map((kol) => (
                  <th key={kol.klucz}>{kol.nazwa}</th>
                ))}
                <th>{t('karty.kolumnaKopie')}</th>
                <th>{t('karty.kolumnaTyl')}</th>
              </tr>
            </thead>
            <tbody>
              {widoczneWpisy.map((w, idx) => {
                const wybrany = aktywneIds.includes(w.karta.id);
                return (
                  <tr
                    key={w.karta.id}
                    className={wybrany ? 'wybrany' : undefined}
                    onClick={(e) => wybierzKarte(w.karta.id, e)}
                  >
                    <td>{idx + 1}</td>
                    <td>{w.szablon?.nazwa ?? '—'}</td>
                    {kolumnyTabeli.map((kol) => {
                      const wspolne = {
                        className: 'karty-ui2-komorka-input',
                        'aria-label': `${w.etykieta} – ${kol.nazwa}`,
                        value: w.karta.dane[kol.klucz] ?? '',
                        onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                          zmienPoleKarty(w, kol.klucz, e.target.value),
                      };
                      const dluga = wielowierszowePoSzablonie
                        .get(w.karta.szablonId)
                        ?.has(kol.klucz);
                      return (
                        <td key={kol.klucz}>
                          {dluga ? (
                            <textarea rows={1} {...wspolne} />
                          ) : (
                            <input type="text" {...wspolne} />
                          )}
                        </td>
                      );
                    })}
                    <td>
                      <input
                        type="number"
                        min={0}
                        max={99}
                        className="karty-ui2-komorka-input"
                        aria-label={`${w.etykieta} – ${t('karty.kolumnaKopie')}`}
                        value={w.karta.ilosc}
                        onChange={(e) => zmienKopie(w, Number(e.target.value))}
                      />
                    </td>
                    <td>
                      <select
                        aria-label={`${w.etykieta} – ${t('karty.kolumnaTyl')}`}
                        value={wartoscSelectTylu(w.karta)}
                        onChange={(e) => zmienTylKarty(w, e.target.value)}
                      >
                        {opcjeTylu}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
