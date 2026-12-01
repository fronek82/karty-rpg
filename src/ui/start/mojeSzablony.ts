import type { PodsumowanieProjektu } from '../../dane/baza';
import { baza } from '../bazaUI';

/** Element listy do usunięcia: projekt („Moje projekty”). */
export type CelUsuniecia = { rodzaj: 'projekt'; projekt: PodsumowanieProjektu };

export type Sortowanie = 'zmiana-nowe' | 'zmiana-stare' | 'nazwa-az' | 'nazwa-za';
export const SORTOWANIA: readonly Sortowanie[] = [
  'zmiana-nowe',
  'zmiana-stare',
  'nazwa-az',
  'nazwa-za',
];

/** Normalizacja do wyszukiwania: małe litery, bez znaków diakrytycznych (ł → l). */
export const doSzukania = (s: string) =>
  s.toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l');

/** Filtr po fragmencie nazwy i sortowanie (nazwa według języka, data zmiany). */
export function filtrujISortuj<T extends { nazwa: string; zmieniono: string }>(
  lista: readonly T[],
  fraza: string,
  sortowanie: Sortowanie,
): T[] {
  const szukane = doSzukania(fraza.trim());
  const wynik = szukane ? lista.filter((x) => doSzukania(x.nazwa).includes(szukane)) : [...lista];
  const nazwy = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
  const porownaj: Record<Sortowanie, (a: T, b: T) => number> = {
    'zmiana-nowe': (a, b) => b.zmieniono.localeCompare(a.zmieniono),
    'zmiana-stare': (a, b) => a.zmieniono.localeCompare(b.zmieniono),
    'nazwa-az': (a, b) => nazwy.compare(a.nazwa, b.nazwa),
    'nazwa-za': (a, b) => nazwy.compare(b.nazwa, a.nazwa),
  };
  return wynik.sort(porownaj[sortowanie]);
}

export const nazwaCelu = (cel: CelUsuniecia) => cel.projekt.nazwa;

/** Projekt w bazie, którego dotyczy usunięcie (do migawki „Cofnij”). */
export const projektCelu = (cel: CelUsuniecia) => cel.projekt.id;

/** Usuwa projekt (jego szablony i rewersy zostają w „Moich szablonach”). */
export async function usunCel(cel: CelUsuniecia): Promise<boolean> {
  await baza().usunProjekt(cel.projekt.id);
  return true;
}

/**
 * Usuwa elementy po kolei i zwraca migawkę stanu sprzed usunięcia – `przywroc` odtwarza wszystkie
 * naraz (z miniaturami, rewersami i powiązaniami). Po błędzie w trakcie przywraca to, co usunięto.
 * `usuniete` / `pominiete` – elementy usunięte i pominięte (szablony używane przez karty).
 */
export async function usunZCofaniem(cele: readonly CelUsuniecia[]): Promise<{
  przywroc: () => Promise<void>;
  usuniete: CelUsuniecia[];
  pominiete: CelUsuniecia[];
}> {
  const migawka = await baza().migawka(cele.map(projektCelu));
  const przywroc = () => baza().przywroc(migawka);
  const usuniete: CelUsuniecia[] = [];
  const pominiete: CelUsuniecia[] = [];
  try {
    for (const cel of cele) ((await usunCel(cel)) ? usuniete : pominiete).push(cel);
  } catch (e) {
    await przywroc().catch(() => undefined);
    throw e;
  }
  return { przywroc, usuniete, pominiete };
}

/** Brakujące miniatury kart do dorysowania (awers lub rewers konkretnego projektu). */
export type BrakujacaMiniatura =
  | { rodzaj: 'rewers'; klucz: string; projektId: string; rewersId: string }
  | { rodzaj: 'szablon'; klucz: string; projektId: string; szablonId: string };

/**
 * Rysuje i zapisuje brakujące miniatury (silnik ładowany leniwie). Błędy pojedynczych miniatur są
 * pomijane. `aktywny()` = false przerywa pracę (np. po odmontowaniu).
 */
export async function dorysujMiniatury(
  brakujace: readonly BrakujacaMiniatura[],
  aktywny: () => boolean,
  gotowa: (klucz: string) => void,
): Promise<Map<string, string>> {
  const { zapiszMiniatureRewersu, zapiszMiniatureSzablonu } = await import('../miniaturaRewersu');
  const nowe = new Map<string, string>();
  const projekty = new Map<string, Awaited<ReturnType<ReturnType<typeof baza>['wczytaj']>>>();
  for (const b of brakujace) {
    if (!aktywny()) break;
    try {
      let wczytany = projekty.get(b.projektId);
      if (!wczytany) {
        wczytany = await baza().wczytaj(b.projektId);
        projekty.set(b.projektId, wczytany);
      }
      if (!aktywny()) break;
      const svg =
        b.rodzaj === 'rewers'
          ? await zapiszMiniatureRewersu(wczytany.projekt, wczytany.zasoby, b.rewersId)
          : await zapiszMiniatureSzablonu(wczytany.projekt, wczytany.zasoby, b.szablonId);
      if (svg) nowe.set(b.klucz, svg);
    } catch {
      // Miniatura się nie udała – kafelek zostaje z zastępczym symbolem.
    }
    gotowa(b.klucz);
  }
  return nowe;
}

/** Adres `data:` miniatury SVG zapisanej w bazie. */
export const adresMiniatury = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
