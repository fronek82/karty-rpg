import { type ReactNode } from 'react';
import { ukladZWezlow, type RodzajNowego } from '../../../dane/szablon';
import { type PodkladSzablonu, type Szablon } from '../../../model/szablon';
import type { KontekstRenderowania, WyrenderowanaKarta } from '../../../silnik/karta';
import type { ProjektWEdycji } from '../../useProjekt';

/** Typy wspólnego edytora drzewa (przód i tył karty). */

export type ZmianaSzablonu = (f: (s: Szablon) => Szablon, klucz?: string) => void;
export type ZasobyEdycji = ProjektWEdycji['zasoby']['zasoby'];
export type Wymiary = WyrenderowanaKarta['wezly'][number];

/** Rysunek podglądu z klucza (JSON tego, co widać na karcie). Funkcja stała – poza komponentem. */
export type RysujPodglad = (klucz: string, ctx: KontekstRenderowania) => WyrenderowanaKarta;

/** Dane dla panelu „nic nie zaznaczono” (ustawienia całej karty), różnego w obu edytorach. */
export interface KontekstPaneluKarty {
  szablon: Szablon;
  zmienSz: ZmianaSzablonu;
  czcionki: { wartosc: string; tekst: string }[];
  obrazy: { wartosc: string; tekst: string }[];
  wymiary: (id: string) => Wymiary | undefined;
  /** Układ z podglądu do konwersji kontenerów (swobodny ↔ kolumna / wiersz). */
  uklad: ReturnType<typeof ukladZWezlow> | undefined;
}

/** Podkład ze wzoru pod podglądem (tylko awers). */
export interface PodkladEdytora {
  podklad: PodkladSzablonu | undefined;
  adres: string | undefined;
  blad: string;
  wczytaj: (f: File) => void;
  zmien: (f: (p: PodkladSzablonu) => PodkladSzablonu) => void;
  usun: () => void;
}

export interface PlikSzablonuEdytora {
  /** Bajty pliku, nazwa pliku i ostrzeżenia (np. licencje czcionek). */
  eksportuj: () => { bajty: Uint8Array; nazwa: string; ostrzezenia: string[] };
  /** Dodaje szablon z pliku do „Moich szablonów”; zwraca link do niego i ostrzeżenia. Brak – bez
   * importu (edytor w projekcie gry; import wprost do projektu usunięty w A3). */
  importuj?: (
    bajty: Uint8Array,
  ) => Promise<{ adres: string; tekst: string; ostrzezenia: string[] }>;
}

export interface UstawieniaEdytoraDrzewa {
  edycja: ProjektWEdycji;
  /** Edytowana strona karty (do przełącznika Przód | Tył). */
  strona?: 'przod' | 'tyl';
  /** Id edytowanego szablonu lub rewersu (miniatura, efekty przy zmianie). */
  id: string;
  /** Edytowane drzewo (rewers – w postaci szablonu); brak – ekran „nie znaleziono”. */
  szablon: Szablon | undefined;
  zmienSz: ZmianaSzablonu;
  /** Czcionki użyte w edytowanym szablonie (synchronizacja z biblioteką przeglądarki). */
  czcionkiUzyte: readonly string[];
  /** Klucz rysunku dla widocznego szablonu (z gestem w toku); zmiana klucza = nowy rysunek. */
  kluczRysunku: (widoczny: Szablon) => string;
  rysuj: RysujPodglad;
  /** Przedrostek identyfikatorów w SVG podglądu (unikalny na stronie). */
  przedrostekSvg: string;
  /** Rodzaj miniatury na liście „Moje projekty”. */
  miniatura: 'szablon' | 'rewers';
  /** Rewers: bez danych kart (bez kluczy, przykładów i pól z danymi). */
  bezDanych: boolean;
  /** Klucze zajęte poza szablonem (dane kart) – tylko awers. */
  zajeteKlucze?: () => Iterable<string>;
  rodzajeDodaj?: readonly RodzajNowego[];
  teksty: {
    brak: string;
    tytul: string;
    nazwa: string;
    drzewo: string;
    podglad: string;
    pomocPodgladu: string;
  };
  zmienNazwe: (nazwa: string) => void;
  duplikuj: () => void;
  /** Link do utworzonej kopii (komunikat pod paskiem). */
  kopia?: { adres: string; tekst: string } | undefined;
  adresPowrotu: string;
  /** Główna akcja paska („Zrób karty”). */
  akcjaGlowna: ReactNode;
  /** Plik szablonu (format wspólny dla awersu i rewersu): eksport edytowanego, import jako nowy. */
  plikSzablonu: PlikSzablonuEdytora;
  wgrajStalyObraz: (poleId: string, plik: File, sygnal: AbortSignal) => Promise<void>;
  podklad?: PodkladEdytora | undefined;
  panelKarty: (k: KontekstPaneluKarty) => ReactNode;
  /** Tryb edytora szablonu w „Moich szablonach” (poza projektem, Plan S S4). */
  trybBiblioteki?: TrybBibliotekiEdytora | undefined;
}

export interface TrybBibliotekiEdytora {
  etykietaPowrotu: string;
  hrefPowrotu: string;
  dopisekKopii?: string | undefined;
  onUsun?: (() => void) | undefined;
  /** Główny przycisk górnego paska w edytorze „Moich szablonów” (np. „Zrób karty…”). */
  akcjaGlowna?: ReactNode;
}

/** Zakładka prawego panelu edytora. */
export type ZakladkaPrawa = 'element' | 'karta' | 'style' | 'biblioteka';
/** Dymek paska stanu. */
export type DymekStanu = 'przyciaganie' | 'podklad' | 'linie' | 'skroty';
