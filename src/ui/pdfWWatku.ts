import type { WynikPdf, ZadaniePdf } from '../druk/budowaPdf';
import { t } from '../i18n';

/** Błąd przerwanej budowy PDF (np. po zamknięciu ekranu) – wołający go nie pokazuje. */
export const czyPrzerwano = (e: unknown): boolean =>
  e instanceof DOMException && e.name === 'AbortError';

const przerwano = () => new DOMException(t('arkusze.bladWorkera'), 'AbortError');

async function wWatkuGlownym(zadanie: ZadaniePdf, sygnal?: AbortSignal): Promise<WynikPdf> {
  const { zbudujPdfZRaportem } = await import('../druk/budowaPdf');
  const wynik = await zbudujPdfZRaportem(zadanie);
  // W wątku głównym nie da się przerwać budowy – wynik po przerwaniu jest odrzucany.
  if (sygnal?.aborted) throw przerwano();
  return wynik;
}

/**
 * PDF w workerze, żeby interfejs nie zamarzał. Gdy workera nie ma albo nie da się go uruchomić
 * (starsza przeglądarka, polityka bezpieczeństwa) – budowa w wątku głównym. Błąd budowy
 * zgłoszony przez działający worker jest błędem PDF (bez ponawiania). `sygnal` przerywa budowę
 * (worker jest zatrzymywany), np. po zamknięciu ekranu.
 */
export async function pdfWWatku(zadanie: ZadaniePdf, sygnal?: AbortSignal): Promise<WynikPdf> {
  if (sygnal?.aborted) throw przerwano();
  if (typeof Worker === 'undefined') return wWatkuGlownym(zadanie, sygnal);
  let worker: Worker;
  try {
    worker = new Worker(new URL('../druk/pdf.worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return wWatkuGlownym(zadanie, sygnal);
  }
  let przerwij: (() => void) | undefined;
  try {
    const wynik = await new Promise<WynikPdf | { blad: string } | 'bez-workera'>((ok, nie) => {
      przerwij = () => nie(przerwano());
      sygnal?.addEventListener('abort', przerwij);
      worker.onmessage = (
        e: MessageEvent<{ bajty?: Uint8Array; pominieteObrazy?: string[]; blad?: string }>,
      ) =>
        ok(
          e.data.bajty
            ? { bajty: e.data.bajty, pominieteObrazy: e.data.pominieteObrazy ?? [] }
            : { blad: e.data.blad ?? t('arkusze.bladWorkera') },
        );
      // Błąd ładowania skryptu workera (przed jakąkolwiek odpowiedzią) – ścieżka zapasowa.
      worker.onerror = (e) => {
        e.preventDefault();
        ok('bez-workera');
      };
      worker.postMessage(zadanie);
    });
    if (wynik === 'bez-workera') return wWatkuGlownym(zadanie, sygnal);
    if ('blad' in wynik) throw new Error(wynik.blad);
    return wynik;
  } finally {
    if (przerwij) sygnal?.removeEventListener('abort', przerwij);
    worker.terminate();
  }
}
