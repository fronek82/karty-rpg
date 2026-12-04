import { useEffect, useRef, useState } from 'react';
import { t } from '../../../i18n';
import { wymiaryKarty } from '../../../model/szablon';
import { type WyrenderowanaKarta } from '../../../silnik/karta';
import { OknoModalne } from '../../OknoModalne';
import type { WpisKarty } from './pamiec';
import { problemyKarty } from './porzadekKart';
import type { StronaKart } from './typy';

const SKALA_MIN = 0.25;
const SKALA_MAKS = 8;
const SKALA_DOMYSLNA = 1;
const KROK_SKALI = 1.25;
const SUFIKS_PODGLADU = 'm';

function zmienSkale(obecna: number, kierunek: 1 | -1): number {
  const nowa = kierunek > 0 ? obecna * KROK_SKALI : obecna / KROK_SKALI;
  const ograniczona = Math.min(SKALA_MAKS, Math.max(SKALA_MIN, nowa));
  return Math.round(ograniczona * 100) / 100;
}

function szerokoscPrzoduMm(wpis: WpisKarty): number {
  if (wpis.szablon) return wymiaryKarty(wpis.szablon, wpis.karta).szer;
  if (wpis.rewers) return wpis.rewers.rozmiar.szerokosc;
  return 63;
}

function szerokoscTyluMm(wpis: WpisKarty): number {
  if (wpis.rewers) return wpis.rewers.rozmiar.szerokosc;
  return szerokoscPrzoduMm(wpis);
}

/**
 * Okno powiększonego podglądu karty (na wspólnym `OknoModalne`):
 * przełącznik Przód / Tył / Obie, powiększenie (kółko, +/−, 1:1 w mm), nawigacja ← / →
 * po widocznych kartach oraz lista ostrzeżeń z nazwami pól.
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
  const obszarRef = useRef<HTMLDivElement>(null);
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

  // Kółko myszy nad podglądem przybliża/oddala (niepasywny listener z preventDefault).
  useEffect(() => {
    const el = obszarRef.current;
    if (!el) return;
    const naKolko = (e: WheelEvent) => {
      e.preventDefault();
      if (e.deltaY === 0) return;
      ustawSkale((s) => zmienSkale(s, e.deltaY < 0 ? 1 : -1));
    };
    el.addEventListener('wheel', naKolko, { passive: false });
    return () => el.removeEventListener('wheel', naKolko);
  }, []);

  // Skróty klawiaturowe w oknie: ←/→ zmieniają kartę, +/− skalę. Esc obsługuje OknoModalne.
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
        ustawSkale((s) => zmienSkale(s, 1));
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        ustawSkale((s) => zmienSkale(s, -1));
      }
    };
    window.addEventListener('keydown', naKlawisz);
    return () => window.removeEventListener('keydown', naKlawisz);
  }, [indeks, wpisy]);

  if (!wpis) return null;

  const ostrzezenia = problemyKarty(wpis, renderPrzodu(wpis));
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
              disabled={skala <= SKALA_MIN}
              onClick={() => ustawSkale((s) => zmienSkale(s, -1))}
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
              disabled={skala >= SKALA_MAKS}
              onClick={() => ustawSkale((s) => zmienSkale(s, 1))}
            >
              +
            </button>
            <button
              type="button"
              className="karty-ui2-podglad-btn"
              onClick={() => ustawSkale(SKALA_DOMYSLNA)}
            >
              {t('karty.podglad.rzeczywistyRozmiar')}
            </button>
          </div>

          <div className="karty-ui2-podglad-grupa">
            <button
              type="button"
              className="karty-ui2-podglad-btn"
              aria-label={t('karty.podglad.poprzednia')}
              disabled={!maPoprzednia}
              onClick={() => przejdzDo(-1)}
            >
              ←
            </button>
            <button
              type="button"
              className="karty-ui2-podglad-btn"
              aria-label={t('karty.podglad.nastepna')}
              disabled={!maNastepna}
              onClick={() => przejdzDo(1)}
            >
              →
            </button>
          </div>
        </div>

        <div ref={obszarRef} className="karty-ui2-podglad-obszar">
          <div className="karty-ui2-podglad-scena">
            {(strona === 'przod' || strona === 'obie') && (
              <div
                className="karty-ui2-svg-box karty-ui2-podglad-karta"
                data-testid="modal-podglad-przod"
                style={{ width: `${szerPrzoduMm}mm` }}
                dangerouslySetInnerHTML={{ __html: svgPrzodu(wpis, SUFIKS_PODGLADU) }}
              />
            )}
            {(strona === 'tyl' || strona === 'obie') && (
              <div
                className="karty-ui2-svg-box karty-ui2-podglad-karta"
                data-testid="modal-podglad-tyl"
                style={{ width: `${szerTyluMm}mm` }}
              >
                {wpis.rewers ? (
                  <div dangerouslySetInnerHTML={{ __html: svgTylu(wpis, SUFIKS_PODGLADU) }} />
                ) : (
                  <span className="karty-ui2-brak-tylu">{t('karty.brakTyluPodglad')}</span>
                )}
              </div>
            )}
          </div>
        </div>

        {ostrzezenia.length > 0 && (
          <ul
            className="karty-ui2-podglad-ostrzezenia"
            role="alert"
            aria-label={t('karty.podglad.ostrzezenia')}
            data-testid="podglad-ostrzezenia"
          >
            {ostrzezenia.map((o, i) => (
              <li key={i}>{o.tekst}</li>
            ))}
          </ul>
        )}
      </div>
    </OknoModalne>
  );
}
