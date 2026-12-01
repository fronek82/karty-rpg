import type { Arkusz } from '../../../model/arkusz';
import type { Dispatch } from 'react';
import type { GrupaPaskaBocznego } from '../../ui2/PasekBoczny';
import type { KartaNaKartce } from '../../../dane/kartka';
import type { Kartka } from './wspolne';
import type { KontekstKartki } from '../../../dane/kartka';
import { MAX_POWIEKSZENIA } from '../powiekszenie';
import { MIN_POWIEKSZENIA } from '../powiekszenie';
import { OknoStartuMausritter } from '../OknoStartuMausritter';
import type { Pakiet } from '../../../pakiety/typy';
import { PasekBoczny } from '../../ui2/PasekBoczny';
import type { Polozenie } from '../../../dane/kartka';
import type { Projekt } from '../../../model/projekt';
import type { ReactNode } from 'react';
import type { RefObject } from 'react';
import type { SetStateAction } from 'react';
import type { TypKarty } from '../../../pakiety/typy';
import type { ZasobyPakietu } from '../../zasoby';
import type { Zaznaczenie } from './wspolne';
import { dodajKarteWSlocie } from '../../../dane/kartka';
import { ikonaTypuMausritter } from '../mausritterIkony';
import { kolejnePowiekszenie } from '../powiekszenie';
import { opisRozmiarowTypu } from '../mausritterIkony';
import { pierwszeWolneMiejsce } from '../siatkaMausritter';
import { t } from '../../../i18n';
import { tJesliJest } from '../../../i18n';
import { zajeteKafelki } from '../siatkaMausritter';
/** Układ Edytora kart Mausrittera: lewy pasek typów kart, zakładki arkuszy, kartka z paskiem stanu i prawy panel. */
export function UkladMausrittera(p: {
  aktywnaKartkaM: Kartka | undefined;
  kartkiRef: RefObject<HTMLDivElement | null>;
  kartyNaKartkach: Map<string, KartaNaKartce[]>;
  kontekst: (arkuszId: string) => KontekstKartki | undefined;
  nowaKartka: (() => void) | undefined;
  pakietGry: Pakiet | undefined;
  panel: ReactNode;
  pasekStanuRef: RefObject<HTMLDivElement | null>;
  powiekszenie: number;
  projekt: Projekt;
  renderujWidokKartki: (
    k: Kartka,
    wiele: boolean,
    pokazStron?: 'przody' | 'tyly' | 'oba',
  ) => React.JSX.Element;
  skrotyOtwarte: boolean;
  typyDlaKartki: (a: Arkusz) => TypKarty[];
  ustawAktywnyArkuszMausritter: Dispatch<SetStateAction<string | undefined>>;
  ustawMenu: (dane: ({ arkuszId: string } & Polozenie) | undefined) => void;
  ustawSkrotyOtwarte: Dispatch<SetStateAction<boolean>>;
  ustawToast: (x: { tekst: string; cofnij?: boolean } | undefined, zmian?: number) => void;
  ustawZazn: (z: Zaznaczenie) => void;
  wybierzGotowyUklad: (ukladId: string) => void;
  wyborStartuOtwarty: boolean;
  zamknijWyborStartu: () => void;
  zasoby: ZasobyPakietu | undefined;
  zmien: (f: (p: Projekt) => Projekt, opcje?: { klucz?: string }) => void;
  zmienPowiekszenie: (nowe: number, punkt?: { clientX: number; clientY: number }) => void;
}) {
  const {
    aktywnaKartkaM,
    kartkiRef,
    kartyNaKartkach,
    kontekst,
    nowaKartka,
    pakietGry,
    panel,
    pasekStanuRef,
    powiekszenie,
    projekt,
    renderujWidokKartki,
    skrotyOtwarte,
    typyDlaKartki,
    ustawAktywnyArkuszMausritter,
    ustawMenu,
    ustawSkrotyOtwarte,
    ustawToast,
    ustawZazn,
    wybierzGotowyUklad,
    wyborStartuOtwarty,
    zamknijWyborStartu,
    zasoby,
    zmien,
    zmienPowiekszenie,
  } = p;
  return (
    <div className="ui2-tresc">
      {aktywnaKartkaM &&
        (() => {
          const celKartka = aktywnaKartkaM;
          const typyM = typyDlaKartki(celKartka.arkusz);
          const dodajWTymTypie = (typId: string) => {
            const typ = typyM.find((x) => x.id === typId);
            const ctx = kontekst(celKartka.arkusz.id);
            const geom = celKartka.geometria;
            if (!typ || !ctx || !geom) return;
            const kartyStrony0 = (kartyNaKartkach.get(celKartka.arkusz.id) ?? []).filter(
              (x) => x.strona === 0,
            );
            const zajete = zajeteKafelki(kartyStrony0);
            const domyslnyRozmiar = typ.rozmiary[0] ?? { kolumny: 1, rzedy: 1 };
            const wolne = pierwszeWolneMiejsce(geom.siatka, domyslnyRozmiar, zajete);
            const celSlot = {
              strona: 0,
              kolumna: wolne?.kolumna ?? 0,
              rzad: wolne?.rzad ?? 0,
            };
            const w = typ.warianty[0]!;
            const opis = {
              szablonId: w.szablonId,
              rozmiary: typ.rozmiary,
              ...(w.dane ? { dane: w.dane } : {}),
            };
            const proba = dodajKarteWSlocie(projekt, celKartka.arkusz.id, celSlot, opis, ctx);
            if ('blad' in proba) {
              ustawToast({ tekst: t('kartka.nieMiesci') });
              return;
            }
            if (wyborStartuOtwarty) zamknijWyborStartu();
            zmien((p) => {
              const x = dodajKarteWSlocie(p, celKartka.arkusz.id, celSlot, opis, ctx);
              return 'projekt' in x ? x.projekt : p;
            });
            ustawZazn({ rodzaj: 'karty', arkuszId: celKartka.arkusz.id, ids: [proba.kartaId] });
          };
          const grupyM: GrupaPaskaBocznego[] = [
            {
              id: 'mausritter-typy',
              pozycje: typyM.map((typ) => ({
                id: typ.id,
                nazwa: tJesliJest(`typ.${typ.id}`) ?? typ.nazwa,
                podtytul: opisRozmiarowTypu(typ),
                ikona: ikonaTypuMausritter(typ.id),
                przeciagane: true,
                onKlik: () => dodajWTymTypie(typ.id),
                onPoczatekPrzeciagania: (e) => {
                  e.dataTransfer.setData('application/x-karty-typ', typ.id);
                  e.dataTransfer.setData('text/plain', typ.id);
                  e.dataTransfer.effectAllowed = 'copy';
                },
              })),
            },
          ];
          return (
            <PasekBoczny
              ekranId="mausritter"
              tytul={t('mausritter.dodajKarte')}
              grupy={grupyM}
              wskazowka={t('mausritter.wskazowkaDodaj')}
              domyslnieRozwiniety={false}
            />
          );
        })()}

      <div className="ui2-srodek">
        <div className="ui2-pasek-roboczy mausritter-ui2-zakladki">
          {projekt.arkusze.map((a, idx) => {
            const aktywna = a.id === aktywnaKartkaM?.arkusz.id;
            const etykieta = a.nazwa || t('mausritter.arkuszNumer', { numer: idx + 1 });
            return (
              <button
                key={a.id}
                type="button"
                aria-current={aktywna ? 'page' : undefined}
                className={`mausritter-ui2-zakladka${aktywna ? ' aktywna' : ''}`}
                onClick={() => {
                  ustawAktywnyArkuszMausritter(a.id);
                  ustawZazn(undefined);
                  ustawMenu(undefined);
                }}
              >
                {etykieta}
              </button>
            );
          })}
          {nowaKartka && (
            <button type="button" className="mausritter-ui2-dodaj-arkusz" onClick={nowaKartka}>
              ＋ {t('mausritter.dodajArkusz')}
            </button>
          )}
          {aktywnaKartkaM?.geometria &&
            (() => {
              const g = aktywnaKartkaM.geometria;
              const kartyArkusza = (kartyNaKartkach.get(aktywnaKartkaM.arkusz.id) ?? []).filter(
                (x) => x.strona === 0,
              );
              const zajete = zajeteKafelki(kartyArkusza).size;
              const razem = g.siatka.kolumny * g.siatka.rzedy;
              return (
                <span className="mausritter-ui2-licznik-pasek" data-testid="licznik-kafelkow">
                  {t('mausritter.licznikKafelkow', { zajete, razem })}
                </span>
              );
            })()}
        </div>

        <div
          className="kartki mausritter-ui2-obszar"
          ref={kartkiRef}
          style={{ '--powiekszenie': powiekszenie } as React.CSSProperties}
          data-powiekszone={powiekszenie > 1 || undefined}
        >
          {!zasoby && <p>{t('arkusze.wczytywanie')}</p>}
          {aktywnaKartkaM && renderujWidokKartki(aktywnaKartkaM, false)}
          {wyborStartuOtwarty && pakietGry && (
            <OknoStartuMausritter
              pakiet={pakietGry}
              kolumny={aktywnaKartkaM?.geometria?.siatka.kolumny ?? 10}
              rzedy={aktywnaKartkaM?.geometria?.siatka.rzedy ?? 7}
              onPusty={zamknijWyborStartu}
              onWybierzUklad={wybierzGotowyUklad}
            />
          )}
        </div>

        <div
          ref={pasekStanuRef}
          className="ui2-pasek-stanu mausritter-ui2-pasek-stanu"
          data-testid="pasek-stanu-mausritter"
        >
          <div className="mausritter-ui2-stan-lewo">
            <span>{t('mausritter.stanFormat')}</span>
            <span aria-hidden="true">·</span>
            <span>
              {aktywnaKartkaM?.geometria
                ? `${aktywnaKartkaM.geometria.siatka.kolumny} × ${aktywnaKartkaM.geometria.siatka.rzedy}`
                : '10 × 7'}
            </span>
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
              data-testid="dymek-skrotow-mausritter"
              aria-label={t('edytor.stan.skrotyTytul')}
            >
              <strong className="mausritter-ui2-dymek-tytul">{t('edytor.stan.skrotyTytul')}</strong>
              <dl className="mausritter-ui2-skroty-lista">
                <dt>{t('mausritter.skrot.kolko')}</dt>
                <dd>{t('mausritter.skrot.kolkoOpis')}</dd>
                <dt>{t('mausritter.skrot.klik')}</dt>
                <dd>{t('mausritter.skrot.klikOpis')}</dd>
                <dt>{t('mausritter.skrot.przeciagnij')}</dt>
                <dd>{t('mausritter.skrot.przeciagnijOpis')}</dd>
                <dt>← ↑ → ↓</dt>
                <dd>{t('mausritter.skrot.strzalkiOpis')}</dd>
                <dt>Ctrl+D</dt>
                <dd>{t('mausritter.skrot.duplikujOpis')}</dd>
                <dt>Del / Backspace</dt>
                <dd>{t('mausritter.skrot.usunOpis')}</dd>
                <dt>Ctrl+Z / Y</dt>
                <dd>{t('edytor.skrot.cofnijOpis')}</dd>
                <dt>Ctrl+S</dt>
                <dd>{t('edytor.skrot.zapiszOpis')}</dd>
                <dt>{t('mausritter.skrot.obraz')}</dt>
                <dd>{t('mausritter.skrot.obrazOpis')}</dd>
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
