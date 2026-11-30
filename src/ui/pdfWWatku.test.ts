import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ZadaniePdf } from '../druk/budowaPdf';
import { czyPrzerwano, pdfWWatku } from './pdfWWatku';

/** Atrapa workera: odpowiada podaną wiadomością (albo milczy, gdy `odpowiedz` jest pusta). */
function atrapaWorkera(odpowiedz?: unknown) {
  const zatrzymane: boolean[] = [];
  class Atrapa {
    onmessage?: (e: { data: unknown }) => void;
    onerror?: (e: { preventDefault: () => void }) => void;
    postMessage() {
      if (odpowiedz !== undefined) queueMicrotask(() => this.onmessage?.({ data: odpowiedz }));
    }
    terminate() {
      zatrzymane.push(true);
    }
  }
  vi.stubGlobal('Worker', Atrapa);
  return zatrzymane;
}

const zadanie = {} as ZadaniePdf;
afterEach(() => vi.unstubAllGlobals());

describe('pdfWWatku', () => {
  it('oddaje bajty i listę pominiętych obrazów; worker jest zatrzymany', async () => {
    const zatrzymane = atrapaWorkera({ bajty: new Uint8Array([1]), pominieteObrazy: ['o1'] });
    const wynik = await pdfWWatku(zadanie);
    expect(wynik).toEqual({ bajty: new Uint8Array([1]), pominieteObrazy: ['o1'] });
    expect(zatrzymane).toHaveLength(1);
  });

  it('błąd zgłoszony przez worker jest błędem PDF', async () => {
    atrapaWorkera({ blad: 'zepsute' });
    await expect(pdfWWatku(zadanie)).rejects.toThrow('zepsute');
  });

  it('przerwanie zatrzymuje worker i kończy się błędem przerwania', async () => {
    const zatrzymane = atrapaWorkera();
    const k = new AbortController();
    const obietnica = pdfWWatku(zadanie, k.signal);
    k.abort();
    const blad = await obietnica.catch((e: unknown) => e);
    expect(czyPrzerwano(blad)).toBe(true);
    expect(zatrzymane).toHaveLength(1);
  });
});
