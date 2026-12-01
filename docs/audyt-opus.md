# Audyt kodu (Opus) – 30.11.2026

Stan: `main` z 41ccf32 (po PR #159), schemat v36, Dexie 6, ok. 67 tys. linii w `src/` (346 plików).
Audyt robiłem tylko przez odczyt. Kod nie był zmieniany. Pięciu recenzentów sprawdziło osobne obszary:
dane, silnik i ozdobniki, druk, UI projektu, edytor szablonu. Pozycje oznaczone ✔ sprawdziłem dodatkowo
sam w kodzie. Martwe eksporty, klucze i18n i klasy CSS wyszukałem skryptem, który porównuje
nazwy z całym `src/`, `testy/`, `instrukcja/` i `index.html`. Wynik jest przybliżony: klucze
składane dynamicznie (`` `prefiks.${x}` ``) odfiltrowałem, ale przed usunięciem każdą pozycję
trzeba jeszcze sprawdzić.

Rozmiar zmiany: **S** – do ok. 50 linii i 1–3 plików; **M** – kilka plików lub kilkaset linii;
**L** – duży podział lub przebudowa.

## Ogólna ocena

- Nie znalazłem luki XSS. Import SVG (`ozdobniki/svgImport.ts`) przepuszcza tylko elementy z białej
  listy i spłaszcza je do konturów. `<script>`, `foreignObject`, `on*`, zewnętrzne `href` i `<image>`
  są odrzucane. `scenaDoSvg` zamienia tekst użytkownika w ścieżki glifów, kolory przepuszcza tylko
  w postaci hex, a atrybuty escapuje. Wszystkie `dangerouslySetInnerHTML` dostają wynik `scenaDoSvg`.
- Decyzje produktowe są w większości przestrzegane:
  - nie ma gotowców pod konkretne gry,
  - Mausritter działa bez tyłów i bez CSV (`bezRewersow`, `bezImportuTabeli`),
  - szablon w projekcie aktualizuje się tylko ręcznie,
  - nowy szablon ma układ swobodny,
  - teksty UI nie nazywają szablonów „biblioteką”.

  Wyjątki opisują punkty K1 i W1–W2.

- Największy dług to **pozostałości sprzed Planu S i UI2**: drugi magazyn tyłów, stare trasy
  `#/wlasne…`, stary tryb edycji w `EdytorKartki`, martwe komponenty, ok. 90 kluczy i18n i ok. 80 klas
  CSS. Drugi duży dług to bardzo duże pliki: `EdytorKartki.tsx` (3681 linii), `EdytorDrzewa.tsx` (2161),
  `druk/arkusz.ts` (`zbudujArkusz` ma ok. 800 linii) i `dane/baza.ts` (1527).

---

## KRYTYCZNE

### K1. Usunięcie zasobu z biblioteki psuje „Moje szablony” bez ostrzeżenia ✔

- **Gdzie:** `src/dane/baza.ts:353-392` (`projektyUzywajace`), `:565-591` (`usunZBibliotekiUzytkownika`).
- **Opis:** przed usunięciem obrazu, czcionki albo ozdobnika kod sprawdza, czy zasób jest używany,
  ale przegląda tylko tabelę `projekty`. Pomija tabelę `szablony` z Planu S. Gdy zasób jest użyty
  tylko w szablonie z „Moich szablonów”, nie pojawia się żadne ostrzeżenie. Po usunięciu szablon ma
  dziurę: eksport kończy się błędem `brakZasobu`, a „Dodaj do projektu” tworzy kopię bez zasobu.
  Łamie to zasadę N8, że usunięcie zasobu nie psuje dokumentów.
- **Poprawka:** dodać do `projektyUzywajace` przegląd `db.szablony` (`czcionkiSzablonu`,
  `zasobyObrazowSzablonu`, `elementyUzyteWSzablonie`). W oknie potwierdzenia pokazać „Używany
  w szablonach: …”. Dopisać test.
- **Rozmiar:** M.

### K2. Samodzielny edytor szablonu gubi edycje zrobione w trakcie dodawania zasobu ✔

- **Gdzie:** `src/ui/szablon/EdytorSzablonuStrona.tsx:243-269` (`zmienZZasobami`), `:101-103`.
- **Opis:** funkcja bierze migawkę `refEd.current` i czeka (`await dodajNoweDoBiblioteki`), a potem
  podmienia cały `projekt` na wynik policzony z tej migawki. Zmiany zrobione w trakcie importu obrazu,
  czcionki albo ozdobnika przepadają. Wersja przy tym rośnie, więc nic nie sygnalizuje straty.
  Dodatkowo `refEd` jest ustawiany w `useEffect`, czyli po renderze, więc
  Ctrl+S tuż po zmianie może w rzadkich przypadkach zapisać poprzedni stan.
- **Poprawka:** po `await` nałożyć przepisanie id zasobów na aktualny `pop.projekt` w setterze, zamiast
  podmieniać go migawką. `refEd.current` ustawiać synchronicznie przy każdej zmianie stanu.
- **Rozmiar:** S–M. **To poprawka błędu** (zmienia zachowanie).

---

## WAŻNE

### Dane i decyzje produktowe

**W1. Drugi magazyn tyłów sprzed Planu S („rewersy globalne”) ✔ – M**

- **Gdzie:** `src/ui/rewersyGlobalne.ts` (całość), `src/ui/szablon/EdytorKarty.tsx:574-599`
  (`useZapisTyluWBibliotece`), `src/ui/bazaUI.ts:209-214`, `src/ui/zrodloOpcji.tsx`
  (`OpcjeRewersowGlobalnych`), listy wyboru tyłu w `kartka/PanelUstawien.tsx:722`, `kartka/PanelKart.tsx:660`
  i `kartka/PanelRewersuIAwersu.tsx:245`, a w bazie tabele `bibliotekaGlobalna` i `paczkiBiblioteki`
  oraz `rewersyZProjektow` (`dane/baza.ts:815-860`).
- **Opis:** lista wyboru tyłu ma trzy grupy: „W projekcie”, „Z Moich szablonów” i „Zapisane tyły”.
  Trzecia grupa pochodzi ze starej biblioteki paczek i z **tyłów innych projektów**. Każdy zapis tyłu
  w edytorze projektu jest też kopiowany do tej biblioteki. Daje to dwa źródła prawdy o tyłach,
  co jest niezgodne z Planem S (tyły żyją w „Moich szablonach”). W kodzie ten magazyn nazywa się
  „biblioteką”.
- **Poprawka:** potrzebna decyzja właściciela. Proponuję migrację wpisów `bibliotekaGlobalna`
  (rodzaj `rewers`) do tabeli `szablony` z deduplikacją po `hash`, potem usunięcie grupy „Zapisane
  tyły”, `rewersyGlobalne.ts` i hooka zapisu. Tabele Dexie zostają do czasu kolejnej wersji bazy.

**W2. Usunięcie projektu zostawia ukryty schowek „tylkoSzablony” ✔ – M**

- **Gdzie:** `src/dane/baza.ts:1440-1454` (`usunProjekt`), `:1400`, wywołanie w
  `src/ui/start/mojeSzablony.ts:129-133`, gałąź w `start/PanelImportu.tsx:117`.
- **Opis:** dla projektu z szablonami `usunProjekt` nie usuwa rekordu. Zapisuje go jako niewidoczny
  wpis `tylkoSzablony`, czyli mechanizm z N6. Plan S (D-S8) każe te wpisy usuwać, bo szablony są już
  w tabeli `szablony`. Śmieci (kopie szablonów, obrazy) narastają w IndexedDB bez wyjścia z UI.
  Funkcje `rewersyZProjektow`, `szablonyAwersowZProjektow` i `czcionkiZProjektow` ich nie pomijają.
  Pusty `catch` w `:1449` połyka każdy błąd. Decyzja „usunięcie projektu nie usuwa szablonów” jest
  przy tym zachowana.
- **Poprawka:** przed usunięciem zarejestrować szablony bez `zrodlo`
  (`rejestrujSzablonyProjektuWBibliotece`), potem wywołać `usun(id)`. Następnie usunąć `tylkoSzablony`,
  `maSzablonyDoZachowania`, `usunPustySchowek` i `czyTylkoSzablony`. Dopisać test.
- **Uwaga:** to **zmiana zachowania**. Rekord znika naprawdę, a szablony zostają w „Moich szablonach”.

**W3. Import projektu i szablonu nie sprawdza wymiarów obrazów ✔ – S**

- **Gdzie:** `src/dane/archiwum.ts:143-162` (`sprawdzZasob`) w porównaniu z `:610-647` (`importujOzdobnik`).
- **Opis:** przy imporcie `.kartyrpg` i `.kartyrpg-szablon` obraz jest sprawdzany tylko po sygnaturze
  PNG/JPG. PNG o ogromnych wymiarach („bomba pikseli”) trafia do biblioteki i wywraca dekodowanie
  w podglądzie. Wymiary z `OpisZasobu` nie są porównywane z nagłówkiem. Pełną kontrolę (`MAKS_PIKSELI`,
  `MAKS_BAJTOW_OBRAZU`, zgodność wymiarów) ma tylko import ozdobnika.
- **Poprawka:** przenieść tę kontrolę do `sprawdzZasob` dla obrazów i dopisać test.

**W4. Zapis projektu nie jest atomowy – M**

- **Gdzie:** `src/dane/baza.ts:1355-1409` (`zapisz`).
- **Opis:** `przeniesDoBiblioteki` i `rejestrujSzablonyProjektuWBibliotece` piszą w osobnych
  transakcjach, zanim zapisze się sam projekt. Błąd w ostatnim kroku (np. `brakZasobu`) zostawia
  osierocone wpisy w bibliotece i w „Moich szablonach”.
- **Poprawka:** walidację `brakZasobu` zrobić przed wszystkimi zapisami, a `rejestrujSzablony`
  wywoływać dopiero po udanej transakcji projektu.

**W5. Błąd migracji gubi kopię bezpieczeństwa – M**

- **Gdzie:** `src/dane/migracjaSzablonow.ts:124-156`, `src/dane/migracjaBiblioteki.ts:137-161`.
- **Opis:** wyjątek przy migracji jednego projektu jest tylko logowany. Mimo to stan zmienia się na
  „gotowa”, a `kopiaMigracji` jest czyszczona, więc projekt, który nie przeszedł, nie ma już ani
  ponownej próby, ani kopii.
- **Poprawka:** jeśli choć jeden projekt się nie przeniósł, zostawić kopię i zapisać w `meta` listę
  nieprzeniesionych.

**W6. Historia „Cofnij” wskazuje stare id zasobów po deduplikacji – M**

- **Gdzie:** `src/ui/useProjekt.ts:172-175`, `:332-335`.
- **Opis:** po zapisie z deduplikacją projekt jest przepisywany przez `przepiszZasobyProjektu`,
  ale wpisy w `historia.przeszle` zostają przy starych id. „Cofnij” przywraca odwołania do obrazów
  albo ozdobników, których już nie ma.
- **Poprawka:** przepisać też stany w historii.

**W7. Przejście z kroku Karty do „nowy-szablon” zapisuje zmiany bez pytania – S**

- **Gdzie:** `src/ui/EdytorStrona.tsx:27-29`, `src/ui/useProjekt.ts:190-193`, `src/ui/zapisReczny.tsx:52`.
- **Opis:** przy tym przejściu `autozapis` zmienia się z false na true w trakcie życia hooka, więc
  niezapisane zmiany z kroku Karty zapisują się po cichu.
- **Poprawka:** dodać `nowy-szablon` do tras z zapisem ręcznym albo ustalać `autozapis` raz,
  przy montowaniu. To **zmiana zachowania**.

### Druk

**W8. Obrazy pominięte w PDF giną po cichu – M**

- **Gdzie:** `src/druk/pdf.ts:464-467, 742-760`, `src/druk/budowaPdf.ts:125-137`, `src/druk/pdf.worker.ts:7`.
- **Opis:** `scenyDoPdf` zwraca listę `pominieteObrazy`, ale `zbudujPdf` i worker oddają tylko bajty.
  Uszkodzony obraz znika z PDF, a UI pisze „PDF gotowy”.
- **Poprawka:** przekazać listę przez worker i `pdfWWatku` i pokazać ostrzeżenie w statusie.

**W9. Pobieranie PDF przy zerze kart i wielokrotne kliknięcia – S–M**

- **Gdzie:** `src/ui/kartka/EdytorKartki.tsx:1466-1548, 2359-2362`, `src/ui/pdfWWatku.ts:14-45`.
- **Opis:** po odznaczeniu wszystkich kart powstaje pusty PDF. Kolejne kliknięcia uruchamiają kilka
  workerów z pełną kopią obrazów. Nie da się przerwać pracy workera, a po zamknięciu edytora worker
  działa dalej i na końcu pobiera plik.
- **Poprawka:** wyłączyć przycisk przy 0 kartach i w trakcie generowania. Dodać `AbortSignal`, który
  wywołuje `worker.terminate()` przy odmontowaniu edytora.

**W10. Filtr odznaczonych kart skopiowany 3 razy – S**

- **Gdzie:** `src/ui/kartka/EdytorKartki.tsx:490-499, 1418-1425, 1469-1478`.
- **Opis:** ten sam filtr jest skopiowany w trzech miejscach, więc łatwo o rozjazd podglądu i PDF.
- **Poprawka:** jedna funkcja `taliePoOdznaczeniu` w `druk/` z testem.

**W11. Warstwa `druk` importuje z `dane` – S**

- **Gdzie:** `src/druk/dwustronny.ts:1`, `src/druk/budowaPdf.ts:1`.
- **Opis:** oba pliki importują `../dane/rewers` (`rewersKarty`, `czyDwustronnyWlaczony`), czyli
  z warstwy wyższej. Odwraca to kierunek warstw.
- **Poprawka:** przenieść obie funkcje do `model/` lub `druk/`, a `dane/rewers` niech je
  eksportuje dalej.

**W12. Granice cięcia ignorują przesunięcie tyłów – M**

- **Gdzie:** `src/druk/budowaPdf.ts:89-92, 116-118`, `src/druk/arkusz.ts:1246-1253`.
- **Opis:** `graniceCiecia` uwzględnia tylko kalibrację przodu. Duża korekta tyłu może wypchnąć kartę
  poza margines drukarki.
- **Poprawka:** uwzględnić większą z obu korekt albo pokazać ostrzeżenie.

### UI i stabilność

**W13. Błędny adres wywraca całą aplikację ✔ – S**

- **Gdzie:** `src/ui/App.tsx:133, 157`, `src/ui/EdytorStrona.tsx:47, 51, 110, 118`, `src/main.tsx`.
- **Opis:** `decodeURIComponent` działa w renderze bez `try/catch`, a `<App/>` nie ma `GranicaBledu`.
  Adres `#/szablon/%E0` kończy się białym ekranem.
- **Poprawka:** dodać `bezpiecznyDekod` i owinąć `<App/>` w `GranicaBledu`.

**W14. Miniatury „Moich szablonów” mogą zostać na stałe puste – S**

- **Gdzie:** `src/ui/start/ListaProjektow.tsx:215-261`.
- **Opis:** klucz trafia do `wyrenderowaneKarty` przed `await`. Gdy w tym czasie zmieni się
  filtr, wynik jest odrzucany, ale klucz zostaje oznaczony jako gotowy, więc kafelek nie dostanie
  już miniatury.
- **Poprawka:** dopisywać klucz dopiero po zastosowaniu wyniku.

**W15. Krok Karty przelicza SVG wszystkich kart przy każdym renderze ✔ – M**

- **Gdzie:** `src/ui/karty/EkranKart.tsx:192-220, 895-925, 1093-1098`.
- **Opis:** `renderujKarte` i `scenaDoSvg` wykonują się w renderze dla każdej widocznej karty, więc
  każdy znak w polu albo kliknięcie zaznaczenia przelicza wszystkie karty.
- **Poprawka:** komponent `KafelekKarty` w `React.memo` albo pamięć wyników
  `WeakMap<Karta, string>`, tak jak `pamiecKart` w `EdytorKartki`.

**W16. Separator Struktury nie kończy przerwanego gestu – S**

- **Gdzie:** `src/ui/szablon/EdytorDrzewa.tsx:1807-1842`.
- **Opis:** brakuje obsługi `pointercancel` i `lostpointercapture`. Po przerwanym geście ruch myszy
  zmienia wysokość panelu Struktury bez wciśniętego przycisku.
- **Poprawka:** kończyć gest także w `pointercancel` i `lostpointercapture`.

**W17. Zmiana `?powrot=` przeładowuje szablon i kasuje zmiany – S**

- **Gdzie:** `src/ui/szablon/EdytorSzablonuStrona.tsx:114-206`.
- **Opis:** efekt ładowania zależy od `zapytanie`, więc zmiana samego `?powrot=` wczytuje szablon
  z bazy od nowa. Niezapisane zmiany i historia przepadają.
- **Poprawka:** usunąć `zapytanie` z zależności efektu.

**W18. Blob-URL-e wszystkich obrazów tworzone przy każdej edycji szablonu – M**

- **Gdzie:** `src/ui/szablon/EdytorSzablonuStrona.tsx:208-224`.
- **Opis:** przy każdej edycji powstają od nowa adresy blob wszystkich obrazów, a stare są zwalniane.
  Przy dużych obrazach to zbędna praca i miganie podglądu.
- **Poprawka:** uzależnić przeliczenie tylko od zasobów, nie od całego projektu.

**W19. Dwie implementacje importu `.kartyrpg` o różnym zachowaniu – M**

- **Gdzie:** `src/ui/start/OknoNowyProjekt.tsx:156-166` w porównaniu z `src/ui/start/PanelImportu.tsx:113-129`.
- **Opis:** okno „Nowy projekt” przy kolizji id po cichu tworzy kopię. Panel importu pokazuje okno
  rozwiązania kolizji.
- **Poprawka:** jedna funkcja `importujPlikProjektu`, używana w obu miejscach.

### Martwy i pozostawiony kod

**W20. Martwe pliki i eksporty ✔ – S**

- **Pliki bez importów:** `src/ui/kartka/SzablonyProjektu.tsx` (165 linii) i
  `src/ui/rewers/RewersyProjektu.tsx` (177 linii).
- **`src/ui/AktywnyProjektKontekst.ts`:** kontekst ma dostawcę, ale nikt go nie czyta
  (`useAktywnyProjekt` nie ma użyć).
- **Eksporty bez użycia:** `bazaUI.nowyProjektPustaKarta`, `mojeSzablony.duplikujPozycje`,
  `ladujPodglady.useUruchomPodglady`, `swobodnyMysz.mmNaPx`.
- **Eksporty używane tylko w testach (logika martwa w aplikacji):**
  - `dane/biblioteka.ts`: `szablonyUzywajace`, `dodajElementDoBiblioteki`, `usunElementZBiblioteki`,
    `dodajRamke9ZObrazu`, `zmienElementBiblioteki`;
  - `dane/archiwum.ts`: `eksportujOzdobnik`, `dodajOzdobnikZPaczki`;
  - `ui/szablon/linijki.ts`: `kreskiLinijki`, `mmNaProcentLinijki`, `pozycjeLiniiOsi`, `pxNaMm`;
  - `start/nowyProjektLogika.ts`: `czyMoznaUtworzyc`, `przelaczStrone`, `kluczPodpowiedziDolnej`;
  - `start/ladujPodglady.ts` i `ladujPrzyklady.ts`: `wynik*`, `blad*`, `ponowPodglady`.
- **Gałąź martwa:** `rodzaj: 'pozycja'` w `CelUsuniecia` (`mojeSzablony.ts:75-253`,
  `ListaProjektow.tsx:318-348`).
- **Poprawka:** usunąć razem z ich testami. Zachowanie aplikacji się nie zmienia.

**W21. Stare trasy „Stwórz własne karty” ✔ – M**

- **Gdzie:** `src/ui/App.tsx:14-23, 121-129, 198-205`, `start/WlasneKarty.tsx`,
  `start/WybierzStroneSzablonu.tsx`, `start/KreatorStrona.tsx`, linki powrotu w
  `szablon/EdytorKarty.tsx:192, 262`, testy `testy/ekran-wlasnych.spec.ts`, `testy/wlasne.spec.ts`
  i `testy/dwustronny.spec.ts:153`.
- **Opis:** trasy `#/wlasne`, `#/wlasne/nowy`, `#/wlasne/nowy/awers` i `#/wlasne/nowy/rewers` nie mają
  linku ze Startu (UI2 i Plan S). Działają tylko przez ręczny adres i przez linki powrotu z edytora
  szablonu w projekcie.
- **Poprawka:** decyzja właściciela. Proponuję przekierować je na Start albo do „Moich szablonów”
  i usunąć komponenty. `KatalogGoogleFonts.tsx` przenieść z `kartka/` do `biblioteki/`.

**W22. Stary tryb edycji własnego projektu w `EdytorKartki` – L**

- **Gdzie:** `src/ui/kartka/EdytorKartki.tsx:2086-2200` (osobny `<header className="pasek-gorny">`,
  „Cofnij/Ponów”, `PrzyciskZapisu`), `PanelKart.tsx`, `PanelNaglowka.tsx`, `PanelRewersuIAwersu.tsx`,
  `MenuRewersu.tsx`, trasy `#/projekt/<id>/szablon|rewers|nowy-szablon` w `EdytorStrona.tsx`.
- **Opis:** po Planie S własne projekty obsługują `EkranKart` (krok Karty) i `#/szablon/<id>`. Stary
  tryb jest dostępny tylko przez `#/projekt/<id>` bez przyrostka (np. projekty „rewersowe” w
  `ListaProjektow.tsx:586`, link w `EdytorDrzewa.tsx:716`).
- **Poprawka:** decyzja właściciela. Proponuję przekierować `#/projekt/<id>` własnego projektu
  na `/karty` i usunąć stary tryb (ok. 2000 linii).

**W23. Nieużywane klucze i18n i klasy CSS – S–M**

- **i18n:** ok. 92 klucze `pl.ts`/`en.ts` bez użycia. Przykłady:
  - `start.baner*` i `start.wsparcie*`,
  - `nowyProjekt.pusta*`, `nowyProjekt.krok3*`, `nowyProjekt.zSzablonu*`,
  - `linie.*` (stara sekcja linii cięcia), `uklad.tytul`,
  - `edytor.nowySzablon`, `edytor.przyciaganieWl|Wyl`,
  - `szablon.bibliotekaKrotko`, `biblioteka.tytul`, `karty.grupaSzablony`.
- **CSS:**
  - `App.css`: ok. 61 klas bez użycia z 378 (np. cały `.start-baner*`, `.start-wsparcie*`,
    `.kafelki-gier`, `.siatka-ukladow`, `.miniatura-rewersu`, `.zakladki-listy`, `.filtr-szablonow`);
  - `oknoNowyProjekt.css`: 13 klas (`.np-szablon-btn`, `.np-podglad-pliku`, `.np-btn-*` …);
  - `edytorUi2.css`: `.edytor-ui2-nowy-szablon`;
  - `edytory.css`: `.panel-biblioteki`, `.linie-ciecia`, `.narzedzia-podgladu`;
  - `ui2.css`: `.ui2-obszar-roboczy`.
- **Poprawka:** usunąć po ręcznym sprawdzeniu każdej pozycji. Dodać test, który wykrywa klucze
  i18n bez użycia (obok testu zgodności kluczy PL/EN).

**W24. Bardzo duże pliki – L (każdy osobno)**

- `EdytorKartki.tsx`: jeden komponent ma ok. 2700 linii. Proponowane hooki: `usePowiekszenie`,
  `useBudowaStron`, `useSkrotyKlawiszowe`, `useGestyMyszy`, `useDodawanieKarty`, `useDrukPdf`.
  Proponowane komponenty: `PanelBocznyEdytora`, `NaglowekEdytoraKartki`. Łatwiej będzie po W22.
- `EdytorDrzewa.tsx`: komponent `EdytorDrzewa` ma ok. 1700 linii. Proponowane pliki:
  `PasekStanuEdytora`, `PrawyPanelEdytora`, `NaglowekStruktury`, `MenuSzablon`, hooki
  `useGranicaStruktury` i `useMenuPopup` (wzorzec „klik poza” jest powtórzony 3 razy).
- `druk/arkusz.ts`: `zbudujArkusz` (ok. 800 linii) podzielić na `zbudujSiatke`, `zbudujMieszane`,
  `zbudujPojedyncza` ze wspólnym wykończeniem strony.
- `PanelWezla.tsx` (ok. 620 linii) i `PanelTypu.tsx` (ok. 430 linii): podzielić na sekcje
  i wydzielić wspólny typ propsów.
- `dane/baza.ts`: wydzielić `bazaBiblioteki.ts` i `bazaSzablonow.ts`, a `baza.ts` zostawić jako
  cienką fasadę.

---

## KOSMETYCZNE

| #   | Gdzie                                                                                                                                     | Opis                                                                                        | Poprawka                                                  | Rozm. |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ----- |
| C1  | `ozdobniki/svgImport.ts:366-373`                                                                                                          | `rgb(.,1,2)` daje `#NaNNaN01` zamiast „nieznany kolor”; zapisuje się w danych ozdobnika     | `Number.isFinite` → `null`                                | S     |
| C2  | `ozdobniki/svgImport.ts:569-592`                                                                                                          | kolor `stop` gradientu nie jest walidowany (nieznana nazwa → czarny bez raportu)            | wspólna walidacja koloru                                  | S     |
| C3  | `silnik/liczby.ts:2-5`                                                                                                                    | `liczba(NaN)` → `"NaN"` w atrybutach SVG (rozjazd SVG/PDF)                                  | `Number.isFinite` → `'0'` + test                          | S     |
| C4  | `model/arkusz.ts:152`, `dane/rewers.ts:202`, `druk/arkusz.ts:389`, `druk/pdf.ts:85`                                                       | 4 kopie jasności koloru / parsowania hex                                                    | jedno `model/kolory.ts`                                   | S     |
| C5  | `model/geometria.ts:31`, `silnik/liczby.ts:2`, `druk/pdf.ts:430,438,488`, `dane/zgodnosc.ts:102,118`                                      | kilka różnych sposobów zaokrąglania                                                         | `liczba` oparta na `zaokraglij`                           | S     |
| C6  | `wspolne/koloryPrzyciskow.ts:1`                                                                                                           | import typu z `ui/motyw` (naruszenie warstw)                                                | przenieść typ `Motyw` do `wspolne/`                       | S     |
| C7  | `dane/googleFonts.ts:1625-1672` i `1849-1893`                                                                                             | dwie prawie identyczne pętle pobierania wariantu; brak limitu bajtów przed `arrayBuffer()`  | wspólna funkcja + `odczytajZLimitem` z `galeriaOnline.ts` | M     |
| C8  | `dane/aiUklad.ts:24`                                                                                                                      | klucz localStorage poza `wspolne/ustawienia.ts` (zasada CLAUDE.md)                          | przenieść stałą                                           | S     |
| C9  | `dane/obrazy.ts:8`, `ui/eksportObrazow.ts:39`                                                                                             | `MAKS_PIKSELI` zdefiniowane 2×                                                              | import z `dane/obrazy`                                    | S     |
| C10 | `dane/archiwum.ts:83-110`                                                                                                                 | limity ZIP liczone z deklarowanego `originalSize`                                           | sprawdzić faktyczny rozmiar po rozpakowaniu + test        | S     |
| C11 | `dane/aktualizacjaSzablonu.ts:223,268,301…`                                                                                               | komunikaty `Error` po polsku poza i18n                                                      | `BladDanych` + klucze                                     | S     |
| C12 | `druk/pdf.ts:60`, `druk/budowaPdf.ts:25`                                                                                                  | dwa różne typy `ObrazDoPdf`                                                                 | zmienić nazwę drugiego na `ZasobObrazuPdf`                | S     |
| C13 | `druk/dwustronny.ts:182`                                                                                                                  | `filter` po stronach w pętli – O(strony×karty)                                              | grupowanie w `Map`                                        | S     |
| C14 | `druk/dwustronny.ts:368-465`, `druk/arkusz.ts:1539-1611`                                                                                  | strona testowa zbudowana 2×; wersja dwustronna nie obsługuje mieszanych rozmiarów           | wspólne `polaTestowe`                                     | M     |
| C15 | `ui/karty/EkranKart.tsx:223-250` i `312-341`                                                                                              | dwie wersje „dodaj kartę” z różnym wyborem talii                                            | `dodajKarteDoTalii` w `dane/kartka.ts`                    | S     |
| C16 | `ui/karty/EkranKart.tsx:430,1028`                                                                                                         | „przybliżone arkusze” = karty/9 niezależnie od rozmiaru                                     | liczyć z `druk/arkusz` lub opisać                         | S     |
| C17 | `ui/karty/EkranKart.tsx:446-475`                                                                                                          | pasek „Cofnij” po aktualizacji zakłada `wersja+1` nawet bez zmiany                          | pokazać pasek tylko po zmianie                            | S     |
| C18 | `ui/start/OknoNowyProjekt.tsx:85-89`, `EkranKart.tsx:159-168`                                                                             | szukanie bez normalizacji diakrytyków (inne niż `doSzukania`)                               | użyć `doSzukania`                                         | S     |
| C19 | 6 miejsc (`EdytorKartki.tsx:2668,2836`, `ImportDanych.tsx:161`, `OknoStartuMausritter.tsx`, `OknoNowyProjekt.tsx`, `OknoNowySzablon.tsx`) | własne okna modalne obok `OknoModalne.tsx`; brak pułapki fokusu, Escape w trakcie tworzenia | rozszerzyć `OknoModalne`                                  | M     |
| C20 | `EdytorKartki.tsx:2958`, `EdytorDrzewa.tsx:1061`                                                                                          | 3 mechanizmy komunikatów „… — Cofnij” obok `PasekKomunikatu`                                | `usePasekKomunikatu`                                      | M     |
| C21 | `szablon/Kreator.tsx:297`, `kartka/SekcjaLiniiCiecia.tsx:109`                                                                             | surowe `<input type=color>` zamiast `PoleKoloru` (bez „Kolorów projektu”)                   | `PoleKoloru`                                              | S     |
| C22 | `swobodnyMysz.ts:41`, `linijki.ts`                                                                                                        | 3 implementacje px↔mm                                                                       | jedna para funkcji                                        | S     |
| C23 | nazwy w kodzie: `TrybBibliotekiEdytora`, `useSzablonBiblioteki`, `zapiszSzablonWBibliotece`, `dane/bibliotekaSzablonow`                   | „biblioteka” dla szablonów (tylko w kodzie, UI jest poprawne)                               | zmiana nazw: `trybSamodzielny`, `szablonyWlasne`…         | M     |
| C24 | `ListaProjektow.tsx:496`                                                                                                                  | klucz `biblioteka.gotowe` użyty w liście projektów                                          | własny klucz `lista.gotowe`                               | S     |
| C25 | `ListaProjektow.tsx:585` vs `importSzablonu.ts:12`                                                                                        | dwa `adresProjektu`                                                                         | jeden helper                                              | S     |
| C26 | `ListaProjektow.tsx:419-432`                                                                                                              | nazwy formatów (POKER, TAROT…) wpisane na sztywno                                           | tabela w `model/`                                         | S     |
| C27 | `App.tsx:171-184, 221-233`                                                                                                                | stopka skopiowana 2×                                                                        | komponent `Stopka`                                        | S     |
| C28 | `useGestSwobodny.ts:142,214-228`                                                                                                          | brak anulowania `requestAnimationFrame` przy odmontowaniu                                   | efekt sprzątający                                         | S     |
| C29 | `EdytorSzablonuStrona.tsx:353-358`                                                                                                        | stan „błąd zapisu” nie znika po kolejnych edycjach                                          | reset przy zmianie wersji                                 | S     |
| C30 | `biblioteki/Biblioteki.tsx:44-52`                                                                                                         | blob-URL tworzony w `useMemo`, zwalniany w efekcie                                          | utworzyć w efekcie                                        | S     |
| C31 | `svgImport.ts:464-768`                                                                                                                    | `importujSvg` ma ok. 400 linii (kod kluczowy dla bezpieczeństwa)                            | wydzielić `audytujDrzewo`                                 | M     |
| C32 | `dane/baza.ts:662-701, 607`                                                                                                               | każde `wczytaj` ładuje bajty całej biblioteki; każdy zapis czyta całą bibliotekę            | leniwe ładowanie – tylko po decyzji, zmiana architektury  | L     |

## Braki w testach (krytyczne ścieżki)

- `projektyUzywajace` z szablonami (K1) oraz `usunProjekt` / `migawka` / `przywroc` poza
  `szablonyNiezalezne.test.ts`.
- `zmienZZasobami` w samodzielnym edytorze szablonu (K2): edycja w trakcie importu obrazu.
- `importXlsx.ts`: limity ZIP w XLSX. Import ZIP z zafałszowanym `originalSize`. Import projektu
  z PNG o ogromnych wymiarach (W3).
- `pdfWWatku` i `pdf.worker`: fallback, błąd z workera, `terminate`. Filtr odznaczonych kart (W10)
  i pobieranie przy 0 kartach (W9).
- Ozdobnik z archiwum ze złośliwą nazwą albo ścieżką (`"><script>`): czy podgląd w bibliotece
  escapuje.
- Migracja z błędem jednego projektu (W5).
- Test wykrywający nieużywane klucze i18n (W23).

---

## Proponowana kolejność prac (małe, niezależne PR-y)

Każdy PR to osobna gałąź od `main`. Przy każdym oznaczam: **[R]** – czysta refaktoryzacja bez zmiany
zachowania, **[B]** – poprawka błędu (zmienia zachowanie, opisane w PR).

| PR  | Zakres                                                                                                        | Typ | Rozm. |
| --- | ------------------------------------------------------------------------------------------------------------- | --- | ----- |
| 1   | **K1** – ostrzeżenie o zasobach używanych w „Moich szablonach” + test                                         | B   | M     |
| 2   | **K2 + W17 + C29** – samodzielny edytor szablonu: brak utraty edycji, `?powrot=`, stan błędu                  | B   | S–M   |
| 3   | **W13** – bezpieczne dekodowanie trasy + `GranicaBledu` wokół `App`                                           | B   | S     |
| 4   | **W3 + C10** – walidacja obrazów i rozmiarów przy imporcie `.kartyrpg` / `.kartyrpg-szablon` + testy          | B   | S     |
| 5   | **W8 + W9 + W10** – druk: ostrzeżenie o pominiętych obrazach, blokada przy 0 kartach i w trakcie, jeden filtr | B   | M     |
| 6   | **W20** – martwe pliki i eksporty (bez W21/W22)                                                               | R   | S     |
| 7   | **W23** – nieużywane klucze i18n i klasy CSS + test kluczy                                                    | R   | S–M   |
| 8   | **W14 + W16 + C28 + C30** – drobne błędy efektów i gestów                                                     | B   | S     |
| 9   | **W15** – memoizacja kafelków w kroku Karty                                                                   | R   | M     |
| 10  | **W11 + C6** – porządek warstw (druk ↛ dane, wspólne ↛ ui)                                                    | R   | S     |
| 11  | **C1–C5, C9, C12** – liczby, kolory, zaokrąglenia: wspólne funkcje + ochrona przed NaN                        | R/B | S     |
| 12  | **W4 + W5** – atomowość zapisu i bezpieczna migracja                                                          | B   | M     |
| 13  | **W6 + W7** – historia po deduplikacji, autozapis przy przejściu                                              | B   | M     |
| 14  | **W19 + C15 + C18 + C24 + C25 + C27** – duplikaty w UI startu i kroku Karty                                   | R   | M     |
| 15  | **C7 + C8 + C11** – Google Fonts (jedna pętla, limit), klucz AI, i18n błędów                                  | R/B | M     |
| 16  | **C19 + C20 + C21** – wspólne okna modalne, komunikaty, pole koloru                                           | R   | M     |
| —   | **Wymagają decyzji właściciela:**                                                                             |     |       |
| 17  | **W1** – wygaszenie „rewersów globalnych” (migracja do „Moich szablonów”)                                     | B   | M     |
| 18  | **W2** – usuwanie projektu bez schowka `tylkoSzablony`                                                        | B   | M     |
| 19  | **W21** – usunięcie tras `#/wlasne…` (przekierowanie)                                                         | B   | M     |
| 20  | **W22** – usunięcie starego trybu edycji w `EdytorKartki`                                                     | B   | L     |
| 21  | **W24** – podział dużych plików (po jednym pliku na PR, po W22)                                               | R   | L     |
| 22  | **C23** – zmiana nazw „biblioteka” → „Moje szablony” w kodzie                                                 | R   | M     |
| 23  | **W12, C14, C16, C17, C26, C31, C32** – według potrzeb                                                        | –   | –     |

Proponuję zacząć od PR 1–5 (błędy, które mogą zepsuć dane albo aplikację). Potem PR 6–7 (szybkie
porządki, które zmniejszą kod przed większymi zmianami). Pozycje 17–20 najlepiej zrobić przed
podziałem dużych plików (21), bo usuną dużą część kodu, który trzeba by dzielić.

### Plan W21 + W22 – wariant A (decyzja właściciela, 30.11.2026)

Cztery etapy; po każdym przerwa na akceptację właściciela.

1. **A1 – przepięcie wejść** (PR #170, scalony): import `.kartyrpg-szablon` ze Startu → „Moje
   szablony” i edytor `#/szablon/<id>`; projekty „samego tyłu” z listy → krok Karty (link „Edytuj
   tył”).
   - **Przeniesione do etapu 3:** przepięcie „Przejdź do kart →” w edytorze szablonu w projekcie
     (`robKarty` w `src/ui/szablon/EdytorKarty.tsx`) na krok Karty (`#/projekt/<id>/karty`; projekty
     gier jak dotąd). Około 18 testów e2e i pomocnik `kartaNaKartce` w `testy/szablonUI.ts` klikają
     ten przycisk tylko po to, żeby dojść do starego Edytora kart. Robimy to jako **pierwszy PR
     etapu 3**, razem z przepisaniem `kartaNaKartce` i tych testów.
2. **Rozmiar czcionki w kroku Karty** – nowa funkcja (nadpisania rozmiaru w projekcie: jedna karta
   albo wszystkie karty szablonu; „przywróć z szablonu”; zmniejsz/zwiększ wszystko na karcie).
3. **A2** – przekierowanie `#/wlasne…` → Start z zakładką „Moje szablony”, przepisanie testów e2e
   i pomocników (`szablonUI.ts`, `kartkaUI.ts`) na nowe ścieżki, w kilku PR-ach, bez osłabiania
   testów. Pierwszy PR: „Przejdź do kart →” (patrz wyżej).
4. **A3** – usunięcie starego trybu edycji projektów własnych (edytor szablonu i tyłu w projekcie
   `#/projekt/<id>/szablon|rewers/…` i kreator `#/projekt/<id>/nowy-szablon` – decyzja właściciela,
   zgodnie z Planem S szablony edytuje się w „Moich szablonach”; `PanelKart`, `PanelRewersuIAwersu`,
   `MenuRewersu`, kreator `#/wlasne/nowy/rewers` itd.); część Mausrittera zostaje.

### Etap 3 (A2) – postęp i testy tylko starego trybu

- **PR 1:** „Przejdź do kart →” w edytorze szablonu projektu własnego prowadzi do kroku Karty
  (`#/projekt/<id>/karty`; projekty gier bez zmian). Pomocnik `kartaNaKartce` zastąpiony przez
  `kartaWKrokuKart` (`testy/szablonUI.ts`); wzorce `przyklady.spec.ts` to teraz podgląd karty
  w prawym panelu kroku Karty (5 nowych PNG).
- **Funkcje, których krok Karty nie ma (blokują A3)** – testy sprawdzają je nadal w starym Edytorze
  kart, wchodząc wprost na `#/projekt/<id>` (`kartaWStarymEdytorze`, komentarz „TYLKO STARY EDYTOR
  KART”):
  - wgrywanie obrazu i wybór „z biblioteki” w polu obrazu karty, kadr („Skala”) i ostrzeżenie DPI
    w panelu karty – `dekoracje.spec.ts`, `import-tabeli.spec.ts` (CSV z obrazem), `drukarnia.spec.ts`;
  - lista wyboru odmiany (przełącznik) w danych karty – `odmiany.spec.ts`;
  - czyszczenie tekstu wklejonego z PDF w polach karty – `wklejanie-pdf.spec.ts` (krok 3);
  - „Przód dla wszystkich kart” i usuwanie karty z kartki – `import-tabeli.spec.ts`;
  - dalsze części karty („Ciąg dalszy”) jako osobne karty na kartce – `kontynuacja.spec.ts` (końcówka);
  - przeciąganie karty na kartce przy podglądzie tyłów – `dwustronny.spec.ts` (regresja NaN);
  - przypisania tyłu w panelach „Zaznaczone karty” / „Pomoc” – `rewersy.spec.ts` (do przepisania
    na wybór tyłu w kroku Karty w kolejnym PR).
- **TYLKO STARY EDYTOR – edytor i kreator szablonu w projekcie, dawny kreator** (testy idą
  okno „Nowy szablon” → `#/szablon/<id>` → „Zrób karty…”, a dalej `#/projekt/<id>/nowy-szablon`
  i zakładka „Tył”; komentarz „TYLKO STARY EDYTOR”):
  - „Kolory projektu” przy polach koloru – `kolory-projektu.spec.ts`;
  - „Rozmiar jak w szablonie” i „Przypisz ten tył do szablonu” w kreatorze przodu w projekcie –
    `przod-tyl.spec.ts` (4 testy);
  - okno „Zmiana rozmiaru powiązanego szablonu” (kopia w nowym rozmiarze, skalowanie) w edytorze tyłu
    w projekcie – `przod-tyl.spec.ts`;
  - wspólna wartość przykładowa pola przodu i tyłu – `przod-tyl.spec.ts`;
  - „projekt samego tyłu” (krok Karty z „Edytuj tył”) i „Rozmiar jak w szablonie” / „Odblokuj”
    w kreatorze tyłu – tylko dawny kreator `#/wlasne/nowy/rewers` (`przod-tyl.spec.ts`, 2 testy);
  - białe panele pod polami przy kolorowym tle karty – dawny kreator dostawał kolor od razu; okno
    „Nowy szablon” koloru nie ma, pomocnik `kreatorSzablonu` ustawia panele w panelu „Wygląd”;
  - format Bridge (57×89 mm) – w oknie tylko „Własny”; Mini Euro: okno 44×67 mm, dawny kreator
    44×68 mm (niespójność do decyzji).
- kreator szablonu (kontrast, fokus, forced-colors, Enter zatwierdza, napisy EN) – testy idą teraz
  przez kreator w projekcie `#/projekt/<id>/nowy-szablon` (pomocnik `doKreatoraWProjekcie`):
  `kontrast-edytory.spec.ts` (3 testy), `ui-etap1.spec.ts` (mobile + Enter), `jezyk.spec.ts`. Okno
  „Nowy szablon” nie ma Entera (brak `<form>`); przełączanie języka w trakcie kreatora z zachowaniem
  wpisanych wartości zniknęło razem z ekranem `#/wlasne/nowy/awers` (kreator w projekcie nie ma menu
  Ustawienia, okno jest modalne).
- podkład (zdjęcie pod szablonem) zapisuje się tylko z projektem – w edytorze „Moich szablonów”
  znika po przeładowaniu (`swobodny-mysz.spec.ts`, test przez kreator w projekcie);
- pusta kartka ze slotami (siatka bez kart, menu pustego slotu z rozmiarem szablonu) – projekt
  z „Zrób karty…” ma kartkę bez przodu; `wlasne.spec.ts` sprawdza papier w kroku Druk;
- zmiana nazwy projektu – tylko w kroku Druk i w starym Edytorze kart (krok Karty nie ma pola).
- **TYLKO STARY EKRAN – po przekierowaniu `#/wlasne…` na Start (PR testy 6) niedostępne, testy
  z `test.skip` do decyzji właściciela (przenieść na Start albo usunąć w A3):**
  - przykładowe szablony (6 kafelków tworzących projekt z kartą) i import szablonu wprost do
    projektu – `ekran-wlasnych.spec.ts` (cały plik);
  - galeria online szablonów i import z adresu URL – `galeria-online.spec.ts`, `odbior-m5.spec.ts`
    (odbiór M5 zaczyna od galerii; M5-1 i M5-4 sprawdzają też `wklejanie-pdf` i
    `pdf-warstwa-tekstowa`);
  - kreator tyłu z „Rozmiar jak w szablonie” / „Odblokuj” i „projekt samego tyłu” –
    `przod-tyl.spec.ts` (2 testy; krok Karty dalej obsługuje takie projekty z bazy);
  - układ dawnych ekranów (menu „Własne karty”, wybór Przód/Tył, lewe menu kreatora) –
    `ui-etap3.spec.ts` (1 test), `ui-etap1.spec.ts` (część testu kolorów, wydzielona).
- Projekt z „Zrób karty…” trafia do bazy dopiero przy pierwszym zapisie (Ctrl+S albo zmiana);
  do tego czasu stan pokazuje „✓ zapisano”.
- **Zastąpione elementy starego interfejsu** (sprawdzane teraz odpowiednikiem w kroku Karty):
  link „Edytuj szablon …” z panelu karty (→ Wstecz przeglądarki, `szablon.spec.ts`), „← Powrót”
  z Edytora kart (→ Wstecz, `ui-etap3.spec.ts`), „Eksportuj szablon CSV” w panelach „Pomoc”
  i „Zaznaczone karty” (→ „Eksport do CSV” w lewym pasku, `szablon-czcionki-csv.spec.ts`),
  nagłówek panelu karty (→ nazwa na kafelku, `uwagi-ux.spec.ts`).
- **Decyzja właściciela (wariant a):** okno „Nowy szablon” z układem startowym (PR #174), przycisk
  „Zrób karty z tego szablonu →” w `#/szablon/<id>` (PR #175; rogi i kolor były już w tym edytorze).
  Potem przekierowanie `#/wlasne…` i testy przez ścieżkę okno → `#/szablon/<id>` → „Zrób karty…”.

### Etap 3.5 – stan listy „tylko w starym trybie” (1.12.2026)

Lista porzuconych potwierdzona przez właściciela 1.12.2026 (zastępuje listę ułożoną wcześniej
przeze mnie).

**Przeniesione do nowego trybu (krok Karty, „Moje szablony”, Start):**

| Funkcja ze starego trybu                                         | Gdzie teraz                                                               | PR         |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------- | ---------- |
| Podkład w edytorze szablonu zapisuje się                         | `#/szablon/<id>`                                                          | #184       |
| Przykładowe szablony, galeria online, import z URL               | Start → zakładka „Przykłady”                                              | #187       |
| Obraz w polu karty: biblioteka, wgrywanie, kadr, ostrzeżenie DPI | krok Karty, panel „Karta”                                                 | #188       |
| Przypisanie tyłu: karta, wszystkie karty, **szablon, talia**     | krok Karty, panel „Karta”                                                 | #140, #196 |
| „Ciąg dalszy” przy przepełnionym polu                            | krok Karty: „Utwórz ciąg dalszy” (prawdziwe karty, nie wirtualne)         | #197       |
| Lista wyboru odmiany (przełącznik)                               | krok Karty, panel „Karta”                                                 | #198       |
| Czyszczenie tekstu wklejonego z PDF w polach karty               | krok Karty, panel „Karta”                                                 | #199       |
| „Duplikuj szablon”                                               | „Moje szablony” (kafelek) i menu „Szablon ▾” – było już od Planu S        | #140       |
| Format Bridge 57×89, Mini Euro 44×68, Enter zatwierdza okno      | okno „Nowy szablon”                                                       | #200       |
| „Rozmiar jak w szablonie” przy tworzeniu tyłu                    | okno „Nowy szablon”: „Rozmiar jak…” przy tyle                             | #200       |
| „Przypisz ten tył do szablonu”                                   | krok Karty: „Tył kart szablonu”                                           | #196       |
| Zmiana nazwy projektu                                            | nagłówek kroku Karty                                                      | #201       |
| „Przód dla wszystkich kart”, usuwanie karty                      | krok Karty: „Zaznacz wszystkie” (Ctrl+A) → „Przenieś na szablon…”, „Usuń” | #140, #203 |
| Zmiana kolejności kart (przeciąganie)                            | krok Druk: przeciąganie, „Wcześniej” / „Później” (kartka mieszana)        | #203       |
| „Rozmiar jak…” kopiuje zaokrąglenie rogów przodu                 | okno „Nowy szablon”                                                       | #203       |

**Porzucone – decyzja właściciela (usunąć w A3 razem z testami „TYLKO STARY…”):**

- dawna kartka ze slotami i dawny Edytor kart dla projektów własnych (**Mausritter zostaje**);
- „Przód dla wszystkich kart” – zastępuje go „Zaznacz wszystkie” → „Przenieś na szablon…”
  (usuwanie kart w kroku Karty działa: „Usuń” i Ctrl+A → „Usuń”, sprawdza `plan-s-s5.spec.ts`);
- przeciąganie kart przy podglądzie tyłów – krok Druk nie pozwalał ustawić kolejności, więc przed
  A3 przeniosłem samą zmianę kolejności (#203); reszta porzucona;
- kreator szablonu w projekcie, edytor szablonu/tyłu w projekcie (`#/projekt/<id>/szablon/…`,
  `#/projekt/<id>/rewers/…`, `#/projekt/<id>/nowy-szablon`) i dawny kreator (`#/wlasne/nowy/…`);
- import szablonu wprost do projektu – zastępuje go import do „Moich szablonów”;
- tworzenie projektu samego tyłu w dawnym kreatorze – zastępuje go „Zrób karty z tym tyłem →”;
- „Kolory projektu”;
- okno zmiany rozmiaru powiązanego szablonu;
- wspólna wartość przykładowa przodu i tyłu;
- białe panele pod polami, „Odblokuj”, przełączanie języka w trakcie kreatora;
- dawne ekrany (`#/wlasne`, `#/gry/inne`) – przekierowania zostają;
- karta ×2 dzielona po przeładowaniu na dwie ×1 (opis w #189) – ma zniknąć razem
  z `normalizujKartki` / starym układem kartki.

Odbiór M5 (`odbior-m5.spec.ts`) przepisany na nową ścieżkę (Start → „Przykłady” → „Moje
szablony” → „Zrób karty…” → krok Karty → Druk) i włączony (#203).
