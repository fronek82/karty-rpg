import type { Mm } from '../model/jednostki';
import type { Karta, Szablon } from '../model/szablon';
import type { ElementOzdobny } from '../ozdobniki/typy';
import type { RejestrCzcionek } from '../silnik/czcionki';
import type { InformacjaOObrazie, Ostrzezenie, WyrenderowanaKarta } from '../silnik/karta';
import type { Scena } from '../silnik/scena';
import type { Odcinek, Pas, UmieszczonaWPasie, WolneMiejsce } from './pasy';
import type { WynikRozmieszczenia } from './rozmieszczanie';

/** Typy wyniku i kontekstu arkusza „Druk w domu” (`arkusz.ts`). */

export interface KontekstArkusza {
  czcionki: RejestrCzcionek;
  szablony: Map<string, Szablon>;
  obraz?: (zasob: string) => InformacjaOObrazie | undefined;
  /** Własne elementy biblioteki ozdobników projektu. */
  elementy?: readonly ElementOzdobny[];
  /**
   * Pamięć wyrenderowanych kart między wywołaniami (edytor: zmiana jednej karty nie renderuje
   * pozostałych). Klucz – obiekt karty (niezmienny); ważna tylko dla tych samych czcionek,
   * szablonów i obrazów – przy ich zmianie wołający tworzy nową.
   */
  pamiecKart?: WeakMap<Karta, { scena: Scena; ostrzezenia: Ostrzezenie[] }>;
  dopisekKontynuacji?: string;
  pomijajKontynuacje?: boolean;
  /** Przesunięcie PDF uwzględniane przy wyznaczaniu bezpiecznej strefy cięcia. */
  kalibracja?: { x: Mm; y: Mm };
  pamiecKontynuacji?: WeakMap<Karta, WyrenderowanaKarta[]>;
}

export interface OstrzezenieArkusza {
  kartaId?: string;
  komunikat: string;
  /** Prawda, gdy ostrzeżenie pochodzi ze strony rewersu (tyłu karty). */
  tyl?: true;
}

/** Położenie pojedynczego egzemplarza karty na stronie przodu (mm od rogu strony). */
export interface PozycjaKartyNaStronie {
  strona: number;
  karta: Karta;
  numer: number;
  czesc?: number;
  /** Prostokąt karty na stronie przodu (dla 90° szer i wys są zamienione). */
  x: Mm;
  y: Mm;
  szer: Mm;
  wys: Mm;
  /** Obszar slotu (do tła do slotu przy arkuszach perforowanych). */
  obszar?: { x: Mm; y: Mm; szer: Mm; wys: Mm };
  /** Kąt przodu w stopniach (0 lub 90, liczony od góry zgodnie z ruchem wskazówek zegara). */
  obrot: number;
}

export interface WynikArkusza {
  strony: Scena[];
  /** Dokładne położenia wszystkich egzemplarzy kart na stronach przodu (jedno źródło także dla rewersów). */
  pozycjeKart: PozycjaKartyNaStronie[];
  rozmieszczenie: WynikRozmieszczenia;
  /** Lewy górny róg siatki (mm od rogu strony). */
  poczatekSiatki: { x: Mm; y: Mm };
  slot: { szerokosc: Mm; wysokosc: Mm };
  /** Siatka w slotach; `grupy` – karty w kolumnach grup (przypięcia wtedy nie działają). */
  siatka: { kolumny: number; rzedy: number; grupy: boolean };
  /**
   * Przesunięcie (mm) kolumny `kolumna` na stronie `strona` przez odstępy nagłówków grup
   * i odstępy między kartami własnego układu.
   */
  odstepKolumny: (strona: number, kolumna: number) => Mm;
  /** Przesunięcie (mm) rzędu `rzad` przez odstępy między kartami własnego układu. */
  odstepRzedu: (rzad: number) => Mm;
  /** Odstępy między kartami własnego układu (0 – układ automatyczny). */
  odstep: { x: Mm; y: Mm };
  /** Ręczne nagłówki grup na stronach (mm od rogu strony) – do warstwy edytora. */
  naglowki: { id: string; strona: number; x: Mm; y: Mm; szer: Mm; wys: Mm }[];
  /** Tytuł po dopasowaniu: rozmiar czcionki i długość napisu (mm). */
  tytul?: { rozmiar: Mm; dlugosc: Mm };
  /** Tylko przy `rozmiary: 'mieszane'` – układ pasów; `rozmieszczenie` i `siatka` są wtedy puste. */
  mieszane?: WynikMieszane;
  ostrzezenia: OstrzezenieArkusza[];
  /**
   * Widoczne odcinki linii cięcia na każdej stronie przodu (mm, już przycięte do papieru) –
   * strony tyłów rysują ich lustrzane odbicie. Brak w trybie drukarni.
   */
  odcinkiCiecia?: Odcinek[][];
}

/** Układ kart w pasach (mm od rogu strony). */
export interface WynikMieszane {
  /** Obszar kart: strona minus marginesy, tytuł. */
  obszar: { x: Mm; y: Mm; szer: Mm; wys: Mm };
  karty: (UmieszczonaWPasie & { karta: Karta })[];
  pasy: Pas[];
  wolne: WolneMiejsce[];
  /** Egzemplarze (klucze), które nie mieszczą się na stronie. */
  pominiete: string[];
}
