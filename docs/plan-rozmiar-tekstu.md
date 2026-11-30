# Rozmiar tekstu w kroku Karty (etap 2 planu wariantu A)

Nowa funkcja w kroku Karty (`#/projekt/<id>/karty`). Stary Edytor kart i Mausritter bez zmian.

## Zakres (zaakceptowany przez właściciela)

- Pod każdym polem tekstowym w prawym panelu „Karta” jest wiersz `Aa 9 pt [−] [+] ↺`. Krok wynosi
  0,5 pt, a granice to 4–72 pt. Przyciski −/+ są nieaktywne na granicach.
- Pola z auto-dopasowaniem pokazują też rozmiar faktyczny: „Aa 9 pt (na karcie: 7,5)”.
- Przełącznik `[ Ta karta | Zaznaczone karty (N) | Wszystkie karty „Nazwa” ]`. Domyślnie wybrana
  jest „Ta karta”. Opcja „Zaznaczone” pojawia się tylko przy kilku zaznaczonych kartach.
- „Zaznaczone” zapisuje ustawienie osobno w każdej zaznaczonej karcie. Gdy karty mają różne
  szablony, zmiana dotyczy pól o tym samym kluczu albo nazwie, a przy polu widać „Dotyczy n z m
  zaznaczonych kart”. Gdy rozmiary się różnią, zamiast liczby jest „różne”, a −/+ zmienia każdą
  kartę o 0,5 pt.
- „Cały tekst: A− A+ ↺ Przywróć wszystko” zmienia wszystkie pola tekstowe naraz, na wybranym
  poziomie.
- ⚠ przy polu i na kafelku pojawia się, gdy pole z nadpisanym rozmiarem się przepełnia.

## Dane (schemat 37)

- `Karta.rozmiaryTekstu?: Record<klucz, mm>` przechowuje ustawienie jednej karty.
- `Szablon.rozmiaryTekstu?: Record<klucz, mm>` przechowuje ustawienie wszystkich kart. Jest tylko
  w kopii szablonu w projekcie. Ustawienie karty wygrywa z ustawieniem szablonu.
- Migracja 36→37 tylko podnosi numer wersji, bo oba pola są opcjonalne. Jest idempotentna.
- Logika: `src/dane/rozmiaryTekstu.ts`. Silnik dostaje rozmiary w `styleZDanych`
  (`renderujKarte` scala oba poziomy), więc podgląd SVG i PDF mają jedno źródło.

## Decyzje

- **D1.** Ustawienie „Wszystkie karty” trzymamy w kopii szablonu w projekcie, a nie w osobnej mapie
  projektu. Dzięki temu druk, PDF (wątek roboczy) i kontynuacja tekstu dostają je bez zmian
  w warstwie `druk`. Pole usuwają: `oczyscSzablonDoBiblioteki` („Moje szablony”), `skrotSzablonu`
  (wykrywanie nowszej wersji) i `eksportujSzablon` (plik `.kartyrpg-szablon`). Edytor szablonu go
  nie pokazuje (`kluczRysunku`).
- **D2.** Klucz mapy to klucz danych pola. Przy „Aktualizuj karty (N)” oba poziomy są przepisywane
  przez `dopasujPolaSzablonow` (klucz, potem nazwa), a wpisy pól bez odpowiednika znikają. Przy
  „Przenieś na szablon…” przechodzą ustawienia karty, a ustawienia „Wszystkie karty” zostają przy
  starym szablonie.
- **D3.** Zmiana do rozmiaru równego poziomowi niżej (karta → wszystkie → szablon) usuwa
  ustawienie, więc nie zostaje martwe nadpisanie.
- **D4.** Auto-dopasowanie: `minRozmiar` skaluje się w tej samej proporcji co rozmiar.
- **D5.** ⚠ dotyczy tylko pól z nadpisanym rozmiarem, żeby nie oznaczać kart, które już wcześniej
  przepełniały się z ustawień szablonu.
- **D6.** „Ta karta” przy kilku zaznaczonych kartach oznacza ostatnio zaznaczoną kartę.
- **D7.** Etykieta pola i komórki tabeli nie mają osobnej kontrolki, bo w panelu nie ma pola
  danych tabeli. Ewentualne rozszerzenie omówimy z właścicielem.
- **D8.** Kilka pól z tym samym kluczem (np. w odmianach albo wariantach układu) dostaje jeden
  rozmiar. Panel pokazuje rozmiar pierwszego takiego pola.
- **D9.** W starym Edytorze kart zmiana szablonu karty czyści rozmiary tej karty. Ten tryb
  zostanie usunięty w etapie A3.
- **D10.** Porównanie z poziomem niżej (D3) liczymy w krokach 0,5 pt, bo rozmiar z szablonu nie
  musi leżeć na tej siatce.
