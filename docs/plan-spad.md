# Plan: spad przy ramce i obrazach

Zasada: w spadzie jest przedłużenie tego, co leży na samej krawędzi karty (najwyższa warstwa).
Wszystko w `src/silnik/karta/renderuj.ts`, więc dotyczy podglądu druku i PDF, przodu i tyłu.

- Ramka karty z `odsuniecie` 0: pas w kolorze ramki od brzegu spadu do osi zewnętrznej linii
  (ścieżka evenodd z promieniem ramki). Ramka, tło, pola i tekst bez zmian.
- Pole obrazu, którego ramka dotyka krawędzi karty: `PoleObraz.wypelnienieSpadu`
  (`odbicie` – domyślne, lustrzane kopie w pasach spadu; `rozciagnij` – skrajny pasek grafiki
  (0,01 mm, `PAS_ROZCIAGANIA`) rozciągnięty na cały spad, rogi – skrajny piksel narożnika; `powieksz` – obraz ułożony w ramce
  poszerzonej o spad; `kolor` – `kolorSpadu`, domyślnie biały). Schemat 38, migracja bez zmian danych.

## Decyzje

- Tekstura tła (bez trybu „kafelki”) zamiast powiększenia na obszar brutto jest odbijana lustrzanie –
  obraz na karcie wygląda tak samo jak bez spadu (bez osobnej opcji w UI).
- Motyw: pas w kolorze motywu; ramka 9-slice: pas tylko, gdy ma ustawiony kolor (PNG – spad z tła).
- Ramka przerywana/kropkowana na krawędzi: pas ciągły w kolorze ramki.
- Bez przedłużania: obrazy w obróconych węzłach, karta z postrzępioną krawędzią (ramka), kontenery
  z tłem na krawędzi (spad z tła karty).
