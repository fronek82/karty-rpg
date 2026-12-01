import type { Mm } from '../model/jednostki';
import type { TytulArkusza } from '../model/arkusz';
import type { StylTekstu } from '../model/szablon';
import type { Prostokat } from '../model/geometria';
import type { RejestrCzcionek } from '../silnik/czcionki';
import type { DefinicjaGlifu, ElementSceny } from '../silnik/scena';
import { tekstNaScene, ulozTekst } from '../silnik/tekst';

/** Napisy arkusza: tytuł, nagłówki i opisy grup, numery na wydruku testowym. */

export interface Napis {
  elementy: ElementSceny[];
  glify: Record<string, DefinicjaGlifu>;
  szer: Mm;
  wys: Mm;
}

export function napis(
  tekst: string,
  styl: StylTekstu,
  szer: Mm | undefined,
  czcionki: RejestrCzcionek,
): Napis {
  const glify: Record<string, DefinicjaGlifu> = {};
  if (tekst.trim() === '') return { elementy: [], glify, szer: 0, wys: 0 };
  const u = ulozTekst([{ tekst, styl }], szer, czcionki);
  const ramka = { x: 0, y: 0, szer: szer ?? u.szerokosc, wys: u.wysokosc };
  const elementy = tekstNaScene(
    u,
    ramka,
    styl.wyrownanie ?? 'lewo',
    'poczatek',
    glify,
    styl.obwodka,
  );
  return { elementy, glify, szer: u.szerokosc, wys: u.wysokosc };
}

/**
 * Tytuł nie dłuższy niż `limit` (mm): dłuższy jest zmniejszany (kilka przybliżeń – szerokość nie
 * musi rosnąć liniowo z rozmiarem). `miesci` – czy po dopasowaniu mieści się w limicie.
 */
export function dopasujTytul(
  tt: TytulArkusza,
  tytul: Napis,
  limit: Mm,
  czcionki: RejestrCzcionek,
): { tytul: Napis; rozmiar: Mm; miesci: boolean } {
  let wynik = tytul;
  let rozmiar = tt.styl.rozmiar;
  if (limit <= 0) return { tytul, rozmiar, miesci: false };
  if (tytul.szer > limit) {
    let skala = 1;
    for (let i = 0; i < 4 && wynik.szer > limit + 1e-6 && skala > 0.25; i++) {
      skala = Math.max(0.25, skala * (limit / wynik.szer) * (i === 0 ? 1 : 0.995));
      const styl = { ...tt.styl, rozmiar: tt.styl.rozmiar * skala };
      wynik = napis(tt.tekst, styl, undefined, czcionki);
      rozmiar = styl.rozmiar;
    }
  }
  return { tytul: wynik, rozmiar, miesci: wynik.szer <= limit + 1e-6 };
}

export function poleNapisu(n: { szer: Mm; wys: Mm }, x: Mm, y: Mm, pion = false): Prostokat {
  return pion ? { x, y: y - n.szer, szer: n.wys, wys: n.szer } : { x, y, szer: n.szer, wys: n.wys };
}
