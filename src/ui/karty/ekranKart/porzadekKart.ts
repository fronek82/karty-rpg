import { kolumnySzablonu } from '../../../dane/edycja';
import { niezgodnosc } from '../../../dane/zgodnosc';
import { t } from '../../../i18n';
import { czyKontener, wymiaryKarty, wszystkieWezly, type Szablon } from '../../../model/szablon';
import { type WyrenderowanaKarta } from '../../../silnik/karta';
import { poleKontynuacji } from '../../../silnik/kontynuacja';
import { tekstOstrzezenia } from '../../ostrzezenia';
import { przepelnionePoZmianie } from '../RozmiaryTekstu';
import type { WpisKarty } from './pamiec';
import type { KierunekSortowania } from './typy';

/** Czyste funkcje porządkowania, grupowania i opisywania ostrzeżeń kart w kroku Karty. */

export type { KierunekSortowania };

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
 * Pełna lista problemów karty: ostrzeżenia z silnika + przepełnienie po zmianie rozmiaru tekstu
 * (jeśli silnik nie zgłosił już `tekst-nie-miesci-sie`). Jedno źródło dla ⚠ na kafelku, filtra
 * „Tylko karty z problemami” i listy ostrzeżeń w oknie podglądu.
 */
export function problemyKarty(
  wpis: Pick<WpisKarty, 'karta' | 'szablon'>,
  wynik: WyrenderowanaKarta | undefined,
): OstrzezenieKarty[] {
  // Pole „Kontynuuj na następnej karcie” przechodzi na ciąg dalszy w druku – to nie jest ucięcie.
  const kontynuacja = wpis.szablon ? poleKontynuacji(wpis.szablon, wpis.karta)?.id : undefined;
  if (wynik && kontynuacja) {
    const ostrzezenia = wynik.ostrzezenia.filter(
      (o) => !(o.komunikat === 'tekst-nie-miesci-sie' && o.pole === kontynuacja),
    );
    wynik = { ...wynik, ostrzezenia };
  }
  const lista = ostrzezeniaKarty(wynik, wpis.szablon);
  const maPrzepelnienie =
    wynik?.ostrzezenia.some((o) => o.komunikat === 'tekst-nie-miesci-sie') ?? false;
  if (!maPrzepelnienie && przepelnionePoZmianie(wpis.szablon, wpis.karta, wynik?.polaTekstu)) {
    return [...lista, { pole: '', tekst: t('karty.rozmiar.nieMiesci') }];
  }
  return lista;
}

function porownajWartosci(a: string, b: string, kierunek: KierunekSortowania): number {
  const wa = a.trim();
  const wb = b.trim();
  if (!wa && !wb) return 0;
  if (!wa) return 1;
  if (!wb) return -1;
  const mnoznik = kierunek === 'malejaco' ? -1 : 1;
  return wa.localeCompare(wb, 'pl', OPCJE_POROWNANIA) * mnoznik;
}

/**
 * Stabilne porządkowanie wpisów: gdy ustawione jest `grupuj`, najpierw układa według wartości pola
 * grupowania (rosnąco, puste na końcu), a w obrębie grupy według `pole` (lub zachowuje kolejność
 * projektu, gdy `pole` jest puste). Puste wartości trafiają zawsze na koniec.
 */
export function uporzadkujWpisy<T extends Pick<WpisKarty, 'karta'>>(
  wpisy: readonly T[],
  opcje: { pole: string; kierunek: KierunekSortowania; grupuj?: string },
): T[] {
  const { pole, kierunek } = opcje;
  const grupuj = opcje.grupuj ?? '';
  if (!pole && !grupuj) return [...wpisy];

  return [...wpisy].sort((a, b) => {
    if (grupuj) {
      const cmpGrupy = porownajWartosci(
        a.karta.dane[grupuj] ?? '',
        b.karta.dane[grupuj] ?? '',
        'rosnaco',
      );
      if (cmpGrupy !== 0) return cmpGrupy;
    }
    if (pole) {
      return porownajWartosci(a.karta.dane[pole] ?? '', b.karta.dane[pole] ?? '', kierunek);
    }
    return 0;
  });
}

