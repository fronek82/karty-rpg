import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { flushSync } from 'react-dom';
import { opisRozmiaru } from '../../../dane/zgodnosc';
import { t } from '../../../i18n';
import { wymiaryKarty } from '../../../model/szablon';
import { type WyrenderowanaKarta } from '../../../silnik/karta';
import { OknoModalne } from '../../OknoModalne';
import type { WpisKarty } from './pamiec';
import { problemyKarty, wymiaryTyluKarty } from './porzadekKart';
import { przewiniecieZKotwica } from './powiekszenieKotwica';
import type { StronaKart } from './typy';

const SKALA_MIN = 0.25;
const SKALA_MAKS = 8;
const SKALA_DOMYSLNA = 1;
const KROK_SKALI = 1.25;
const SUFIKS_PODGLADU = 'm';

type CelKotwicy = { tryb: 'srodek' } | { tryb: 'kursor'; klientX: number; klientY: number };

interface OczekujacaKotwica {
  tryb: 'srodek' | 'kursor';
  skalaStara: number;
  przewiniecieX: number;
  przewiniecieY: number;
  kotwicaX: number;
  kotwicaY: number;
  odstepX: number;
  odstepY: number;
  mieszczonaWPionie: boolean;
}

interface StanPrzeciagania {
  pointerId: number;
  startX: number;
  startY: number;
  startScrollLeft: number;
  startScrollTop: number;
}

function ograniczIZaokraglijSkale(wartosc: number): number {
  const ograniczona = Math.min(SKALA_MAKS, Math.max(SKALA_MIN, wartosc));
  return Math.round(ograniczona * 100) / 100;
}

function zmienSkale(obecna: number, kierunek: 1 | -1): number {
  const nowa = kierunek > 0 ? obecna * KROK_SKALI : obecna / KROK_SKALI;
  return ograniczIZaokraglijSkale(nowa);
}

function zmienSkalePlynnie(obecna: number, deltaY: number): number {
  // Bez zaokrąglania do 0,01 – małe kroki szczypania przy niskiej skali by się zerowały.
  return Math.min(SKALA_MAKS, Math.max(SKALA_MIN, obecna * Math.exp(-deltaY * 0.01)));
}

function szerokoscPrzoduMm(wpis: WpisKarty): number {
  if (wpis.szablon) return wymiaryKarty(wpis.szablon, wpis.karta).szer;
  if (wpis.rewers) return wpis.rewers.rozmiar.szerokosc;
  return 63;
}

function szerokoscTyluMm(wpis: WpisKarty): number {
  return wymiaryTyluKarty(wpis)?.szer ?? szerokoscPrzoduMm(wpis);
}

/**
 * Okno powiększonego podglądu karty (na wspólnym `OknoModalne`):
 * przełącznik Przód / Tył / Obie, powiększenie (Ctrl/⌘+kółko, +/−, 1:1 w mm),
 * przewijanie i przeciąganie myszą, nawigacja ← / → oraz lista ostrzeżeń z nazwami pól.
 */
