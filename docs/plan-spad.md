# Plan: spad przy ramce i obrazach

Zasada: w spadzie jest przedłużenie tego, co leży na samej krawędzi karty (najwyższa warstwa).
Wszystko w `src/silnik/karta/renderuj.ts`, więc dotyczy podglądu druku i PDF, przodu i tyłu.

- Ramka karty z `odsuniecie` 0: pas w kolorze ramki od brzegu spadu do osi zewnętrznej linii
  (ścieżka evenodd z promieniem ramki). Ramka, tło, pola i tekst bez zmian.
- Ramka 9-slice na krawędzi bez koloru (np. PNG): rozciągnięcie krawędzi – skrajny rząd/kolumna
  pikseli grafiki ramki przedłużone jednolicie na cały spad, rogi spadu – skrajny piksel narożnika
  (odbicie lustrzane podwajało zewnętrzną linię i wnosiło ornamenty w spad); z kolorem – pas
  w kolorze, z odsunięciem – tło.
  Zrzut: `docs/obrazy/spad-ramka9.png`.
- Pole obrazu, którego narysowany obszar dotyka krawędzi karty (każda krawędź osobno, pasy tylko
  wzdłuż obrazu; reszta spadu z ramki lub tła): `PoleObraz.wypelnienieSpadu`
  (`odbicie` – domyślne, lustrzane kopie w pasach spadu; `rozciagnij` – skrajny pasek grafiki
  (0,01 mm, `PAS_ROZCIAGANIA`) rozciągnięty na cały spad, rogi – skrajny piksel narożnika;
  `powieksz` – obraz ułożony w ramce
  poszerzonej o spad; `kolor` – `kolorSpadu`, domyślnie biały). Schemat 38, migracja bez zmian danych.

## Decyzje

- Tekstura tła (bez trybu „kafelki”) zamiast powiększenia na obszar brutto jest odbijana lustrzanie –
  obraz na karcie wygląda tak samo jak bez spadu (bez osobnej opcji w UI).
- Motyw: pas w kolorze motywu.
- Panel obrazu: „Wypełnienie spadu” wyszarzone z podpowiedzią, gdy obraz w podglądzie nie dotyka
  żadnej krawędzi (`wezly[].obrazNaKrawedzi`; bez obrazu w podglądzie decyduje ramka pola).
- Ramka przerywana/kropkowana na krawędzi: pas ciągły w kolorze ramki.
- Bez przedłużania: obrazy w obróconych węzłach, karta z postrzępioną krawędzią (ramka), kontenery
  z tłem na krawędzi (spad z tła karty).
