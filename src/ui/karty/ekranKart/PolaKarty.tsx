import { ustawDane, type KolumnaDanych } from '../../../dane/edycja';
import { poleKontynuacji } from '../../../silnik/kontynuacja';
import { t } from '../../../i18n';
import { normalizujOdmiane, type Karta, type PrzypisanieRewersu } from '../../../model/szablon';
import { type Ostrzezenie, type WyrenderowanaKarta } from '../../../silnik/karta';
import { SekcjaObrazu } from '../../kartka/SekcjaObrazu';
import { PoleWielowierszowe } from '../../PoleWielowierszowe';
import { tekstOstrzezenia } from '../../ostrzezenia';
import type { ProjektWEdycji } from '../../useProjekt';
import { obsluzWklejenieZPdf } from '../../wklejaniePdfUI';
import type { Projekt } from '../../../model/projekt';
import type { WpisSzablonu as WpisMoichSzablonow } from '../../../dane/bibliotekaSzablonow';
import type { useStrazWyjscia as UseStraz } from '../../zapisReczny';
import type { useRozmiaryTekstu as UseRozmiary } from '../RozmiaryTekstu';
import type { OperacjeKart } from './typy';
import { type ReactNode } from 'react';
import {
  JEZYK_PISOWNI,
  kolumnaTekstowa,
  poleObrazu,
  wielowierszowa,
  type WpisKarty,
} from './pamiec';

