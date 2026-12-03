import { kolumnySzablonu } from '../../../dane/edycja';
import { czyKontener, wszystkieWezly, type Szablon } from '../../../model/szablon';
import { type WyrenderowanaKarta } from '../../../silnik/karta';
import { tekstOstrzezenia } from '../../ostrzezenia';
import type { WpisKarty } from './pamiec';

/** Czyste funkcje porządkowania, grupowania i opisywania ostrzeżeń kart w kroku Karty. */

export type KierunekSortowania = 'rosnaco' | 'malejaco';

export interface OstrzezenieKarty {
  pole: string;
  tekst: string;
}

export interface PoleSortowania {
  klucz: string;
  nazwa: string;
}

export interface GrupaWpisow<T = WpisKarty> {
  wartosc: string;
  wpisy: T[];
}

const OPCJE_POROWNANIA: Intl.CollatorOptions = { numeric: true, sensitivity: 'base' };

function nazwaZKlucza(klucz: string): string {
  return klucz.charAt(0).toUpperCase() + klucz.slice(1);
}

function nazwyPolSzablonu(szablon: Szablon | undefined): {
  poId: Map<string, string>;
  poKluczu: Map<string, string>;
} {
  const poId = new Map<string, string>();
  const poKluczu = new Map<string, string>();
  if (!szablon) return { poId, poKluczu };

  for (const kol of kolumnySzablonu(szablon)) {
    poKluczu.set(kol.klucz, kol.nazwa);
  }

  for (const w of wszystkieWezly(szablon)) {
    if (poId.has(w.id)) continue;
    const nazwa = w.nazwa?.trim();
    if (nazwa) {
      poId.set(w.id, nazwa);
      continue;
    }
    if (czyKontener(w)) {
      const klucz = w.przelacznik?.klucz;
      if (klucz) poId.set(w.id, poKluczu.get(klucz) ?? nazwaZKlucza(klucz));
      continue;
    }
    if (w.klucz) {
      poId.set(w.id, poKluczu.get(w.klucz) ?? nazwaZKlucza(w.klucz));
      continue;
    }
    if (
      (w.typ === 'tekst' || w.typ === 'wartosc') &&
      typeof w.etykieta?.tekst === 'string' &&
      w.etykieta.tekst.trim()
    ) {
      poId.set(w.id, w.etykieta.tekst.trim());
    }
  }

  return { poId, poKluczu };
}

/**
 * Lista ostrzeżeń wyrenderowanej karty z nazwą/etykietą pola z szablonu (gdy brak – surowe id pola).
 * Treść każdego ostrzeżenia pochodzi z `tekstOstrzezenia`.
 */
export function ostrzezeniaKarty(
  wynik: WyrenderowanaKarta | undefined,
  szablon: Szablon | undefined,
): OstrzezenieKarty[] {
  if (!wynik || wynik.ostrzezenia.length === 0) return [];
  const { poId, poKluczu } = nazwyPolSzablonu(szablon);
  // Puste pole obrazu to nie problem – silnik zgłasza je jako `brak-obrazu` bez zasobu.
  const istotne = wynik.ostrzezenia.filter(
    (o) => !(o.komunikat === 'brak-obrazu' && !o.szczegoly?.trim()),
  );
  return istotne.map((o) => {
    const nazwaPola = poId.get(o.pole) ?? poKluczu.get(o.pole) ?? o.pole;
    return {
      pole: nazwaPola,
      tekst: tekstOstrzezenia({ ...o, pole: nazwaPola }),
    };
  });
}

/**
 * Stabilne sortowanie wpisów według wartości `karta.dane[pole]` (z obsługą liczb i języka polskiego).
 * Gdy `pole` jest puste – zachowuje kolejność projektu. Puste wartości trafiają zawsze na koniec.
 */
export function uporzadkujWpisy<T extends Pick<WpisKarty, 'karta'>>(
  wpisy: readonly T[],
  opcje: { pole: string; kierunek: KierunekSortowania },
): T[] {
  const { pole, kierunek } = opcje;
  if (!pole) return [...wpisy];

  const mnoznik = kierunek === 'malejaco' ? -1 : 1;
  return [...wpisy].sort((a, b) => {
    const wa = (a.karta.dane[pole] ?? '').trim();
    const wb = (b.karta.dane[pole] ?? '').trim();
    if (!wa && !wb) return 0;
    if (!wa) return 1;
    if (!wb) return -1;
    return wa.localeCompare(wb, 'pl', OPCJE_POROWNANIA) * mnoznik;
  });
}

function taSamaWartoscGrupy(a: string, b: string): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return a.localeCompare(b, 'pl', OPCJE_POROWNANIA) === 0;
}

/**
 * Dzieli uporządkowaną listę kart na kolejne grupy o tej samej wartości wskazanego pola.
 * Pusta wartość tworzy grupę z `wartosc: ''`.
 */
export function grupyWpisow<T extends Pick<WpisKarty, 'karta'>>(
  wpisy: readonly T[],
  pole: string,
): GrupaWpisow<T>[] {
  if (wpisy.length === 0) return [];
  if (!pole) return [{ wartosc: '', wpisy: [...wpisy] }];

  const grupy: GrupaWpisow<T>[] = [];
  for (const wpis of wpisy) {
    const wartosc = (wpis.karta.dane[pole] ?? '').trim();
    const ostatnia = grupy[grupy.length - 1];
    if (ostatnia && taSamaWartoscGrupy(ostatnia.wartosc, wartosc)) {
      ostatnia.wpisy.push(wpis);
    } else {
      grupy.push({ wartosc, wpisy: [wpis] });
    }
  }
  return grupy;
}

/**
 * Lista pól tekstowych i liczbowych szablonów (bez obrazów, ikon i separatorów, bez duplikatów kluczy)
 * do wyboru pola sortowania/grupowania.
 */
export function polaDoSortowania(szablony: readonly Szablon[]): PoleSortowania[] {
  const widziane = new Set<string>();
  const wynik: PoleSortowania[] = [];
  for (const sz of szablony) {
    for (const kol of kolumnySzablonu(sz)) {
      if (kol.typPola === 'obraz' || kol.typPola === 'ikona' || kol.typPola === 'separator') {
        continue;
      }
      if (widziane.has(kol.klucz)) continue;
      widziane.add(kol.klucz);
      wynik.push({ klucz: kol.klucz, nazwa: kol.nazwa });
    }
  }
  return wynik;
}
