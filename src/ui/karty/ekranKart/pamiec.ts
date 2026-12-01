import { type KolumnaDanych } from '../../../dane/edycja';
import {
  korzenieSzablonu,
  polaDrzewa,
  type Karta,
  type PoleObraz,
  type Rewers,
  type Szablon,
  type Talia,
} from '../../../model/szablon';
import {
  MIN_DPI_DRUKARNI,
  renderujKarte,
  type KontekstRenderowania,
  type Ostrzezenie,
  type WyrenderowanaKarta,
} from '../../../silnik/karta';

/** Pamięć renderów kart kroku Karty i pomocnicze funkcje bez stanu. */

export interface WpisKarty {
  talia: Talia;
  karta: Karta;
  szablon: Szablon | undefined;
  rewers: Rewers | undefined;
  etykieta: string;
}

/**
 * Render przodu raz na kartę, szablon i kontekst (kafelek, podgląd w panelu, stan pól tekstu).
 * Klucz – obiekt karty (niezmienny); zmiana karty, szablonu albo zasobów rysuje kartę od nowa.
 */
export const pamiecRenderu = new WeakMap<
  Karta,
  { szablon: Szablon; ctx: KontekstRenderowania; wynik: WyrenderowanaKarta | undefined }
>();

export function renderPrzoduZPamieci(
  w: Pick<WpisKarty, 'karta' | 'szablon'>,
  ctx: KontekstRenderowania,
): WyrenderowanaKarta | undefined {
  if (!w.szablon) return undefined;
  const zapis = pamiecRenderu.get(w.karta);
  if (zapis && zapis.szablon === w.szablon && zapis.ctx === ctx) return zapis.wynik;
  let wynik: WyrenderowanaKarta | undefined;
  try {
    wynik = renderujKarte(w.szablon, w.karta, ctx);
  } catch {
    wynik = undefined;
  }
  pamiecRenderu.set(w.karta, { szablon: w.szablon, ctx, wynik });
  return wynik;
}

export let pamiecDpi:
  { szablon: Szablon; ctx: KontekstRenderowania; klucz: string; wynik: Ostrzezenie[] } | undefined;

/**
 * Ostrzeżenia o obrazach poniżej 300 dpi aktywnej karty. Pamięć zależy tylko od obrazów, kadrów
 * i rozmiaru karty – pisanie w polach tekstowych nie rysuje karty drugi raz.
 */
export function ostrzezeniaDpiZPamieci(
  w: Pick<WpisKarty, 'karta' | 'szablon'>,
  kluczeObrazow: readonly string[],
  ctx: KontekstRenderowania,
): Ostrzezenie[] {
  if (!w.szablon) return [];
  const klucz = JSON.stringify([
    w.karta.id,
    kluczeObrazow.map((k) => w.karta.dane[k] ?? ''),
    w.karta.obrazy ?? null,
    w.karta.rozmiar ?? null,
  ]);
  const zapis = pamiecDpi;
  if (zapis && zapis.szablon === w.szablon && zapis.ctx === ctx && zapis.klucz === klucz)
    return zapis.wynik;
  let wynik: Ostrzezenie[];
  try {
    wynik = renderujKarte(w.szablon, w.karta, ctx, { minDpi: MIN_DPI_DRUKARNI }).ostrzezenia.filter(
      (o) => o.komunikat === 'niska-rozdzielczosc-obrazu',
    );
  } catch {
    wynik = [];
  }
  pamiecDpi = { szablon: w.szablon, ctx, klucz, wynik };
  return wynik;
}

/**
 * Pole obrazu szablonu o danym kluczu – pierwsze w dowolnym wariancie układu. Kadr (`Karta.obrazy`)
 * jest według id pola, więc przy kilku polach z jednym kluczem panel edytuje pierwsze (jak dawny
 * Edytor kart).
 */
export function poleObrazu(s: Szablon | undefined, klucz: string): PoleObraz | undefined {
  if (!s) return undefined;
  for (const k of korzenieSzablonu(s))
    for (const p of polaDrzewa(k)) if (p.typ === 'obraz' && p.klucz === klucz) return p;
  return undefined;
}

export const wielowierszowa = (kol: KolumnaDanych): boolean =>
  kol.typPola === 'tekst' && kol.wieleWierszy !== false && kol.klucz !== 'nazwa';

export function unikalneIdKarty(talie: readonly Talia[]): string {
  const uzyte = new Set(talie.flatMap((tl) => tl.karty.map((k) => k.id)));
  let n = uzyte.size + 1;
  while (uzyte.has(`k-${n}`)) n++;
  return `k-${n}`;
}
