# Plan: ekran Druk – ostrzeżenia o uciętym tekście, licznik i wydruk próbny

Rozszerzenie ekranu Druk bez zmian schematu projektu (`WERSJA_SCHEMATU` bez zmian) i z zachowaniem jednego źródła scen dla podglądu oraz PDF.

## Zakres

1. **Ostrzeżenie o uciętym tekście przed eksportem**
   - Czysta funkcja `kartyZUcietymTekstem` (`src/druk/ucietyTekst.ts`) zwraca unikalne pary `{ kartaId, tyl }` w kolejności pierwszego wystąpienia na podstawie ostrzeżeń arkuszy o kodzie `tekst-nie-miesci-sie` (uwzględniając wyłącznie karty w druku – bez odznaczonych w kroku Druk – oraz przy aktywnym zakresie tylko kartki przecinające zakres przez `indeksyKartekWZakresie`). Ostrzeżenia z tyłów oznaczane są opcjonalnym polem `tyl?: true` w `OstrzezenieArkusza` (`ostrzezenieRewersu` w `src/druk/dwustronny.ts`), dzięki czemu nazwa karty w oknie ma dopisek „(tył)”.
   - Okno modalne `OknoUcietegoTekstu` (`src/ui/kartka/OknoUcietegoTekstu.tsx`, na `OknoModalne`) z tytułem z liczbą kart, listą nazw kart oraz akcjami „Pokaż karty” (tylko dla projektów własnych), „Drukuj mimo to” i anulowaniem (`Esc` / `✕` / klik w tło).
   - Pytanie wyświetlane przed eksportem PDF (`pobierzPdf`) i obrazów stron (`pobierzObrazy('strony', …)`), po sprawdzeniu braku kart i zakresu, a przed pytaniem o zgodność rozmiarów przodu i tyłu.
   - Trasa `#/projekt/<id>/karty/problemy` (`EdytorStrona.tsx`, `EkranKart.tsx` z `tylkoProblemyNaStart`), otwierająca krok Karty z włączonym filtrem „Tylko karty z problemami” (dla projektów gry przekierowuje na główny widok projektu).

2. **Rozbudowany licznik na ekranie Druk**
   - Czysta funkcja `obliczPodsumowanieDruku` i `nazwaFormatuPapieru` (`src/druk/podsumowanieDruku.ts`).
   - Rozszerzenie istniejącego `tekstPodsumowaniaDruku` (`useDaneDruku.tsx`): `X kart (z kopiami) = Y arkuszy <format>`, przy druku dwustronnym dopisek `· Z stron` (liczba stron PDF = przody + tyły), zachowanie `· M na stronę` (dla jednolitej siatki) oraz dopisek `(drukujesz: arkusze od–do)` przy aktywnym zakresie.
   - Dla wielu arkuszy druku liczona jest suma po wszystkich arkuszach w druku; przy mieszanych formatach papieru formaty wymieniane są po przecinku, a dla formatu własnego podawane są wymiary `szer×wys mm`.

3. **Wydruk próbny – zakres arkuszy**
   - Czyste funkcje `normalizujZakresArkuszy` i `stronyZZakresu` (`src/druk/zakresArkuszy.ts`) obsługujące numerację arkuszy od 1 oraz przeplatanie przód/tył (`stronNaArkusz = 2`).
   - Opcjonalne pole `zakresArkuszy` w `ZadaniePdf` (`src/druk/budowaPdf.ts`), stosowane na końcu `scenyZadaniaPdf` (ciągła numeracja przez wszystkie arkusze projektu).
   - Sekcja „Wydruk próbny” w `PanelUstawien.tsx` z wyborem: „Wszystkie arkusze” (domyślnie), „Tylko pierwszy arkusz”, „Zakres arkuszy” (pola od–do).
   - Zakres stosowany w `pobierzPdf` oraz `pobierzObrazy('strony', …)` z dopiskiem w nazwie pliku (`-arkusze-od-do`), komunikatem po zapisie z liczbą zapisanych arkuszy oraz komunikatem `pobierz.nicDoEksportu` dla pustego zakresu.

## Decyzje

- **Definicja arkusza:** 1 arkusz = 1 fizyczna kartka papieru. Przy druku jednostronnym liczba arkuszy równa się liczbie stron PDF; przy druku dwustronnym 1 arkusz to para stron (przód + tył), więc liczba stron PDF wynosi `2 × liczba arkuszy`.
- **Zakres arkuszy nie jest zapisywany w projekcie:** ustawienie sekcji „Wydruk próbny” żyje wyłącznie w stanie UI (`EdytorKartki.tsx`), dzięki czemu nie modyfikuje schematu projektu ani nie oznacza projektu jako niezapisanego.
- **Trasa `karty/problemy`:** po otwarciu `EkranKart` z `tylkoProblemyNaStart` adres jest podmieniany przez `window.history.replaceState` na zwykły `#/projekt/<id>/karty` (wzorzec jak w oknie startowym Mausrittera), dzięki czemu odświeżenie strony nie utrzymuje tymczasowego filtra. Podtrasa `karty/problemy` należy do grupy trybu zapisu ręcznego (`czyEdytorKart` w `EdytorStrona.tsx`).
- **Wydruki testowe:** wydruk testowy kalibracji (`testowy`) oraz dwustronny wydruk próbny (`testowyDwustronny`) nie pytają o ucięty tekst i nie stosują zakresu arkuszy – zawsze generują pełny wzorzec testowy wybranego arkusza (1 lub 2 strony).
- **Projekty gry (Mausritter):** nie mają kroku Karty, więc w `OknoUcietegoTekstu` przycisk „Pokaż karty” jest ukryty (`pokazPrzyciskKart = false`), a bezpośrednie wejście na `#/projekt/<id>/karty/problemy` przekierowuje na główny ekran projektu.

## Znane ograniczenia

- **Filtr „Tylko karty z problemami” sprawdza tylko przód:** w kroku Karty filtr ostrzeżeń analizuje wyłącznie przody kart, więc karta z uciętym tekstem na tyle (rewersie) pokaże się w oknie ostrzeżenia druku z dopiskiem „(tył)”, ale nie pojawi się w filtrze po kliknięciu „Pokaż karty”.
- **Awaryjne ostrzeżenie ciągu dalszego:** gdy tekstu w polu z ciągiem dalszym nie da się podzielić (np. za małe pole na choćby jedną linię), ostrzeżenie pojawia się w oknie druku, natomiast w kroku Karty nie jest zgłaszane.
- **Stan ekranu Druk nie przeżywa przejścia do kroku Karty:** odznaczenia kart w panelu „Karty w druku” oraz ustawiony zakres arkuszy w „Wydruk próbny” są stanem lokalnym ekranu Druk – po przejściu przez „Pokaż karty” i powrocie do Druku wracają do wartości domyślnych.