/**
 * Układa wpisy w kolejności podanej przez zamrożoną listę identyfikatorów.
 * Karty spoza listy (np. nowo dodane) trafiają na koniec w swojej dotychczasowej kolejności;
 * identyfikatory nieobecne w `wpisy` są pomijane.
 */
export function wedlugKolejnosci<T extends Pick<WpisKarty, 'karta'>>(
  wpisy: readonly T[],
  kolejnoscIds: readonly string[],
): T[] {
  if (kolejnoscIds.length === 0) return [...wpisy];
  const pozycja = new Map<string, number>();
  kolejnoscIds.forEach((id, i) => {
    if (!pozycja.has(id)) pozycja.set(id, i);
  });
  const znane: T[] = [];
  const nowe: T[] = [];
  for (const w of wpisy) {
    if (pozycja.has(w.karta.id)) znane.push(w);
    else nowe.push(w);
  }
  znane.sort((a, b) => pozycja.get(a.karta.id)! - pozycja.get(b.karta.id)!);
  return [...znane, ...nowe];
}

/**
 * Zwraca widoczne wpisy zgodnie z zamrożoną listą identyfikatorów.
 * Gdy `tylkoZListy` jest włączone (filtr problemów), przepuszcza wyłącznie karty obecne na
 * zamrożonej liście – dzięki temu naprawiona karta zostaje na ekranie aż do odświeżenia,
 * a przy pustej zamrożonej liście wynik jest pusty. Bez `tylkoZListy` działa jak `wedlugKolejnosci`.
 */
export function wpisyWedlugZamrozenia<T extends Pick<WpisKarty, 'karta'>>(
  wpisy: readonly T[],
  zamrozoneIds: readonly string[],
  tylkoZListy: boolean,
): T[] {
  if (!tylkoZListy) return wedlugKolejnosci(wpisy, zamrozoneIds);
  if (zamrozoneIds.length === 0) return [];
  const dozwolone = new Set(zamrozoneIds);
  return wedlugKolejnosci(
    wpisy.filter((w) => dozwolone.has(w.karta.id)),
    zamrozoneIds,
  );
}

/**
 * Sprawdza, czy bieżąca lista identyfikatorów kart różni się od zamrożonej
 * (inna kolejność albo inny zbiór kart).
 */
export function czyKolejnoscNieaktualna(
  zamrozoneIds: readonly string[],
  aktualneIds: readonly string[],
): boolean {
  if (zamrozoneIds.length !== aktualneIds.length) return true;
  for (let i = 0; i < zamrozoneIds.length; i++) {
    if (zamrozoneIds[i] !== aktualneIds[i]) return true;
  }
  return false;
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

/**
 * Docelowe wymiary tyłu karty w podglądzie:
 * - brak rewersu → `undefined`;
 * - brak szablonu → rozmiar rewersu (`innyRozmiar: false`);
 * - zgodny rozmiar z przodem (porównany bez rogów) → wymiary i `promienRogow` przodu;
 * - inny rozmiar → prawdziwy rozmiar rewersu bez `promienRogow` (`innyRozmiar: true`).
 */
export function wymiaryTyluKarty(
  wpis: Pick<WpisKarty, 'karta' | 'szablon' | 'rewers'>,
): { szer: number; wys: number; promienRogow?: number; innyRozmiar: boolean } | undefined {
  if (!wpis.rewers) return undefined;
  const tyl = { szer: wpis.rewers.rozmiar.szerokosc, wys: wpis.rewers.rozmiar.wysokosc };
  if (!wpis.szablon) return { ...tyl, innyRozmiar: false };
  const przod = wymiaryKarty(wpis.szablon, wpis.karta);
  const innyRozmiar = Boolean(niezgodnosc(przod, tyl)?.rozmiar);
  if (innyRozmiar) return { ...tyl, innyRozmiar: true };
  return {
    szer: przod.szer,
    wys: przod.wys,
    ...(wpis.szablon.promienRogow !== undefined ? { promienRogow: wpis.szablon.promienRogow } : {}),
    innyRozmiar: false,
  };
}
