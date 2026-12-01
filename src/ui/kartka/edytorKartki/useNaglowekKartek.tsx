import type { FormatObrazu } from '../../eksportObrazow';
import type { useStrazWyjscia } from '../../zapisReczny';
import type { ZasobyPakietu } from '../../zasoby';
import { t } from '../../../i18n';
import type { Projekt } from '../../../model/projekt';
import type { ProjektWEdycji } from '../../useProjekt';
import { MenuPobierz } from '../MenuPobierz';
import { NaglowekProjektu } from '../../ui2/NaglowekProjektu';

/** Nagłówek projektu dla Mausrittera i ekranu Druk (kroki, zapis, pobieranie). */
export function useNaglowekKartek(w: {
  czyMausritter: boolean;
  druk: boolean;
  edycja: ProjektWEdycji;
  pobierzObrazy: (rodzaj: 'strony' | 'karty', format: FormatObrazu) => Promise<void>;
  pobierzPdf: () => Promise<void>;
  pokazKartke: string | undefined;
  projekt: Projekt;
  sprawdzWyjscie: ReturnType<typeof useStrazWyjscia>['sprawdzWyjscie'];
  statusPdf: string;
  wTle: (f: () => Promise<void>) => void;
  zajete: boolean;
  zasoby: ZasobyPakietu | undefined;
  zmien: (f: (p: Projekt) => Projekt, opcje?: { klucz?: string }) => void;
}) {
  const {
    czyMausritter,
    druk,
    edycja,
    pobierzObrazy,
    pobierzPdf,
    pokazKartke,
    projekt,
    sprawdzWyjscie,
    statusPdf,
    wTle,
    zajete,
    zasoby,
    zmien,
  } = w;
  // --- Widok.
  const idProjektuUrl = encodeURIComponent(projekt.id);
  const adresDruku = pokazKartke
    ? `#/projekt/${idProjektuUrl}/drukuj/${encodeURIComponent(pokazKartke)}`
    : `#/projekt/${idProjektuUrl}/drukuj`;

  const stanZapisuUi2 =
    edycja.zapis.stan === 'zapisywanie'
      ? 'zapisywanie'
      : edycja.niezapisane
        ? 'niezapisane'
        : 'zapisano';

  const naglowekProjektu =
    czyMausritter || druk ? (
      <NaglowekProjektu
        nazwaProjektu={projekt.nazwa}
        edycjaNazwy={{
          wartosc: projekt.nazwa,
          etykieta: t('kartka.nazwaProjektu'),
          onChange: (wartosc) =>
            zmien((p) => ({ ...p, nazwa: wartosc, zmieniono: new Date().toISOString() }), {
              klucz: 'nazwa',
            }),
        }}
        mausritter={czyMausritter}
        aktywnyKrok={druk ? 'druk' : 'mausritter'}
        kroki={
          czyMausritter
            ? [
                {
                  id: 'mausritter',
                  numer: 1,
                  etykieta: t('ui2.krok.kartyNaArkuszach'),
                  href: `#/projekt/${idProjektuUrl}`,
                },
                {
                  id: 'druk',
                  numer: 2,
                  etykieta: t('ui2.krok.druk'),
                  href: adresDruku,
                },
              ]
            : [
                {
                  id: 'karty',
                  numer: 1,
                  etykieta: t('ui2.krok.karty'),
                  href: `#/projekt/${idProjektuUrl}/karty`,
                },
                {
                  id: 'druk',
                  numer: 2,
                  etykieta: t('ui2.krok.druk'),
                  href: adresDruku,
                },
              ]
        }
        hrefPowrotu="#/"
        onNawiguj={sprawdzWyjscie}
        mozeCofnac={edycja.mozeCofnac}
        mozePonowic={edycja.mozePonowic}
        onCofnij={edycja.cofnij}
        onPonow={edycja.ponow}
        stanZapisu={stanZapisuUi2}
        onZapisz={edycja.zapiszTeraz}
        dodatkowe={
          druk && statusPdf ? (
            <span role="status" aria-live="polite" className="status-pdf">
              {statusPdf}
            </span>
          ) : undefined
        }
        akcjaGlowna={
          druk ? (
            <MenuPobierz
              wylaczone={!zasoby || zajete}
              pobierz={(co) =>
                wTle(() =>
                  co.rodzaj === 'pdf' ? pobierzPdf() : pobierzObrazy(co.rodzaj, co.format),
                )
              }
            />
          ) : (
            {
              etykieta: t('ui2.akcja.doDruku'),
              href: adresDruku,
            }
          )
        }
      />
    ) : null;
  return { naglowekProjektu };
}
