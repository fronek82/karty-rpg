import type { Mm } from '../../model/jednostki';
import { type TrybTla, type ZabarwienieTla } from '../../model/szablon';
import type { RejestrCzcionek } from '../czcionki';
import type { ElementOzdobny } from '../../ozdobniki/typy';
import { type Scena } from '../scena';
import { type Fragment } from '../tekst';

/** Typy wyniku i kontekstu renderowania karty. */

export interface InformacjaOObrazie {
  /** Proporcje obrazu (szerokość / wysokość w dowolnych jednostkach). */
  szerokosc: number;
  wysokosc: number;
}

export interface KontynuowanyTekst {
  poleId: string;
  fragmenty: Fragment[];
  dopisek?: string;
}

export interface KontekstRenderowania {
  kontynuacja?: KontynuowanyTekst;
  czcionki: RejestrCzcionek;
  /** Wymiary obrazu z biblioteki; undefined = brak zasobu. */
  obraz?: (zasob: string) => InformacjaOObrazie | undefined;
  /** Własne elementy biblioteki ozdobników projektu (`Projekt.biblioteka.ozdobniki`). */
  elementy?: readonly ElementOzdobny[];
}

/** Minimalna efektywna rozdzielczość obrazu rastrowego w trybie drukarni (SPEC 10). */
export const MIN_DPI_DRUKARNI = 300;

export interface OpcjeRenderowaniaKarty {
  teksturaTryb?: TrybTla;
  teksturaKrycie?: number;
  teksturaZabarwienie?: ZabarwienieTla;
  /** Spad z każdej strony karty (mm, tryb drukarni): tło i tekstura tła sięgają obszaru brutto. */
  spad?: Mm;
  /** Próg efektywnego DPI obrazów rastrowych (tryb drukarni: 300 dpi). */
  minDpi?: number;
}

export interface Ostrzezenie {
  pole: string;
  komunikat:
    | 'tekst-nie-miesci-sie'
    | 'brak-obrazu'
    | 'brak-znakow'
    | 'brak-miejsca-na-obraz'
    | 'nieznane-pole-do-omijania'
    | 'nieznany-element-ozdobny'
    | 'niska-rozdzielczosc-ramki'
    | 'niska-rozdzielczosc-obrazu'
    | 'nieznana-odmiana';
  szczegoly?: string;
}

/** Faktyczny rozmiar tekstu pola po auto-dopasowaniu (mm) i czy tekst się nie zmieścił. */
export interface StanPolaTekstu {
  rozmiar: Mm;
  przepelnienie: boolean;
}

export interface WyrenderowanaKarta {
  scena: Scena;
  ostrzezenia: Ostrzezenie[];
  /** Pola tekstu i wartości z kluczem danych – według klucza (krok Karty: rozmiar, ⚠). */
  polaTekstu?: Record<string, StanPolaTekstu>;
  /** Położenia widocznych węzłów (mm od rogu karty) – do zaznaczania w edytorze szablonu. */
  wezly: {
    id: string;
    x: Mm;
    y: Mm;
    szer: Mm;
    wys: Mm;
    /**
     * Ramka węzła w układzie jego rodzica, przed obrotem węzła (u dzieci obróconych przodków
     * – w układzie przed obrotem przodków). Z niej liczą się położenia przy konwersji kontenerów.
     */
    lokalne: { x: Mm; y: Mm; szer: Mm; wys: Mm };
    /** Obrót własny węzła (tylko w kontenerze swobodnym). */
    obrot?: number;
    /** Obrócony środek i kąt w układzie karty, gdy obwiednia nie wystarcza do trafienia. */
    obrys?: { x: Mm; y: Mm; kat: number };
    /** Pole obrazu: narysowany obraz dotyka co najmniej jednej krawędzi karty (spad z obrazu). */
    obrazNaKrawedzi?: boolean;
  }[];
}

export type Ramka = { x: Mm; y: Mm; szer: Mm; wys: Mm };
