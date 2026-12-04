import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { t } from '../../../i18n';
import { type Karta, type Rewers } from '../../../model/szablon';
import { type WyrenderowanaKarta } from '../../../silnik/karta';
import { JEZYK_PISOWNI, type WpisKarty } from './pamiec';
import { grupyWpisow, problemyKarty } from './porzadekKart';
import type { OperacjeKart, StronaKart, WidokKart } from './typy';

/** Lista kart: siatka kafelków z podglądem albo tabela danych. */
export function ListaKart(p: {
  widok: WidokKart;
  strona: StronaKart;
  wielkoscKafelkow: number;
  poleGrupowania: string;
  widoczneWpisy: WpisKarty[];
  wszystkieWpisy: WpisKarty[];
  aktywneIds: string[];
  wybierzKarte: (id: string, e: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }) => void;
  otworzPodglad: (id: string) => void;
  svgPrzodu: (w: WpisKarty, sufiks: string) => string;
  svgTylu: (w: WpisKarty, sufiks: string) => string;
  renderPrzodu: (w: WpisKarty) => WyrenderowanaKarta | undefined;
  nadUpuszczaniem: boolean;
  tylSamodzielny: Rewers | undefined;
  otworzTylWMoichSzablonach: OperacjeKart['otworzTylWMoichSzablonach'];
  kolumnyTabeli: { klucz: string; nazwa: string; tekstowa: boolean }[];
  wielowierszowePoSzablonie: Map<string, Set<string>>;
  zmienPoleKarty: OperacjeKart['zmienPoleKarty'];
  zmienKopie: OperacjeKart['zmienKopie'];
  wartoscSelectTylu: (k: Karta) => string;
  zmienTylKarty: OperacjeKart['zmienTylKarty'];
  opcjeTylu: ReactNode;
  tylkoProblemy: boolean;
  wylaczTylkoProblemy: () => void;
  kolejnoscNieaktualna: boolean;
  odswiezKolejnosc: () => void;
}) {
  const {
    widok,
    strona,
    wielkoscKafelkow,
    poleGrupowania,
    widoczneWpisy,
    wszystkieWpisy,
    aktywneIds,
    wybierzKarte,
    otworzPodglad,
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
    tylkoProblemy,
    wylaczTylkoProblemy,
    kolejnoscNieaktualna,
    odswiezKolejnosc,
  } = p;

  const renderujKafelek = (w: WpisKarty) => {
    const wybrany = aktywneIds.includes(w.karta.id);
    const problemy = problemyKarty(w, renderPrzodu(w));
    const maOstrzezenie = problemy.length > 0;
    const opisOstrzezen = problemy.map((o) => o.tekst).join('\n');
    return (
      <div key={w.karta.id} className="karty-ui2-kafelek-opak">
        <button
          type="button"
          className={`karty-ui2-kafelek${wybrany ? ' wybrany' : ''}`}
          data-testid="kafelek-karty"
          data-karta-id={w.karta.id}
          aria-pressed={wybrany}
          onClick={(e) => wybierzKarte(w.karta.id, e)}
          onDoubleClick={() => otworzPodglad(w.karta.id)}
        >
          <div className="karty-ui2-kafelek-obrazy">
            {(strona === 'przod' || strona === 'obie') && (
              <div
                className="karty-ui2-svg-box"
                data-testid="podglad-przod"
                dangerouslySetInnerHTML={{ __html: svgPrzodu(w, 'g') }}
              />
            )}
            {(strona === 'tyl' || strona === 'obie') &&
              (w.rewers ? (
                <div
                  className="karty-ui2-svg-box"
                  data-testid="podglad-tyl"
                  dangerouslySetInnerHTML={{ __html: svgTylu(w, 'g') }}
                />
              ) : (
                <div className="karty-ui2-svg-box" data-testid="podglad-tyl">
                  <span className="karty-ui2-brak-tylu">{t('karty.brakTyluPodglad')}</span>
                </div>
              ))}
          </div>
          <div className="karty-ui2-kafelek-stopka">
            <span className="karty-ui2-kafelek-nazwa">{w.etykieta}</span>
            <span className="karty-ui2-kafelek-znaczniki">
              {maOstrzezenie && (
                <span
                  className="karty-ui2-rozmiar-ostrzezenie"
                  role="img"
                  aria-label={opisOstrzezen}
                  title={opisOstrzezen}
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
            </span>
          </div>
        </button>
        <button
          type="button"
          className="karty-ui2-kafelek-lupa"
          aria-label={t('karty.podglad.otworz', { nazwa: w.etykieta })}
          title={t('karty.podglad.otworzKrotko')}
          data-testid="kafelek-podglad"
          onClick={() => otworzPodglad(w.karta.id)}
        >
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
            <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
            <path
              d="M16.5 16.5L21 21"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    );
  };

  const pustyStanProblemow =
    tylkoProblemy && widoczneWpisy.length === 0 && wszystkieWpisy.length > 0;

  return (
    <>
      {kolejnoscNieaktualna && (
        <div
          className="karty-ui2-nieaktualna"
          role="status"
          data-testid="pasek-kolejnosc-nieaktualna"
        >
          <span>{t('karty.kolejnoscNieaktualna')}</span>
          <button type="button" className="karty-ui2-nieaktualna-btn" onClick={odswiezKolejnosc}>
            {t('karty.odswiez')}
          </button>
        </div>
      )}
      {pustyStanProblemow ? (
        <div className="karty-ui2-brak-problemow" data-testid="pusty-stan-problemow">
          <p>{t('karty.brakProblemow')}</p>
          <button type="button" className="karty-ui2-przycisk" onClick={wylaczTylkoProblemy}>
            {t('karty.pokazWszystkieKarty')}
          </button>
        </div>
      ) : widok === 'podglad' ? (
        <div
          className={`karty-ui2-siatka${strona === 'obie' ? ' obie' : ''}`}
          style={{ '--kafelek-szer': `${wielkoscKafelkow}px` } as CSSProperties}
        >
          {poleGrupowania
            ? grupyWpisow(widoczneWpisy, poleGrupowania).map((g, idx) => (
                <Fragment key={`${g.wartosc}-${idx}`}>
                  <h3 className="karty-ui2-naglowek-grupy">{g.wartosc || t('karty.grupaPuste')}</h3>
                  {g.wpisy.map(renderujKafelek)}
                </Fragment>
              ))
            : widoczneWpisy.map(renderujKafelek)}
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
                        ...(kol.tekstowa ? { spellCheck: true, lang: JEZYK_PISOWNI } : {}),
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
