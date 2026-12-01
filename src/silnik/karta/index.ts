/**
 * Renderowanie karty do sceny (podgląd SVG i PDF). Części:
 * `typy.ts` – typy wyniku i kontekstu, `dane.ts` – wartości pól z danych, `pomocnicze.ts` – obrys
 * i dopasowanie tekstu, `renderuj.ts` – `renderujKarte`, `rewers.ts` – rewers i pola wspólne,
 * `ksztalty.ts` – ramka, figury i obramowania, `pole.ts` – pomiar i rysowanie pól, `tabela.ts`,
 * `obraz.ts`. Ten plik eksportuje to samo co dawny `silnik/karta.ts`.
 */

export { MIN_DPI_DRUKARNI } from './typy';
export type {
  InformacjaOObrazie,
  KontynuowanyTekst,
  KontekstRenderowania,
  OpcjeRenderowaniaKarty,
  Ostrzezenie,
  StanPolaTekstu,
  WyrenderowanaKarta,
} from './typy';
export {
  zastepczyProstokat,
  daneZParametrami,
  napis,
  ukryteOdmianyPrzelacznikow,
  wartoscPola,
  czyPuste,
  trescPolaTekstowego,
  MAKS_ZNACZNIKOW,
  liczbaZnacznikow,
} from './dane';
export { osieLinii, pelnaGrubosc } from './pomocnicze';
export { renderujKarte } from './renderuj';
export { kluczPolaPrzodu, wspolneKluczeRewersu, renderujRewers } from './rewers';
export { konturKsztaltu, konturRombu, konturScietego } from './ksztalty';
export { efektywneDpiObrazu, normalizujUstawieniaObrazu, wolnyObszar } from './obraz';
