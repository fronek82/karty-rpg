import { useEffect, useRef, useState } from 'react';
import { formatujLiczbe, t } from '../../i18n';
import { PRZYKLADY } from '../../przyklady';
import type { OpisPrzykladu } from '../../przyklady/typy';
import { dodajPrzykladDoMoichSzablonow } from '../bazaUI';
import { GaleriaOnline } from './GaleriaOnline';
import { adresSzablonu, importujPlikDoMoichSzablonow, opisBleduImportu } from './importSzablonu';
import {
  ponowPodgladyPrzykladow,
  useBladPodgladowPrzykladow,
  useUruchomPodgladyPrzykladow,
  useWynikPrzykladu,
} from './ladujPrzyklady';
import { PodgladKartki } from './PodgladKartki';

/** Kafelek przykładu: sam subskrybuje swój podgląd, więc gotowy podgląd nie przerysowuje ekranu. */
function KafelekPrzykladu({
  opis,
  wylaczony,
  dodaj,
}: {
  opis: OpisPrzykladu;
  wylaczony: boolean;
  dodaj: (opis: OpisPrzykladu, el: HTMLElement) => void;
}) {
  const wynik = useWynikPrzykladu(opis.id);
  const { szerokosc, wysokosc } = opis.rozmiar;
  return (
    <button
      type="button"
      className="kafelek-podgladu"
      data-podglad={opis.id}
      aria-labelledby={`przyklad-${opis.id}-nazwa`}
      aria-describedby={`przyklad-${opis.id}-rozmiar`}
      disabled={wylaczony}
      onClick={(e) => dodaj(opis, e.currentTarget)}
    >
      <span className="miniatura-podgladu miniatura-karty">
        <PodgladKartki wynik={wynik} proporcje={opis.rozmiar} />
      </span>
      <span className="opis-podgladu">
        <b id={`przyklad-${opis.id}-nazwa`}>{t(`przyklad.${opis.id}.nazwa`)}</b>
        <span className="podpowiedz" aria-hidden="true">
          {t('przyklady.kliknij')}
        </span>
        <span id={`przyklad-${opis.id}-rozmiar`} className="ukryte">
          {t('rozmiar.mm', {
            szer: formatujLiczbe(szerokosc, 1),
            wys: formatujLiczbe(wysokosc, 1),
          })}
        </span>
      </span>
    </button>
  );
}

/**
 * Zakładka „Przykłady” na ekranie startowym: przykładowe szablony z `src/przyklady/` (podglądy
 * liczy silnik) i galeria online z importem z adresu URL. Wybrany szablon trafia do „Moich
 * szablonów” i otwiera się w edytorze szablonu.
 */
export function Przyklady() {
  // Element, który wywołał dodawanie – po błędzie dostaje fokus z powrotem (był `disabled`).
  const fokusPo = useRef<HTMLElement | null>(null);
  const zamontowany = useRef(true);
  // Ref chroni przed podwójnym kliknięciem w tym samym renderze (stan `trwa` bywa spóźniony).
  const wToku = useRef(false);
  const [trwa, ustawTrwa] = useState(false);
  const [blad, ustawBlad] = useState<string>();
  useUruchomPodgladyPrzykladow();
  const bladPodgladow = useBladPodgladowPrzykladow();
  useEffect(() => {
    zamontowany.current = true;
    return () => {
      zamontowany.current = false;
    };
  }, []);
  useEffect(() => {
    if (!trwa && fokusPo.current) {
      fokusPo.current.focus();
      fokusPo.current = null;
    }
  }, [trwa]);

  /** Dodaje szablon do „Moich szablonów” i otwiera edytor; po błędzie zostaje na zakładce. */
  const wykonaj = async (
    zadanie: () => Promise<{ id: string } | { blad: string }>,
    zrodlo: HTMLElement | null,
  ) => {
    if (wToku.current) return false;
    wToku.current = true;
    ustawTrwa(true);
    ustawBlad(undefined);
    let wynik: { id: string } | { blad: string };
    try {
      wynik = await zadanie();
    } catch (e) {
      wynik = { blad: opisBleduImportu(e) };
    }
    if (!zamontowany.current) return false;
    if ('id' in wynik) {
      window.location.hash = adresSzablonu(wynik.id);
      return true;
    }
    fokusPo.current = zrodlo;
    ustawBlad(wynik.blad);
    wToku.current = false;
    ustawTrwa(false);
    return false;
  };

  const dodaj = (opis: OpisPrzykladu, el: HTMLElement) =>
    void wykonaj(async () => ({ id: await dodajPrzykladDoMoichSzablonow(await opis.laduj()) }), el);

  return (
    <div className="grupy-podgladow przyklady-start">
      <section
        className="grupa-podgladow"
        aria-labelledby="przyklady-tytul"
        aria-describedby="przyklady-podpowiedz"
      >
        <h2 id="przyklady-tytul">
          {t('wlasne.przyklady')} <small>{t('wlasne.przykladyPodpis')}</small>
        </h2>
        <p id="przyklady-podpowiedz" className="ukryte">
          {t('przyklady.kliknij')}
        </p>
        <div className="siatka-szablonow">
          {PRZYKLADY.map((o) => (
            <KafelekPrzykladu key={o.id} opis={o} wylaczony={trwa} dodaj={dodaj} />
          ))}
        </div>
      </section>
      <GaleriaOnline
        zablokowana={trwa}
        uzyjSzablonu={(bajty, zrodlo) => wykonaj(() => importujPlikDoMoichSzablonow(bajty), zrodlo)}
      />
      <p role="status" aria-live="polite" className="status">
        {trwa ? t('przyklady.dodaje') : ''}
      </p>
      {blad && (
        <p role="alert" className="uwaga">
          {blad}
        </p>
      )}
      {bladPodgladow && (
        <p role="alert" className="uwaga">
          {t('wlasne.podgladyBlad', { szczegoly: bladPodgladow })}{' '}
          <button type="button" onClick={() => void ponowPodgladyPrzykladow()}>
            {t('start.sprobujPonownie')}
          </button>
        </p>
      )}
    </div>
  );
}
