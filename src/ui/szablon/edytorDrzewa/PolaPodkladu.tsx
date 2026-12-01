import { t } from '../../../i18n';

import type { PodkladEdytora } from './typy';

/** Podkład ze wzoru w dymku paska stanu: wczytanie, widoczność, przezroczystość. */
export function PolaPodkladu({
  podklad,
  adres,
  blad,
  zmien,
  usun,
  wybierzPlik,
}: PodkladEdytora & { wybierzPlik: () => void }) {
  return (
    <div className="edytor-ui2-dymek-tresc">
      <strong className="edytor-ui2-dymek-tytul">{t('podklad.tytul')}</strong>
      <div className="wiersz-przyciskow">
        <button type="button" onClick={wybierzPlik}>
          {podklad ? t('podklad.zmien') : t('podklad.wczytaj')}
        </button>
        {podklad && (
          <button type="button" className="niebezpieczny" onClick={usun}>
            {t('podklad.usun')}
          </button>
        )}
      </div>
      {podklad && (
        <>
          <label className="pole-wyboru">
            <input
              type="checkbox"
              checked={podklad.widoczny}
              onChange={(e) => zmien((p) => ({ ...p, widoczny: e.target.checked }))}
            />{' '}
            {t('podklad.pokaz')}
          </label>
          <label>
            {t('podklad.przezroczystosc')}
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={podklad.przezroczystosc}
              onChange={(e) => zmien((p) => ({ ...p, przezroczystosc: Number(e.target.value) }))}
            />
          </label>
        </>
      )}
      {podklad && !adres && <p className="uwaga">{t('podklad.brakObrazu')}</p>}
      {blad && (
        <p role="alert" className="blad-pola">
          {blad}
        </p>
      )}
      <p className="podpis">{t('podklad.opis')}</p>
    </div>
  );
}
