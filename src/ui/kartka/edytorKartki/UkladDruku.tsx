import type { Dispatch } from 'react';
import type { GrupaPaskaBocznego } from '../../ui2/PasekBoczny';
import type { Karta } from '../../../model/szablon';
import type { Kartka } from './wspolne';
import { MAX_POWIEKSZENIA } from '../powiekszenie';
import { MIN_POWIEKSZENIA } from '../powiekszenie';
import { PasekBoczny } from '../../ui2/PasekBoczny';
import type { Projekt } from '../../../model/projekt';
import type { ReactNode } from 'react';
import type { RefObject } from 'react';
import type { SetStateAction } from 'react';
import type { ZasobyPakietu } from '../../zasoby';
import { kolejnePowiekszenie } from '../powiekszenie';
import { t } from '../../../i18n';
/** Układ ekranu Druk: lewy pasek „Karty w druku”, podgląd stron z paskiem stanu i prawy panel. */
export function UkladDruku(p: {
  aktualneKartki: Kartka[];
  aktywnaStronaDruku: number;
  dwustronnyAktywny: boolean;
  efektywnyPokaz: 'przody' | 'tyly' | 'oba';
  grupyDruku: GrupaPaskaBocznego[];
  kartkiRef: RefObject<HTMLDivElement | null>;
  kartyWDruku: Karta[];
  liczbaStronDruku: number;
  panel: ReactNode;
  pasekStanuRef: RefObject<HTMLDivElement | null>;
  powiekszenie: number;
  projekt: Projekt;
  przewinDoStronyDruku: (nr: number) => void;
  renderujWidokKartki: (
    k: Kartka,
    wiele: boolean,
    pokazStron?: 'przody' | 'tyly' | 'oba',
  ) => React.JSX.Element;
  skrotyOtwarte: boolean;
  sumaKopiiWDruku: number;
  tekstPodsumowaniaDruku: string;
  ustawPokazDruku: Dispatch<SetStateAction<'przody' | 'tyly' | 'oba'>>;
  ustawSkrotyOtwarte: Dispatch<SetStateAction<boolean>>;
  zasoby: ZasobyPakietu | undefined;
  zmienPowiekszenie: (nowe: number, punkt?: { clientX: number; clientY: number }) => void;
}) {
  const {
    aktualneKartki,
    aktywnaStronaDruku,
    dwustronnyAktywny,
    efektywnyPokaz,
    grupyDruku,
    kartkiRef,
    kartyWDruku,
    liczbaStronDruku,
    panel,
    pasekStanuRef,
    powiekszenie,
    projekt,
    przewinDoStronyDruku,
    renderujWidokKartki,
    skrotyOtwarte,
    sumaKopiiWDruku,
    tekstPodsumowaniaDruku,
    ustawPokazDruku,
    ustawSkrotyOtwarte,
    zasoby,
    zmienPowiekszenie,
  } = p;
  return (
    <div className="ui2-tresc">
      <PasekBoczny
        ekranId="druk"
        tytul={t('druk.kartyWDruku')}
        prawyNaglowek={
          <span className="druk-ui2-licznik-sztuk" data-testid="druk-licznik-sztuk">
            {t('druk.sztuk', { n: sumaKopiiWDruku })}
          </span>
        }
        grupy={grupyDruku}
        wskazowka={
          kartyWDruku.length > 0 ? t('druk.kartyWDrukuWskazowka') : t('druk.brakKartWDruku')
        }
        domyslnieRozwiniety={true}
      />

      <div className="ui2-srodek">
        <div className="ui2-pasek-roboczy druk-ui2-pasek">
          <span className="druk-ui2-pokaz-etykieta">{t('druk.pokaz')}</span>
          <div className="druk-ui2-segmenty" role="group" aria-label={t('druk.pokaz')}>
            {(
              [
                ['przody', t('druk.pokazPrzody')],
                ['tyly', t('druk.pokazTyly')],
                ['oba', t('druk.pokazOba')],
              ] as const
            ).map(([idPokazu, nazwaPokazu]) => {
              const wylaczony = !dwustronnyAktywny && idPokazu !== 'przody';
              return (
                <button
                  key={idPokazu}
                  type="button"
                  className="druk-ui2-seg"
                  aria-pressed={efektywnyPokaz === idPokazu}
                  disabled={wylaczony}
                  onClick={() => ustawPokazDruku(idPokazu)}
                >
                  {nazwaPokazu}
                </button>
              );
            })}
          </div>
          <span className="druk-ui2-podsumowanie" data-testid="podsumowanie-druku">
            {tekstPodsumowaniaDruku}
          </span>
        </div>

        <div
          className="kartki druk-ui2-obszar"
          ref={kartkiRef}
          style={{ '--powiekszenie': powiekszenie } as React.CSSProperties}
          data-powiekszone={powiekszenie > 1 || undefined}
        >
          {!zasoby && <p>{t('arkusze.wczytywanie')}</p>}
          {zasoby && projekt.arkusze.length === 0 && (
            <p className="uwaga">{t('kartka.brakKartek')}</p>
          )}
          {aktualneKartki.map((k) =>
            renderujWidokKartki(k, aktualneKartki.length > 1, efektywnyPokaz),
          )}
        </div>

        <div
          ref={pasekStanuRef}
          className="ui2-pasek-stanu mausritter-ui2-pasek-stanu druk-ui2-pasek-stanu"
          data-testid="pasek-stanu-druk"
        >
          <div className="mausritter-ui2-stan-lewo">
            <span className="druk-ui2-strona-etykieta">{t('druk.strona')}</span>
            <div className="druk-ui2-strony-nav" role="group" aria-label={t('druk.strona')}>
              {Array.from({ length: liczbaStronDruku }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  className="druk-ui2-strona-btn"
                  aria-pressed={Math.min(aktywnaStronaDruku, liczbaStronDruku - 1) === i}
                  onClick={() => przewinDoStronyDruku(i)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              className={`mausritter-ui2-stan-link${skrotyOtwarte ? ' aktywny' : ''}`}
              data-testid="stan-skroty"
              aria-expanded={skrotyOtwarte}
              onClick={() => ustawSkrotyOtwarte((v) => !v)}
            >
              {t('edytor.stan.skroty')}
            </button>
          </div>

          {skrotyOtwarte && (
            <div
              role="dialog"
              className="mausritter-ui2-dymek-stanu"
              data-testid="dymek-skrotow-druk"
              aria-label={t('edytor.stan.skrotyTytul')}
            >
              <strong className="mausritter-ui2-dymek-tytul">{t('edytor.stan.skrotyTytul')}</strong>
              <dl className="mausritter-ui2-skroty-lista">
                <dt>{t('mausritter.skrot.kolko')}</dt>
                <dd>{t('mausritter.skrot.kolkoOpis')}</dd>
                <dt>Ctrl+Z / Y</dt>
                <dd>{t('edytor.skrot.cofnijOpis')}</dd>
                <dt>Ctrl+S</dt>
                <dd>{t('edytor.skrot.zapiszOpis')}</dd>
                <dt>{t('druk.skrot.margines')}</dt>
                <dd>{t('druk.skrot.marginesOpis')}</dd>
              </dl>
            </div>
          )}

          <div
            className="mausritter-ui2-stan-zoom"
            role="group"
            aria-label={t('kartka.powiekszenie')}
          >
            <button
              type="button"
              className="mausritter-ui2-stan-btn"
              onClick={() => zmienPowiekszenie(kolejnePowiekszenie(powiekszenie, -1))}
              disabled={powiekszenie <= MIN_POWIEKSZENIA}
              aria-label={t('kartka.oddal')}
              title={t('kartka.oddal')}
            >
              −
            </button>
            <span data-testid="zoom-wartosc">{Math.round(powiekszenie * 100)}%</span>
            <button
              type="button"
              className="mausritter-ui2-stan-btn"
              onClick={() => zmienPowiekszenie(kolejnePowiekszenie(powiekszenie, 1))}
              disabled={powiekszenie >= MAX_POWIEKSZENIA}
              aria-label={t('kartka.przybliz')}
              title={t('kartka.przybliz')}
            >
              +
            </button>
            <button
              type="button"
              className="mausritter-ui2-stan-btn"
              onClick={() => zmienPowiekszenie(1)}
              title={t('kartka.dopasujPowiekszenie')}
            >
              {t('mausritter.dopasuj')}
            </button>
          </div>
        </div>
      </div>

      {panel}
    </div>
  );
}
