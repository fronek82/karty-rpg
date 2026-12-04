import { t } from '../../../i18n';
import type { Projekt } from '../../../model/projekt';
import type { OperacjeKart } from './typy';
import { type ReactNode } from 'react';
import { type WpisKarty } from './pamiec';
import { PolaKarty } from './PolaKarty';

/** Prawy panel: akcje na zaznaczonych kartach (duplikuj, usuń, tył wszystkich, kolejność, przeniesienie) i pola karty. */
export function PanelWybranych(p: {
  wybraneWpisy: WpisKarty[];
  wszystkieWpisy: WpisKarty[];
  duplikujWybrane: OperacjeKart['duplikujWybrane'];
  usunWybrane: OperacjeKart['usunWybrane'];
  zmienTyl: OperacjeKart['zmienTyl'];
  opcjeTylu: ReactNode;
  zaznaczone: string[];
  szukaj: string;
  filtrSzablonu: string;
  tylkoProblemy: boolean;
  poleSortowania: string;
  poleGrupowania: string;
  przesunWybrane: OperacjeKart['przesunWybrane'];
  projekt: Projekt;
  ustawOknoPrzeniesienia: (v: boolean) => void;
  pola: Parameters<typeof PolaKarty>[0];
}) {
  const {
    wybraneWpisy,
    wszystkieWpisy,
    duplikujWybrane,
    usunWybrane,
    zmienTyl,
    opcjeTylu,
    zaznaczone,
    szukaj,
    filtrSzablonu,
    tylkoProblemy,
    poleSortowania,
    poleGrupowania,
    przesunWybrane,
    projekt,
    ustawOknoPrzeniesienia,
    pola,
  } = p;
  return (
    <aside className="karty-ui2-prawa" aria-label={t('karty.panelTytul')}>
      <div className="karty-ui2-prawa-naglowek">
        <h2 className="karty-ui2-prawa-tytul">
          {wybraneWpisy.length > 1
            ? t('karty.zaznaczonoWiele', { n: wybraneWpisy.length })
            : t('karty.panelTytul')}
        </h2>
        <div className="karty-ui2-prawa-akcje">
          <button
            type="button"
            disabled={wybraneWpisy.length === 0}
            onClick={duplikujWybrane}
            title={t('kartka.duplikuj')}
          >
            ⧉ {t('kartka.duplikuj')}
          </button>
          <button
            type="button"
            className="niebezpieczny"
            disabled={wybraneWpisy.length === 0}
            onClick={usunWybrane}
            title={t('kartka.usun')}
          >
            ✕ {t('kartka.usun')}
          </button>
        </div>
      </div>

      <div className="karty-ui2-prawa-tresc">
        {wszystkieWpisy.length > 1 && (
          <label className="karty-ui2-pole">
            <span>{t('karty.tylWszystkichKart')}</span>
            <select
              value=""
              onChange={(e) => zmienTyl({ rodzaj: 'wszystkieKarty' }, e.target.value)}
            >
              <option value="" disabled>
                {t('karty.wybierzTyl')}
              </option>
              {opcjeTylu}
            </select>
          </label>
        )}
        {/* Tylko przy jawnym zaznaczeniu i bez filtra/sortowania/grupowania – inaczej karta
                zamieniałaby się miejscami z ukrytą sąsiadką bez widocznego efektu. */}
        {zaznaczone.length > 0 &&
          wszystkieWpisy.length > 1 &&
          !szukaj.trim() &&
          !filtrSzablonu &&
          !tylkoProblemy &&
          !poleSortowania &&
          !poleGrupowania && (
            <div
              className="karty-ui2-kolejnosc"
              role="group"
              aria-labelledby="karty-kolejnosc-etykieta"
              title={t('karty.kolejnoscPodpowiedz')}
            >
              <span id="karty-kolejnosc-etykieta">{t('karty.kolejnosc')}</span>
              <button
                type="button"
                className="karty-ui2-przenies-btn"
                onClick={() => przesunWybrane(-1)}
                data-testid="karta-wczesniej"
              >
                <span aria-hidden="true">↑</span> {t('karty.wczesniej')}
              </button>
              <button
                type="button"
                className="karty-ui2-przenies-btn"
                onClick={() => przesunWybrane(1)}
                data-testid="karta-pozniej"
              >
                <span aria-hidden="true">↓</span> {t('karty.pozniej')}
              </button>
            </div>
          )}
        {wybraneWpisy.length > 0 && projekt.szablony.length > 1 && (
          <button
            type="button"
            className="karty-ui2-przenies-btn"
            data-testid="przenies-na-szablon-btn"
            onClick={() => ustawOknoPrzeniesienia(true)}
          >
            {t('karty.przeniesNaSzablon')}
          </button>
        )}

        <PolaKarty {...pola} />
      </div>
    </aside>
  );
}
