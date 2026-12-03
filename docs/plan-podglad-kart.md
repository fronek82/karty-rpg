# Plan: usprawnienia ekranu „Karty” (tryb Podgląd)

Cel: ułatwienie przeglądania, wyszukiwania błędów i redagowania dużych talii w kroku **Karty**
bez zmian w modelu projektu, schemacie zapisu ani silniku renderowania.

## Zakres

1. **Czysta logika porządkowania i ostrzeżeń (`src/ui/karty/ekranKart/porzadekKart.ts`)**
   - `ostrzezeniaKarty(wynik, szablon)` – mapuje identyfikator pola ostrzeżenia na nazwę/etykietę
     z szablonu (z rezerwą na surowe id) i buduje komunikaty przez `tekstOstrzezenia`.
   - `uporzadkujWpisy(wpisy, { pole, kierunek })` – stabilne sortowanie po wartości pola
     (`localeCompare(..., 'pl', { numeric: true, sensitivity: 'base' })`), puste wartości zawsze
     na końcu, puste pole zachowuje kolejność projektu.
   - `grupyWpisow(wpisy, pole)` – kolejne grupy o tej samej wartości (puste trafiają do grupy `''`).
   - `polaDoSortowania(szablony)` – unikalna lista pól tekstowych/liczbowych (bez obrazów, ikon
     i separatorów).
2. **Suwak wielkości kafelków**
   - Suwak `100–400 px` (krok `10`) w `PasekFiltrow.tsx`, widoczny w trybie Podgląd.
   - Zapamiętywanie w `localStorage` pod kluczem `KLUCZ_WIELKOSCI_KAFELKOW = 'karty.wielkoscKafelkow'`
     (`src/wspolne/ustawienia.ts`, funkcje `wczytajWielkoscKafelkow` / `zapiszWielkoscKafelkow`
     w `pamiec.ts`, domyślnie `170 px`).
   - Siatka `.karty-ui2-siatka` sterowana zmienną CSS `--kafelek-szer`.
3. **Znacznik ostrzeżeń ⚠ i filtr „Tylko karty z problemami”**
   - Znacznik ⚠ (`data-testid="kafelek-ostrzezenie"`) pokazuje się przy przepełnieniu po zmianie
     rozmiaru tekstu lub dowolnym ostrzeżeniu renderowania karty; dymek (`title` i `aria-label`)
     zawiera pełne komunikaty z nazwami pól połączone nowymi liniami.
   - Checkbox „Tylko karty z problemami” w `PasekFiltrow.tsx` filtruje `widoczneWpisy`.
4. **Sortowanie i grupowanie widoku**
   - Select „Sortuj / grupuj wg” („Kolejność projektu” + pola z `polaDoSortowania`) oraz przycisk
     kierunku `↑` / `↓` w `PasekFiltrow.tsx`.
   - W siatce podglądu nad każdą grupą wyświetla się nagłówek `<h3 className="karty-ui2-naglowek-grupy">`
     (`grid-column: 1 / -1`), dla pustych wartości z tekstem `(puste)`.
   - Tabela korzysta z tej samej kolejności co podgląd.
5. **Okno powiększonego podglądu karty (`src/ui/karty/ekranKart/OknoPodgladuKarty.tsx`)**
   - Otwierane podwójnym kliknięciem kafelka lub ikoną lupy w stopce kafelka (`span role="button"`
     z `stopPropagation`, bez zagnieżdżania `<button>` w `<button>`).
   - Oparte na wspólnym `OknoModalne` (`Esc` zamyka), używa istniejącego SVG (`svgPrzodu` /
     `svgTylu` z osobnym sufiksem `'m'`).
   - Przełącznik `Przód | Tył | Obie` (startowo bieżąca strona ekranu), powiększenie `0,25–8×`
     (kółko myszy z niepasywnym listenerem i `preventDefault`, przyciski `+`/`−`, klawisze `+`/`−`,
     przycisk „Rzeczywisty rozmiar” ustawiający skalę `1:1` w CSS `mm`).
   - Nawigacja `←` / `→` po `widoczneWpisy`, tytuł `etykieta (n / N)` oraz lista ostrzeżeń karty
     z nazwami pól (ukryta, gdy brak ostrzeżeń).
6. **Sprawdzanie pisowni (`spellCheck` i `lang`)**
   - Włączone w tekstowych polach `input` / `textarea` w `PolaKarty.tsx` i tabeli `ListaKart.tsx`,
     pominięte dla pól liczbowych (`znaczniki`, liczba kopii) i pól nie-tekstowych.

## Decyzje

- **Stałe `lang="pl"` (`JEZYK_PISOWNI = 'pl'` w `pamiec.ts`)**: model projektu nie posiada pola
  języka, a zadanie zakłada brak zmian w schemacie danych (`src/model/*`, `src/dane/schemat.ts`).
- **Sortowanie i grupowanie dotyczy wyłącznie widoku**: kolejność kart w `projekt.talie` (czyli
  kolejność w druku) pozostaje nienaruszona; podczas aktywnego filtrowania lub sortowania ukrywane
  są przyciski ręcznego przestawiania kolejności w prawym panelu.
- **Zatrzymanie strzałek na końcach listy w oknie podglądu**: nawigacja `←` / `→` nie zawija listy
  (na pierwszej karcie wyłączony przycisk `←`, na ostatniej `→`), żeby użytkownik miał jasny sygnał
  początku i końca przeglądanej listy.
