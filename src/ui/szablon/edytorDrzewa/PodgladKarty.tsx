import { znajdzWezel, type RodzajNowego } from '../../../dane/szablon';
import { t } from '../../../i18n';
import { czyKontener, type Szablon, type Wezel } from '../../../model/szablon';
import { tekstOstrzezenia } from '../../ostrzezenia';
import { nazwaWezla } from '../DrzewoSzablonu';
import { NakladkaSwobodna } from '../NakladkaSwobodna';
import { celSkalowania, type Cel } from '../swobodnyMysz';
import { useGestSwobodny } from '../useGestSwobodny';
import { MenuDodaj } from './MenuDodaj';
import { usePodglad } from './hooki';
import type { PodkladEdytora } from './typy';

/** Podgląd karty: SVG, podkład, obszary elementów, pusty stan, nakładka gestów i ostrzeżenia. */
export function PodgladKarty(p: {
  podglad: ReturnType<typeof usePodglad>;
  szablon: Szablon;
  szer: number;
  wys: number;
  kartaRef: React.RefObject<HTMLDivElement | null>;
  szerokoscPodgladu: string;
  promienKarty: number;
  gest: ReturnType<typeof useGestSwobodny>;
  przeciaganyRodzaj: RodzajNowego | undefined;
  nadKarta: boolean;
  ustawNadKarta: (v: boolean) => void;
  onUpuscNaKarte: (e: React.DragEvent<HTMLDivElement>) => void;
  podklad: PodkladEdytora | undefined;
  wezlyPoId: Map<string, Wezel>;
  aktywne: string[];
  wybierz: (x: string, dodajDo: boolean) => void;
  pustaKarta: boolean;
  dozwoloneRodzaje: readonly RodzajNowego[];
  dodaj: (r: RodzajNowego, pozycjaMm?: { x: number; y: number }) => void;
  przyciaganie: { siatka: number; obiekty: boolean; linie: boolean };
  prostokatUchwytow: Parameters<typeof NakladkaSwobodna>[0]['prostokat'];
  celUchwytow: ReturnType<typeof celSkalowania>;
  celeZazn: Cel[];
}) {
  const {
    podglad,
    szablon,
    szer,
    wys,
    kartaRef,
    szerokoscPodgladu,
    promienKarty,
    gest,
    przeciaganyRodzaj,
    nadKarta,
    ustawNadKarta,
    onUpuscNaKarte,
    podklad,
    wezlyPoId,
    aktywne,
    wybierz,
    pustaKarta,
    dozwoloneRodzaje,
    dodaj,
    przyciaganie,
    prostokatUchwytow,
    celUchwytow,
    celeZazn,
  } = p;
  return (
    <>
      {podglad && 'blad' in podglad ? (
        <p role="alert" className="uwaga">
          {t('szablon.bladPodgladu', { szczegoly: String(podglad.blad) })}
        </p>
      ) : (
        podglad && (
          <>
            <div
              ref={kartaRef}
              className={`karta-podgladu${przeciaganyRodzaj || nadKarta ? ' edytor-ui2-upusc-cel' : ''}`}
              role="group"
              aria-label={t('nakladka.opis')}
              tabIndex={0}
              style={{
                aspectRatio: `${szer} / ${wys}`,
                width: szerokoscPodgladu,
                touchAction: 'none',
                ...(promienKarty > 0
                  ? {
                      borderRadius: `${(promienKarty / szer) * 100}% / ${(promienKarty / wys) * 100}%`,
                    }
                  : {}),
              }}
              onPointerDown={gest.onPointerDown}
              onPointerMove={gest.onPointerMove}
              onPointerUp={gest.onPointerUp}
              onPointerCancel={gest.onPointerCancel}
              onLostPointerCapture={gest.onLostPointerCapture}
              onDragOver={(e) => {
                if (
                  przeciaganyRodzaj ||
                  e.dataTransfer.types.includes('application/x-karty-rodzaj') ||
                  e.dataTransfer.types.includes('text/plain')
                ) {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'copy';
                  if (!nadKarta) ustawNadKarta(true);
                }
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  ustawNadKarta(false);
                }
              }}
              onDrop={onUpuscNaKarte}
            >
              <div className="svg-opakowanie" dangerouslySetInnerHTML={{ __html: podglad.svg }} />
              {/* Podkład ze wzoru: nad kartą (tło karty jest kryjące), nie łapie kliknięć. */}
              {podklad?.podklad?.widoczny && podklad.adres && (
                <img
                  className="podklad-podgladu"
                  data-testid="podklad-podgladu"
                  src={podklad.adres}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  style={{ opacity: 1 - podklad.podklad.przezroczystosc / 100 }}
                />
              )}
              {/* Obszary elementów – większe pod spodem, żeby mniejsze dało się kliknąć. */}
              {[...podglad.wezly]
                .sort((a, b) => b.lokalne.szer * b.lokalne.wys - a.lokalne.szer * a.lokalne.wys)
                .map((w) => {
                  const wezel = wezlyPoId.get(w.id);
                  if (!wezel) return null;
                  const r = w.obrys
                    ? {
                        x: w.obrys.x - w.lokalne.szer / 2,
                        y: w.obrys.y - w.lokalne.wys / 2,
                        szer: w.lokalne.szer,
                        wys: w.lokalne.wys,
                      }
                    : w;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      tabIndex={-1}
                      className={`obszar-wezla${aktywne.includes(w.id) ? ' zaznaczony' : ''}${czyKontener(wezel) ? ' kontener' : ''}`}
                      data-obszar={w.id}
                      aria-label={nazwaWezla(wezel)}
                      style={{
                        left: `${(r.x / szer) * 100}%`,
                        top: `${(r.y / wys) * 100}%`,
                        width: `${(r.szer / szer) * 100}%`,
                        height: `${(r.wys / wys) * 100}%`,
                        ...(w.obrys ? { transform: `rotate(${w.obrys.kat}deg)` } : {}),
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        // Klik myszą obsługuje już `pointerdown` (zaznaczanie i przeciąganie);
                        // tu zostaje aktywacja z klawiatury i technologii asystujących.
                        if (e.detail === 0) wybierz(w.id, e.shiftKey);
                      }}
                    />
                  );
                })}
              {/* Pusty stan tylko w edytorze: warstwa HTML nad sceną – nie trafia do SVG,
                          PDF, PNG ani miniatur (te powstają ze sceny). */}
              {pustaKarta && (
                <div
                  className="pusta-karta-podgladu"
                  data-testid="pusty-stan-karty"
                  onPointerDown={(e) => e.stopPropagation()}
                >
                  <p>{t('szablon.pustaKartaPodglad')}</p>
                  <MenuDodaj
                    rodzaje={dozwoloneRodzaje}
                    dodaj={dodaj}
                    przycisk={{
                      tresc: '＋',
                      className: 'menu-dodaj-duzy',
                      etykieta: t('szablon.dodajElement'),
                      testId: 'dodaj-pusta-karta',
                    }}
                  />
                </div>
              )}
              <NakladkaSwobodna
                szer={szer}
                wys={wys}
                stan={gest.stan}
                siatka={przyciaganie.siatka}
                prostokat={prostokatUchwytow}
                obrot={celUchwytow?.lokalne ? celUchwytow.obrot : 0}
                uchwytDown={gest.onUchwytDown}
                uchwytKlawisz={(uch, e) => {
                  if (e.altKey || e.ctrlKey || e.metaKey) return;
                  if (gest.strzalkiUchwytu(uch, e)) {
                    e.preventDefault();
                    e.stopPropagation();
                  }
                }}
              />
            </div>
            {przeciaganyRodzaj && (
              <div className="edytor-ui2-upusc-podpowiedz" role="status">
                {t('edytor.upuscPodpowiedz', { nazwa: t(`wezel.${przeciaganyRodzaj}`) })}
              </div>
            )}
            {celeZazn.length === aktywne.length && celeZazn.some((c) => c.obrotPrzodkow !== 0) && (
              <p className="podpis" role="status">
                {t('nakladka.uchwytyNiedostepne')}
              </p>
            )}
            {podglad.ostrzezenia.length > 0 && (
              <ul className="ostrzezenia-karty">
                {podglad.ostrzezenia.map((o, i) => {
                  const w = znajdzWezel(szablon, o.pole);
                  return (
                    <li key={i}>{tekstOstrzezenia({ ...o, pole: w ? nazwaWezla(w) : o.pole })}</li>
                  );
                })}
              </ul>
            )}
          </>
        )
      )}
    </>
  );
}