export function OknoPodgladuKarty(p: {
  wpisy: readonly WpisKarty[];
  poczatkoweId: string;
  onZmienId?: (id: string) => void;
  stronaPoczatkowa: StronaKart;
  svgPrzodu: (w: WpisKarty, sufiks: string) => string;
  svgTylu: (w: WpisKarty, sufiks: string) => string;
  renderPrzodu: (w: WpisKarty) => WyrenderowanaKarta | undefined;
  zamknij: () => void;
}) {
  const {
    wpisy,
    poczatkoweId,
    onZmienId,
    stronaPoczatkowa,
    svgPrzodu,
    svgTylu,
    renderPrzodu,
    zamknij,
  } = p;
  const [biezaceId, ustawBiezaceId] = useState(poczatkoweId);
  const [strona, ustawStrone] = useState<StronaKart>(stronaPoczatkowa);
  const [skala, ustawSkale] = useState(SKALA_DOMYSLNA);
  const [przeciaganie, ustawPrzeciaganie] = useState(false);

  const obszarRef = useRef<HTMLDivElement>(null);
  const kartyRef = useRef<HTMLDivElement>(null);
  const skalaRef = useRef(skala);
  const skalaDomRef = useRef(skala);
  const oczekujacaKotwicaRef = useRef<OczekujacaKotwica | null>(null);
  const przeciaganieRef = useRef<StanPrzeciagania | null>(null);
  const zamknijRef = useRef(zamknij);
  const onZmienIdRef = useRef(onZmienId);
  useEffect(() => {
    zamknijRef.current = zamknij;
    onZmienIdRef.current = onZmienId;
  });

  const indeks = wpisy.findIndex((w) => w.karta.id === biezaceId);
  const wpis = indeks >= 0 ? wpisy[indeks] : undefined;

  useEffect(() => {
    if (indeks < 0) zamknijRef.current();
  }, [indeks]);

  const maPoprzednia = indeks > 0;
  const maNastepna = indeks >= 0 && indeks < wpisy.length - 1;

  const przejdzDo = (delta: -1 | 1) => {
    if (indeks < 0) return;
    const cel = indeks + delta;
    if (cel < 0 || cel >= wpisy.length) return;
    const noweId = wpisy[cel]!.karta.id;
    ustawBiezaceId(noweId);
    onZmienIdRef.current?.(noweId);
  };

  // Zapisuje kotwicę na podstawie bieżącego DOM i zleca zmianę skali;
  // po przerysowaniu useLayoutEffect ustawia odpowiednie przewinięcie.
  const zmienSkaleZKotwica = useCallback(
    (obliczNowa: (obecna: number) => number, cel: CelKotwicy) => {
      const obecna = skalaRef.current;
      const nowa = obliczNowa(obecna);
      if (nowa === obecna) return;
      skalaRef.current = nowa;

      const obszar = obszarRef.current;
      if (obszar) {
        const rectObszaru = obszar.getBoundingClientRect();
        const lewaObszaru = rectObszaru.left + obszar.clientLeft;
        const goraObszaru = rectObszaru.top + obszar.clientTop;
        const kotwicaX = cel.tryb === 'kursor' ? cel.klientX - lewaObszaru : obszar.clientWidth / 2;
        const kotwicaY =
          cel.tryb === 'kursor' ? cel.klientY - goraObszaru : obszar.clientHeight / 2;

        if (oczekujacaKotwicaRef.current) {
          // Kolejna zmiana skali przed przerysowaniem DOM — zachowujemy bazowe wymiary z DOM.
          oczekujacaKotwicaRef.current = {
            ...oczekujacaKotwicaRef.current,
            tryb: cel.tryb,
            kotwicaX,
            kotwicaY,
          };
        } else {
          const rectKart = kartyRef.current
            ? kartyRef.current.getBoundingClientRect()
            : rectObszaru;
          const odstepX = obszar.scrollLeft + (rectKart.left - lewaObszaru);
          const odstepY = obszar.scrollTop + (rectKart.top - goraObszaru);
          const mieszczonaWPionie = obszar.scrollHeight <= obszar.clientHeight + 1;
          oczekujacaKotwicaRef.current = {
            tryb: cel.tryb,
            skalaStara: skalaDomRef.current,
            przewiniecieX: obszar.scrollLeft,
            przewiniecieY: obszar.scrollTop,
            kotwicaX,
            kotwicaY,
            odstepX,
            odstepY,
            mieszczonaWPionie,
          };
        }
      }

      // Od razu przerysuj, by kolejne zdarzenie kółka liczyło kotwicę od aktualnego przewinięcia.
      flushSync(() => ustawSkale(nowa));
    },
    [],
  );

  // Po zmianie skali ustawia przewinięcie względem zapamiętanej kotwicy.
  useLayoutEffect(() => {
    skalaDomRef.current = skala;
    skalaRef.current = skala;
    const kotwica = oczekujacaKotwicaRef.current;
    oczekujacaKotwicaRef.current = null;
    const obszar = obszarRef.current;
    if (!kotwica || !obszar) return;

    const rectObszaru = obszar.getBoundingClientRect();
    const lewaObszaru = rectObszaru.left + obszar.clientLeft;
    const goraObszaru = rectObszaru.top + obszar.clientTop;
    const rectKart = kartyRef.current ? kartyRef.current.getBoundingClientRect() : rectObszaru;
    const odstepNowyX = obszar.scrollLeft + (rectKart.left - lewaObszaru);
    const odstepNowyY = obszar.scrollTop + (rectKart.top - goraObszaru);

    obszar.scrollLeft = przewiniecieZKotwica({
      skalaStara: kotwica.skalaStara,
      skalaNowa: skala,
      przewiniecie: kotwica.przewiniecieX,
      kotwica: kotwica.kotwicaX,
      odstep: kotwica.odstepX,
      odstepNowy: odstepNowyX,
    });

    const przekraczaPionPo = obszar.scrollHeight > obszar.clientHeight + 1;
    if (kotwica.tryb === 'srodek' && kotwica.mieszczonaWPionie && przekraczaPionPo) {
      obszar.scrollTop = 0;
    } else {
      obszar.scrollTop = przewiniecieZKotwica({
        skalaStara: kotwica.skalaStara,
        skalaNowa: skala,
        przewiniecie: kotwica.przewiniecieY,
        kotwica: kotwica.kotwicaY,
        odstep: kotwica.odstepY,
        odstepNowy: odstepNowyY,
      });
    }
  }, [skala]);

  // Ctrl/⌘ + kółko (oraz szczypanie na gładziku) powiększa z kotwicą pod kursorem;
  // zwykłe kółko i gładzik dwoma palcami zostawiamy natywnemu przewijaniu.
  useEffect(() => {
    const el = obszarRef.current;
    if (!el) return;
    const naKolko = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      if (e.deltaY === 0) return;
      // Firefox podaje deltę w liniach; ograniczenie, by ząbek kółka ≈ jeden krok przycisku.
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      const ograniczona = Math.max(-25, Math.min(25, delta));
      zmienSkaleZKotwica((s) => zmienSkalePlynnie(s, ograniczona), {
        tryb: 'kursor',
        klientX: e.clientX,
        klientY: e.clientY,
      });
    };
    el.addEventListener('wheel', naKolko, { passive: false });
    return () => el.removeEventListener('wheel', naKolko);
  }, [zmienSkaleZKotwica]);

  // Skróty klawiaturowe w oknie: ←/→ zmieniają kartę, +/− skalę, 1 rozmiar 1:1. Esc obsługuje OknoModalne.
  useEffect(() => {
    const naKlawisz = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof Element && e.target.closest('input, textarea, select')) return;
      if (e.key === 'ArrowLeft') {
        if (indeks > 0) {
          e.preventDefault();
          const noweId = wpisy[indeks - 1]!.karta.id;
          ustawBiezaceId(noweId);
          onZmienIdRef.current?.(noweId);
        }
      } else if (e.key === 'ArrowRight') {
        if (indeks >= 0 && indeks < wpisy.length - 1) {
          e.preventDefault();
          const noweId = wpisy[indeks + 1]!.karta.id;
          ustawBiezaceId(noweId);
          onZmienIdRef.current?.(noweId);
        }
      } else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        zmienSkaleZKotwica((s) => zmienSkale(s, 1), { tryb: 'srodek' });
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        zmienSkaleZKotwica((s) => zmienSkale(s, -1), { tryb: 'srodek' });
      } else if (e.key === '1') {
        e.preventDefault();
        zmienSkaleZKotwica(() => SKALA_DOMYSLNA, { tryb: 'srodek' });
      }
    };
    window.addEventListener('keydown', naKlawisz);
    return () => window.removeEventListener('keydown', naKlawisz);
  }, [indeks, wpisy, zmienSkaleZKotwica]);

  // Przeciąganie obszaru podglądu lewym przyciskiem myszy (dotyk zostaje przy natywnym przewijaniu).
  const naPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const obszar = e.currentTarget;
    const rect = obszar.getBoundingClientRect();
    const naPaskuPionowym =
      obszar.clientWidth > 0 && e.clientX >= rect.left + obszar.clientLeft + obszar.clientWidth;
    const naPaskuPoziomym =
      obszar.clientHeight > 0 && e.clientY >= rect.top + obszar.clientTop + obszar.clientHeight;
    if (naPaskuPionowym || naPaskuPoziomym) return;

    e.preventDefault();
    przeciaganieRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startScrollLeft: obszar.scrollLeft,
      startScrollTop: obszar.scrollTop,
    };
    obszar.setPointerCapture?.(e.pointerId);
    ustawPrzeciaganie(true);
  };

  const naPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const stan = przeciaganieRef.current;
    if (!stan || stan.pointerId !== e.pointerId) return;
    const obszar = e.currentTarget;
    obszar.scrollLeft = stan.startScrollLeft - (e.clientX - stan.startX);
    obszar.scrollTop = stan.startScrollTop - (e.clientY - stan.startY);
  };

  const zakonczPrzeciaganie = (e: ReactPointerEvent<HTMLDivElement>) => {
    const stan = przeciaganieRef.current;
    if (!stan || stan.pointerId !== e.pointerId) return;
    przeciaganieRef.current = null;
    ustawPrzeciaganie(false);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    }
  };

  if (!wpis) return null;

  const wymTylu = wymiaryTyluKarty(wpis);
  const ostrzezenia = problemyKarty(wpis, renderPrzodu(wpis));
  const komunikatInnyRozmiar =
    wymTylu?.innyRozmiar && wpis.szablon
      ? t('karty.podglad.tylInnyRozmiar', {
          tyl: opisRozmiaru(wymTylu),
          przod: opisRozmiaru(wymiaryKarty(wpis.szablon, wpis.karta)),
        })
      : undefined;
  const szerPrzoduMm = Math.round(szerokoscPrzoduMm(wpis) * skala * 100) / 100;
  const szerTyluMm = Math.round(szerokoscTyluMm(wpis) * skala * 100) / 100;
  const tytul = `${wpis.etykieta} (${indeks + 1} / ${wpisy.length})`;

  return (
    <OknoModalne tytul={tytul} zamknij={zamknij} klasa="karty-ui2-podglad-dialog">
      <div className="karty-ui2-podglad-okno" data-testid="okno-podgladu-karty">
        <div className="karty-ui2-podglad-pasek">
          <div className="karty-ui2-segmenty" role="tablist" aria-label={t('karty.strona')}>
            <button
              type="button"
              role="tab"
              className="karty-ui2-seg"
              aria-selected={strona === 'przod'}
              onClick={() => ustawStrone('przod')}
            >
              {t('karty.stronaPrzod')}
            </button>
            <button
              type="button"
              role="tab"
              className="karty-ui2-seg"
              aria-selected={strona === 'tyl'}
              onClick={() => ustawStrone('tyl')}
            >
              {t('karty.stronaTyl')}
            </button>
            <button
              type="button"
              role="tab"
              className="karty-ui2-seg"
              aria-selected={strona === 'obie'}
              onClick={() => ustawStrone('obie')}
            >
              {t('karty.stronaObie')}
            </button>
          </div>

          <div className="karty-ui2-podglad-grupa">
            <button
              type="button"
              className="karty-ui2-podglad-btn"
              aria-label={t('karty.podglad.pomniejsz')}
              title={t('karty.podglad.pomniejszSkrot')}
              disabled={skala <= SKALA_MIN}
              onClick={() => zmienSkaleZKotwica((s) => zmienSkale(s, -1), { tryb: 'srodek' })}
            >
              −
            </button>
            <span className="karty-ui2-podglad-skala" data-testid="podglad-skala">
              {Math.round(skala * 100)}%
            </span>
            <button
              type="button"
              className="karty-ui2-podglad-btn"
              aria-label={t('karty.podglad.powieksz')}
              title={t('karty.podglad.powiekszSkrot')}
              disabled={skala >= SKALA_MAKS}
              onClick={() => zmienSkaleZKotwica((s) => zmienSkale(s, 1), { tryb: 'srodek' })}
            >
              +
            </button>
            <button
              type="button"
              className="karty-ui2-podglad-btn"
              title={t('karty.podglad.rzeczywistyRozmiarSkrot')}
              onClick={() => zmienSkaleZKotwica(() => SKALA_DOMYSLNA, { tryb: 'srodek' })}
            >
              {t('karty.podglad.rzeczywistyRozmiar')}
            </button>
          </div>

          <div className="karty-ui2-podglad-grupa">
            <button
              type="button"
              className="karty-ui2-podglad-btn"
              aria-label={t('karty.podglad.poprzednia')}
              title={t('karty.podglad.poprzedniaSkrot')}
              disabled={!maPoprzednia}
              onClick={() => przejdzDo(-1)}
            >
              ←
            </button>
            <button
              type="button"
              className="karty-ui2-podglad-btn"
              aria-label={t('karty.podglad.nastepna')}
              title={t('karty.podglad.nastepnaSkrot')}
              disabled={!maNastepna}
              onClick={() => przejdzDo(1)}
            >
              →
            </button>
          </div>
        </div>

        <div
          ref={obszarRef}
          className="karty-ui2-podglad-obszar"
          data-testid="podglad-obszar"
          data-przeciaganie={przeciaganie ? 'true' : undefined}
          onPointerDown={naPointerDown}
          onPointerMove={naPointerMove}
          onPointerUp={zakonczPrzeciaganie}
          onPointerCancel={zakonczPrzeciaganie}
          onLostPointerCapture={zakonczPrzeciaganie}
        >
          <div className="karty-ui2-podglad-scena" data-testid="podglad-scena">
            <div ref={kartyRef} className="karty-ui2-podglad-karty" data-testid="podglad-karty">
              {(strona === 'przod' || strona === 'obie') && (
                <div
                  className="karty-ui2-svg-box karty-ui2-podglad-karta"
                  data-testid="modal-podglad-przod"
                  style={{ width: `${szerPrzoduMm}mm` }}
                  dangerouslySetInnerHTML={{ __html: svgPrzodu(wpis, SUFIKS_PODGLADU) }}
                />
              )}
              {(strona === 'tyl' || strona === 'obie') &&
                (wpis.rewers ? (
                  <div
                    className="karty-ui2-svg-box karty-ui2-podglad-karta"
                    data-testid="modal-podglad-tyl"
                    style={{ width: `${szerTyluMm}mm` }}
                    dangerouslySetInnerHTML={{ __html: svgTylu(wpis, SUFIKS_PODGLADU) }}
                  />
                ) : (
                  <div
                    className="karty-ui2-svg-box karty-ui2-podglad-karta"
                    data-testid="modal-podglad-tyl"
                    style={{ width: `${szerTyluMm}mm` }}
                  >
                    <span className="karty-ui2-brak-tylu">{t('karty.brakTyluPodglad')}</span>
                  </div>
                ))}
            </div>
          </div>
        </div>

        {(ostrzezenia.length > 0 || komunikatInnyRozmiar) && (
          <ul
            className="karty-ui2-podglad-ostrzezenia"
            role="alert"
            aria-label={t('karty.podglad.ostrzezenia')}
            data-testid="podglad-ostrzezenia"
          >
            {ostrzezenia.map((o, i) => (
              <li key={i}>{o.tekst}</li>
            ))}
            {komunikatInnyRozmiar && (
              <li data-komunikat="karta-inny-rozmiar">{komunikatInnyRozmiar}</li>
            )}
          </ul>
        )}
      </div>
    </OknoModalne>
  );
}
