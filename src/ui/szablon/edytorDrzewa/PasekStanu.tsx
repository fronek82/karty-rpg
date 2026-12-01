import { formatujLiczbe, t } from '../../../i18n';
import type { Projekt } from '../../../model/projekt';
import { type Szablon } from '../../../model/szablon';
import { PoleLiczby } from '../../kartka/PoleLiczby';
import { PolaPodkladu } from './PolaPodkladu';
import type { DymekStanu, PodkladEdytora, ZmianaSzablonu } from './typy';

/** Pasek stanu pod podglądem: wymiary, dymki (przyciąganie, podkład, linie, skróty) i powiększenie. */
export function PasekStanu(p: {
  pasekStanuRef: React.RefObject<HTMLDivElement | null>;
  szer: number;
  wys: number;
  szablon: Szablon;
  aktywnyDymekStanu: DymekStanu | undefined;
  ustawAktywnyDymekStanu: React.Dispatch<React.SetStateAction<DymekStanu | undefined>>;
  przyciaganie: { siatka: number; obiekty: boolean; linie: boolean };
  ustawPrzyciaganie: (p: { siatka: number; obiekty: boolean; linie: boolean }) => void;
  podklad: PodkladEdytora | undefined;
  projekt: Projekt;
  plikPodkladuRef: React.RefObject<HTMLInputElement | null>;
  widoczneLinie: boolean;
  ustawWidoczneLinie: (v: boolean) => void;
  zmienSz: ZmianaSzablonu;
  zoom: 'dopasuj' | number;
  procentDopasuj: number;
  zmienZoomKrok: (delta: -1 | 1) => void;
  ustawZoom: (z: 'dopasuj' | number) => void;
}) {
  const {
    pasekStanuRef,
    szer,
    wys,
    szablon,
    aktywnyDymekStanu,
    ustawAktywnyDymekStanu,
    przyciaganie,
    ustawPrzyciaganie,
    podklad,
    projekt,
    plikPodkladuRef,
    widoczneLinie,
    ustawWidoczneLinie,
    zmienSz,
    zoom,
    procentDopasuj,
    zmienZoomKrok,
    ustawZoom,
  } = p;
  return (
    <div
      ref={pasekStanuRef}
      className="ui2-pasek-stanu edytor-ui2-pasek-stanu"
      data-testid="pasek-stanu-edytora"
    >
      <div className="edytor-ui2-stan-lewo">
        <span>
          {szer} × {wys} mm
        </span>
        <span aria-hidden="true">·</span>
        <span>{t(`wezel.${szablon.korzen.typ}`)}</span>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          className={`edytor-ui2-stan-link${aktywnyDymekStanu === 'przyciaganie' ? ' aktywny' : ''}`}
          data-testid="stan-przyciaganie"
          aria-expanded={aktywnyDymekStanu === 'przyciaganie'}
          onClick={() =>
            ustawAktywnyDymekStanu((d) => (d === 'przyciaganie' ? undefined : 'przyciaganie'))
          }
        >
          {t('edytor.stan.przyciaganie')}{' '}
          {przyciaganie.siatka > 0
            ? `${formatujLiczbe(przyciaganie.siatka, 1)} mm`
            : t('edytor.stan.przyciaganieWylKrotko')}{' '}
          ▾
        </button>
        {podklad && (
          <>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              className={`edytor-ui2-stan-link${aktywnyDymekStanu === 'podklad' ? ' aktywny' : ''}`}
              data-testid="stan-podklad"
              aria-expanded={aktywnyDymekStanu === 'podklad'}
              onClick={() =>
                ustawAktywnyDymekStanu((d) => (d === 'podklad' ? undefined : 'podklad'))
              }
            >
              {t('edytor.stan.podklad')}{' '}
              {podklad.podklad
                ? (projekt.zasoby.find((z) => z.id === podklad.podklad?.zasob)?.nazwa ??
                  t('edytor.stan.podkladZaladowany'))
                : t('edytor.stan.podkladBrak')}{' '}
              ▾
            </button>
          </>
        )}
        <span aria-hidden="true">·</span>
        <button
          type="button"
          className={`edytor-ui2-stan-link${aktywnyDymekStanu === 'linie' ? ' aktywny' : ''}`}
          data-testid="stan-linie"
          aria-expanded={aktywnyDymekStanu === 'linie'}
          onClick={() => ustawAktywnyDymekStanu((d) => (d === 'linie' ? undefined : 'linie'))}
        >
          {t('edytor.stan.linie')} {szablon.liniePomocnicze?.length ?? 0} ▾
        </button>
        <span aria-hidden="true">·</span>
        <button
          type="button"
          className={`edytor-ui2-stan-link${aktywnyDymekStanu === 'skroty' ? ' aktywny' : ''}`}
          data-testid="stan-skroty"
          aria-expanded={aktywnyDymekStanu === 'skroty'}
          onClick={() => ustawAktywnyDymekStanu((d) => (d === 'skroty' ? undefined : 'skroty'))}
        >
          {t('edytor.stan.skroty')}
        </button>
      </div>

      {aktywnyDymekStanu && (
        <div
          role="dialog"
          className="edytor-ui2-dymek-stanu"
          data-testid="dymek-stanu"
          aria-label={
            aktywnyDymekStanu === 'przyciaganie'
              ? t('przyciaganie.tytul')
              : aktywnyDymekStanu === 'podklad'
                ? t('podklad.tytul')
                : aktywnyDymekStanu === 'linie'
                  ? t('edytor.stan.linie')
                  : t('edytor.stan.skrotyTytul')
          }
        >
          {aktywnyDymekStanu === 'przyciaganie' && (
            <div className="edytor-ui2-dymek-tresc">
              <strong className="edytor-ui2-dymek-tytul">{t('przyciaganie.tytul')}</strong>
              <PoleLiczby
                id="przyciaganie-siatka"
                etykieta={t('przyciaganie.siatka')}
                wartosc={przyciaganie.siatka}
                min={0}
                max={20}
                krok={0.5}
                zmien={(v) => ustawPrzyciaganie({ ...przyciaganie, siatka: v })}
              />
              <label className="pole-wyboru">
                <input
                  type="checkbox"
                  checked={przyciaganie.obiekty}
                  onChange={(e) =>
                    ustawPrzyciaganie({ ...przyciaganie, obiekty: e.target.checked })
                  }
                />{' '}
                {t('przyciaganie.obiekty')}
              </label>
              <label className="pole-wyboru">
                <input
                  type="checkbox"
                  checked={przyciaganie.linie}
                  onChange={(e) => ustawPrzyciaganie({ ...przyciaganie, linie: e.target.checked })}
                />{' '}
                {t('edytor.stan.doLinii')}
              </label>
              <p className="podpis">{t('przyciaganie.alt')}</p>
            </div>
          )}

          {aktywnyDymekStanu === 'podklad' && podklad && (
            <PolaPodkladu {...podklad} wybierzPlik={() => plikPodkladuRef.current?.click()} />
          )}

          {aktywnyDymekStanu === 'linie' && (
            <div className="edytor-ui2-dymek-tresc">
              <strong className="edytor-ui2-dymek-tytul">
                {t('edytor.linieLiczba', { n: szablon.liniePomocnicze?.length ?? 0 })}
              </strong>
              <label className="pole-wyboru">
                <input
                  type="checkbox"
                  data-testid="przelacz-linie"
                  checked={widoczneLinie}
                  onChange={(e) => ustawWidoczneLinie(e.target.checked)}
                />{' '}
                {t('edytor.stan.pokazLinie')} (Ctrl+;)
              </label>
              <button
                type="button"
                className="niebezpieczny"
                data-testid="usun-linie"
                disabled={(szablon.liniePomocnicze?.length ?? 0) === 0}
                onClick={() =>
                  zmienSz((s) => ({ ...s, liniePomocnicze: undefined }), 'linie-pomocnicze')
                }
              >
                {t('edytor.stan.usunWszystkieLinie')}
              </button>
              <p className="podpis">{t('edytor.stan.linieOpis')}</p>
            </div>
          )}

          {aktywnyDymekStanu === 'skroty' && (
            <div className="edytor-ui2-dymek-tresc">
              <strong className="edytor-ui2-dymek-tytul">{t('edytor.stan.skrotyTytul')}</strong>
              <dl className="edytor-ui2-skroty-lista">
                <dt>{t('edytor.skrot.klik')}</dt>
                <dd>{t('edytor.skrot.klikOpis')}</dd>
                <dt>{t('edytor.skrot.shiftKlik')}</dt>
                <dd>{t('edytor.skrot.shiftKlikOpis')}</dd>
                <dt>{t('edytor.skrot.przeciagnij')}</dt>
                <dd>{t('edytor.skrot.przeciagnijOpis')}</dd>
                <dt>{t('edytor.skrot.uchwyty')}</dt>
                <dd>{t('edytor.skrot.uchwytyOpis')}</dd>
                <dt>← ↑ → ↓</dt>
                <dd>{t('edytor.skrot.strzalkiOpis')}</dd>
                <dt>Alt</dt>
                <dd>{t('edytor.skrot.altOpis')}</dd>
                <dt>Ctrl+Z / Y</dt>
                <dd>{t('edytor.skrot.cofnijOpis')}</dd>
                <dt>Ctrl+S</dt>
                <dd>{t('edytor.skrot.zapiszOpis')}</dd>
                <dt>Ctrl+;</dt>
                <dd>{t('edytor.skrot.linieOpis')}</dd>
              </dl>
            </div>
          )}
        </div>
      )}

      <span className="edytor-ui2-stan-zoom">
        <button
          type="button"
          className="edytor-ui2-stan-btn"
          aria-label={t('edytor.pomniejsz')}
          onClick={() => zmienZoomKrok(-1)}
        >
          −
        </button>
        <span data-testid="zoom-wartosc">{`${zoom === 'dopasuj' ? procentDopasuj : zoom}%`}</span>
        <button
          type="button"
          className="edytor-ui2-stan-btn"
          aria-label={t('edytor.powieksz')}
          onClick={() => zmienZoomKrok(1)}
        >
          +
        </button>
        <button type="button" className="edytor-ui2-stan-btn" onClick={() => ustawZoom('dopasuj')}>
          {t('edytor.dopasuj')}
        </button>
      </span>
    </div>
  );
}
