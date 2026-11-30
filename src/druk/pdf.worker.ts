/// <reference lib="webworker" />
import { zbudujPdfZRaportem, type ZadaniePdf } from './budowaPdf';

/** Worker PDF: budowa arkuszy i PDF poza wątkiem głównym – interfejs nie zamarza. */
self.onmessage = (e: MessageEvent<ZadaniePdf>) => {
  zbudujPdfZRaportem(e.data).then(
    ({ bajty, pominieteObrazy }) =>
      (self as unknown as Worker).postMessage({ bajty, pominieteObrazy }, [bajty.buffer]),
    (blad: unknown) =>
      (self as unknown as Worker).postMessage({
        blad: blad instanceof Error ? blad.message : String(blad),
      }),
  );
};