/** Pola zaznaczonej karty: podgląd, dane, rozmiar tekstu, kopie i tyły (albo lista przy wielu kartach). */
export function PolaKarty(p: {
  aktywnyWpis: WpisKarty | undefined;
  wybraneWpisy: WpisKarty[];
  edycja: ProjektWEdycji;
  projekt: Projekt;
  zmien: ProjektWEdycji['zmien'];
  kolumnyAktywnej: KolumnaDanych[];
  opcjeTylu: ReactNode;
  opcjeTyluZ: (etykietaDomyslnego: string | null) => ReactNode;
  ostrzezeniaDpi: Ostrzezenie[];
  otworzWMoichSzablonach: OperacjeKart['otworzWMoichSzablonach'];
  powrotKarty: string;
  renderPrzodu: (w: WpisKarty) => WyrenderowanaKarta | undefined;
  rozmiary: ReturnType<typeof UseRozmiary>;
  sprawdzWyjscie: ReturnType<typeof UseStraz>['sprawdzWyjscie'];
  svgPrzodu: (w: WpisKarty, sufiks: string) => string;
  svgTylu: (w: WpisKarty, sufiks: string) => string;
  utworzCiagDalszy: OperacjeKart['utworzCiagDalszy'];
  wartoscSelectTylu: (k: Karta) => string;
  wartoscTyluPoziomu: (x: { rewersId?: PrzypisanieRewersu }, pusty: string) => string;
  wpisyPoId: Map<string, WpisMoichSzablonow>;
  zmienKopie: OperacjeKart['zmienKopie'];
  zmienPoleKarty: OperacjeKart['zmienPoleKarty'];
  zmienTyl: OperacjeKart['zmienTyl'];
  zmienTylKarty: OperacjeKart['zmienTylKarty'];
}) {
  const {
    aktywnyWpis,
    wybraneWpisy,
    edycja,
    projekt,
    zmien,
    kolumnyAktywnej,
    opcjeTylu,
    opcjeTyluZ,
    ostrzezeniaDpi,
    otworzWMoichSzablonach,
    powrotKarty,
    renderPrzodu,
    rozmiary,
    sprawdzWyjscie,
    svgPrzodu,
    svgTylu,
    utworzCiagDalszy,
    wartoscSelectTylu,
    wartoscTyluPoziomu,
    wpisyPoId,
    zmienKopie,
    zmienPoleKarty,
    zmienTyl,
    zmienTylKarty,
  } = p;
  return (
    <>
      {aktywnyWpis ? (
        <>
          <div className="karty-ui2-podglad-pary">
            <div
              className="karty-ui2-svg-box karty-ui2-podglad-przod"
              dangerouslySetInnerHTML={{ __html: svgPrzodu(aktywnyWpis, 'p') }}
            />
            {aktywnyWpis.rewers && (
              <div
                className="karty-ui2-svg-box karty-ui2-podglad-tyl"
                dangerouslySetInnerHTML={{ __html: svgTylu(aktywnyWpis, 'p') }}
              />
            )}
          </div>

          {aktywnyWpis.szablon && (
            <p className="podpis">
              {t('karty.kolumnaSzablon')}: <strong>{aktywnyWpis.szablon.nazwa}</strong> ·{' '}
              {aktywnyWpis.szablon.zrodlo?.id && wpisyPoId.has(aktywnyWpis.szablon.zrodlo.id) ? (
                <a
                  href={`#/szablon/${encodeURIComponent(aktywnyWpis.szablon.zrodlo.id)}?powrot=${powrotKarty}`}
                  onClick={(e) =>
                    sprawdzWyjscie(
                      e,
                      `#/szablon/${encodeURIComponent(aktywnyWpis.szablon!.zrodlo!.id)}?powrot=${powrotKarty}`,
                    )
                  }
                >
                  {t('karty.edytujWMoichSzablonach')}
                </a>
              ) : (
                <button
                  type="button"
                  className="karty-ui2-szablon-link"
                  onClick={() => void otworzWMoichSzablonach(aktywnyWpis.szablon!)}
                >
                  {t('karty.edytujWMoichSzablonach')}
                </button>
              )}
            </p>
          )}

          {rozmiary.naglowek}
          {kolumnyAktywnej.map((kol) => {
            const pole =
              kol.typPola === 'obraz' ? poleObrazu(aktywnyWpis.szablon, kol.klucz) : undefined;
            if (pole) {
              return (
                <div key={kol.klucz}>
                  <SekcjaObrazu
                    edycja={edycja}
                    taliaId={aktywnyWpis.talia.id}
                    karty={[aktywnyWpis.karta]}
                    pole={pole}
                    etykieta={kol.nazwa}
                  />
                  {ostrzezeniaDpi
                    .filter((o) => o.pole === pole.id)
                    .map((o, i) => (
                      <p key={i} role="alert" className="uwaga">
                        {tekstOstrzezenia({ ...o, pole: kol.nazwa })}
                      </p>
                    ))}
                </div>
              );
            }
            if (kol.opcje) {
              // Przełącznik odmian: wybór z listy jak w dawnym Edytorze kart; wartość spoza
              // listy (np. literówka z CSV) też widać.
              const w = aktywnyWpis.karta.dane[kol.klucz] ?? '';
              const pasujaca = kol.opcje.find(
                (o) => normalizujOdmiane(o.wartosc) === normalizujOdmiane(w),
              );
              const spoza = w && !pasujaca ? w : undefined;
              return (
                <label key={kol.klucz} className="karty-ui2-pole">
                  <span>{kol.nazwa}</span>
                  <select
                    data-testid={`wybor-odmiany-${kol.klucz}`}
                    aria-label={kol.nazwa}
                    value={pasujaca?.wartosc ?? w}
                    onChange={(e) => zmienPoleKarty(aktywnyWpis, kol.klucz, e.target.value)}
                  >
                    <option value="">{t('odmiany.domyslnaKarty')}</option>
                    {kol.opcje.map((o) => (
                      <option key={o.wartosc} value={o.wartosc}>
                        {o.nazwa ? `${o.wartosc} – ${o.nazwa}` : o.wartosc}
                      </option>
                    ))}
                    {spoza && <option value={spoza}>{spoza}</option>}
                  </select>
                </label>
              );
            }
            const pisownia = kolumnaTekstowa(kol) ? { spellCheck: true, lang: JEZYK_PISOWNI } : {};
            const wspolne = {
              value: aktywnyWpis.karta.dane[kol.klucz] ?? '',
              ...pisownia,
              onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                zmienPoleKarty(aktywnyWpis, kol.klucz, e.target.value),
            };
            return (
              <div key={kol.klucz} className="karty-ui2-pole-z-rozmiarem">
                <label className="karty-ui2-pole">
                  <span>{kol.nazwa}</span>
                  {wielowierszowa(kol) ? (
                    <PoleWielowierszowe
                      kluczRozmiaru={`karty:${aktywnyWpis.karta.szablonId}:${kol.klucz}`}
                      rows={2}
                      {...wspolne}
                      onPaste={(e) =>
                        obsluzWklejenieZPdf(e, (v) =>
                          zmien((p) =>
                            ustawDane(p, aktywnyWpis.talia.id, aktywnyWpis.karta.id, kol.klucz, v),
                          ),
                        )
                      }
                    />
                  ) : (
                    <input type="text" {...wspolne} />
                  )}
                </label>
                {rozmiary.wiersz(kol.klucz)}
                {kol.typPola === 'tekst' &&
                  renderPrzodu(aktywnyWpis)?.polaTekstu?.[kol.klucz]?.przepelnienie &&
                  aktywnyWpis.szablon &&
                  poleKontynuacji(aktywnyWpis.szablon, aktywnyWpis.karta)?.klucz !== kol.klucz && (
                    <p className="uwaga karty-ui2-ciag-dalszy" data-testid="ciag-dalszy">
                      ⚠ {t('karty.tekstNieMiesci')}{' '}
                      <button
                        type="button"
                        onClick={() => utworzCiagDalszy(aktywnyWpis, kol.klucz)}
                      >
                        {t('karty.utworzCiagDalszy')}
                      </button>
                    </p>
                  )}
              </div>
            );
          })}

          <div className="karty-ui2-pole">
            <span>{t('karty.kopieDoDruku')}</span>
            <div className="karty-ui2-kopie">
              <button
                type="button"
                aria-label={t('karty.mniejKopii')}
                data-testid="kopie-minus"
                onClick={() => zmienKopie(aktywnyWpis, aktywnyWpis.karta.ilosc - 1)}
              >
                −
              </button>
              <span className="karty-ui2-kopie-liczba" data-testid="kopie-wartosc">
                {aktywnyWpis.karta.ilosc}
              </span>
              <button
                type="button"
                aria-label={t('karty.wiecejKopii')}
                data-testid="kopie-plus"
                onClick={() => zmienKopie(aktywnyWpis, aktywnyWpis.karta.ilosc + 1)}
              >
                +
              </button>
            </div>
          </div>

          <label className="karty-ui2-pole">
            <span>{t('karty.tylKarty')}</span>
            <select
              data-testid="wybor-tylu-karty"
              value={wartoscSelectTylu(aktywnyWpis.karta)}
              onChange={(e) => zmienTylKarty(aktywnyWpis, e.target.value)}
            >
              {opcjeTylu}
            </select>
          </label>
          {aktywnyWpis.szablon && (
            <label className="karty-ui2-pole">
              <span>{t('karty.tylSzablonu', { nazwa: aktywnyWpis.szablon.nazwa })}</span>
              <select
                data-testid="wybor-tylu-szablonu"
                value={wartoscTyluPoziomu(aktywnyWpis.szablon, '__domyslny__')}
                onChange={(e) =>
                  aktywnyWpis.szablon &&
                  zmienTyl({ rodzaj: 'szablon', id: aktywnyWpis.szablon.id }, e.target.value)
                }
              >
                {opcjeTyluZ(t('karty.tylDomyslnyTalii'))}
              </select>
            </label>
          )}
          <label className="karty-ui2-pole">
            <span>
              {projekt.talie.length > 1
                ? t('karty.tylTaliiNazwa', { nazwa: aktywnyWpis.talia.nazwa })
                : t('karty.tylTalii')}
            </span>
            <select
              data-testid="wybor-tylu-talii"
              value={wartoscTyluPoziomu(aktywnyWpis.talia, '__brak__')}
              onChange={(e) =>
                zmienTyl({ rodzaj: 'talia', id: aktywnyWpis.talia.id }, e.target.value)
              }
            >
              {opcjeTyluZ(null)}
            </select>
          </label>
          <p className="podpis">{t('karty.tylKolejnosc')}</p>
        </>
      ) : wybraneWpisy.length > 1 ? (
        <>
          {rozmiary.naglowek}
          {rozmiary.lista}
        </>
      ) : (
        <p className="podpis">{t('karty.wybierzKarte')}</p>
      )}
    </>
  );
}
