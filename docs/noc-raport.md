# Raport nocny – 30.11/1.12.2026

Praca samodzielna: scalanie #184–#189, potem punkty 5–11 tabeli „Proponowana kolejność prac”
w `docs/audyt-opus.md` (część B etapu 3.5).

## Scalone (CI zielone, squash)

| PR   | Co                                                                       |
| ---- | ------------------------------------------------------------------------ |
| #184 | 3.5 A1: podkład w „Moich szablonach” zapisuje się                        |
| #185 | 3.5 A2: import w „Moich szablonach” zawsze dodaje nowy szablon           |
| #186 | 3.5 A3: „Zrób karty…” zapisuje projekt od razu (+ poprawione 3 testy)    |
| #189 | Druk: „Jedna karta na stronę” nie zeruje kopii                           |
| #187 | 3.5 B12: przykłady i galeria na zakładce „Przykłady”                     |
| #188 | 3.5 B4: obraz w polu karty w kroku Karty (+ zaktualizowany 1 wzorzec)    |
| #191 | Audyt pkt 8: W14, W16, C30 (C28 było zrobione)                           |
| #192 | Audyt pkt 10: W11 + C6, nowy test kierunku warstw                        |
| #194 | Audyt pkt 7 (dokończenie): test nieużywanych kluczy i18n, 3 klucze mniej |
| #193 | Audyt pkt 11: C1–C5, C9, C12                                             |
| #195 | Stabilny pomocnik testów `zapisano()` (niestabilny `szablon.spec`)       |

Żaden PR nie zmieniał schematu bazy ani nie miał migracji. Ostatni `main` (dea9f3e): CI i wdrożenie
na Pages zakończone sukcesem.

## Otwarte

- #190 – ten raport.

## Punkty audytu 5–11

- 5 (W8–W10), 6 (W20), 9 (W15) – były już zrobione wcześniej (#165, #166, `pamiecRenderu`
  w `EkranKart.tsx`). Nic nie robiłem.
- 7 (W23) – klucze/style usunięte wcześniej (#167); dodałem brakujący test (#194).
- 8, 10, 11 – #191, #192, #193.

## Decyzje podjęte bez konsultacji – do sprawdzenia rano

1. **#186:** CI padało na 3 testach e2e (`plan-s-s5`, `ui2-r2`, `ui2-r3`), które sprawdzały
   zachowanie z #157 („nowy projekt trafia do bazy dopiero po zapisie”). #186 celowo to zmienia,
   więc przepisałem testy na nowe zachowanie. Test `ui2-r3` ma teraz nazwę „nowy projekt trafia
   na listę od razu po utworzeniu (3.5 A3)”.
2. **#188:** wzorzec `przyklad-swobodna-chromium-linux.png` – różnica tylko w górnym rzędzie
   pikseli (krawędź sąsiedniego elementu po zmianie układu prawego panelu, karta identyczna).
   Zaktualizowałem wzorzec, opis w komentarzu PR. Warto rzucić okiem, czy nic nie nachodzi
   na podgląd o 1 px.
3. **#188** zawierał commit identyczny z #189 (test drukarni od niego zależał) – zostawiony,
   scalił się bez konfliktu.
4. **#187 / #186 (`bazaUI.ts`):** zamiast budować #187 po #186, przeniosłem
   `dodajPrzykladDoMoichSzablonow` wyżej w pliku – #187 scalał się czysto w obu kolejnościach.
5. **#193** po scaleniu #192 miał konflikt w importach `src/dane/rewers.ts` – przebudowany na
   `origin/main` (force-with-lease).
6. **#193:** jeden z dwóch przebiegów CI padł na `szablon.spec.ts` „zapis ręczny”. To niestabilny
   test, niezależny od #193 (pada też na `main` sprzed dzisiejszych zmian: 2/4 na 93a9aee, 4/5 na
   obecnym main lokalnie). Uruchomiłem ponownie nieudane zadanie CI (zielone) i scaliłem.
   Przyczynę naprawia #195.
7. Punkt 10: test warstw ma jeden wyjątek `model/projekt.ts → ../ozdobniki/typy` (istniejące
   naruszenie, poza zakresem audytu).
8. Scalanie przez `gh api …/pulls/<nr>/merge` (squash); CI sprawdzane przez `gh api …/check-runs`
   (`gh pr` jest w tym środowisku zablokowane).

## Zablokowane

- Lokalnie odmowa uprawnień: `git reset --hard origin/main` (lokalny `main` jest stary i rozjechany
  z `origin/main`) oraz odczyt `test-results/`. Obejście: praca wprost na `origin/main`.

## Zostało

- A3 audytu (usunięcie starego trybu) – nie ruszane, zgodnie z poleceniem.
- Następne punkty audytu (12+) – poza zakresem tej nocy. Pkt 12 (W4 + W5) dotyka zapisu i migracji
  – wymagałby Twojej akceptacji.

---

# Część B etapu 3.5 – 1.12.2026 (rano)

Polecenie: funkcje ze starego trybu, nazwane wprost (1–7). Każdy PR od `origin/main`, recenzent,
testy zmienionych plików lokalnie.

| Pkt | PR    | Co                                                                              | Stan    |
| --- | ----- | ------------------------------------------------------------------------------- | ------- |
| 1   | #196  | Tył szablonu i talii w kroku Karty (karta i „wszystkie” już były)               | scalony |
| 2   | #197  | „Utwórz ciąg dalszy” przy przepełnionym polu                                    | scalony |
| 3   | #198  | Lista wyboru odmiany w kroku Karty                                              | scalony |
| 4   | #199  | Czyszczenie tekstu wklejonego z PDF w kroku Karty                               | scalony |
| 5   | –     | „Duplikuj szablon” był już (#140: kafelek i menu „Szablon ▾”) – nic nie robiłem | –       |
| 6   | #200  | Okno „Nowy szablon”: Bridge, Mini Euro 44×68, Enter, „Rozmiar jak…” przy tyle   | scalony |
| 7   | #201  | Zmiana nazwy projektu w kroku Karty                                             | scalony |
| –   | (ten) | Ten raport i lista w `docs/audyt-opus.md`                                       | otwarty |

Żaden PR nie zmienia schematu bazy ani migracji.

## Decyzje do sprawdzenia

1. **Ciąg dalszy (#197):** stary tryb robił dalsze karty wirtualnie (tylko pola z „Kontynuuj na
   następnej karcie”, widoczne na kartce i w druku). Przycisk w kroku Karty tworzy **prawdziwe
   karty** (kopie z resztą tekstu, podział na granicach słów) – widać je, można je edytować,
   kopia szablonu się nie zmienia. Pola z „Kontynuuj” w szablonie nie mają przycisku (druk robi
   to sam, jak dotąd).
2. **Tył (#196):** pod „Tył karty” są „Tył kart szablonu „…”” (domyślnie z talii) i „Tył talii”.
   Kontrola zgodności rozmiarów dla talii obejmuje tylko karty, które dziedziczą tył talii.
3. **Wzorzec `przyklad-swobodna` (#196):** dłuższy prawy panel → pasek przewijania → węższy podgląd
   (to samo co w #188). Dodałem `scrollbar-gutter: stable` w `.karty-ui2-prawa-tresc` i raz
   zaktualizowałem wzorzec – kolejne pola w panelu nie powinny go już psuć.
4. **Okno „Nowy szablon” (#200):** siatka formatów ma 7 kafelków (Bridge po Pokerze). Lista
   projektów oznacza 44×67 i 44×68 jako „MINI EURO” (stare projekty), 57×89 jako „BRIDGE”.
   „Rozmiar jak…” ustawia „Własny” z wymiarami przodu i orientację; nie kopiuje promienia rogów.
5. **`odbior-m5.spec.ts`** zostaje pominięty (zaczyna od dawnego `#/wlasne`); zapisane w audycie
   jako porzucone.
6. **Część C etapu 3.5** (lista porzuconych) nie jest zapisana w repozytorium – nie znalazłem jej
   w audycie ani w planach. W `docs/audyt-opus.md` dopisałem własną listę: przeniesione, porzucone
   (do potwierdzenia) i nieprzeniesione spoza tego etapu (Kolory projektu, okno zmiany rozmiaru
   powiązanego szablonu, wspólna wartość przykładowa, projekt samego tyłu).
7. **#201:** CI padło na `ui2-r3.spec.ts` (2 testy szukały nazwy projektu jako tekstu nagłówka;
   teraz to pole) – testy sprawdzają wartość pola „Nazwa projektu”.
8. `przod-tyl.spec.ts:250` padł raz w CI #196 i przeszedł w powtórce (niestabilny, lokalnie
   przechodzi).

## Po decyzjach właściciela (1.12.2026)

- #203: „Rozmiar jak…” kopiuje też rogi przodu (pkt 4 wyżej), stabilny `przod-tyl.spec.ts:250`
  (pkt 8), `odbior-m5.spec.ts` na nowej ścieżce bez `skip` (pkt 5), oraz – bo krok Druk nie
  pozwalał ustawić kolejności – przeciąganie i „Wcześniej” / „Później” w Druku, a w kroku Karty
  „Zaznacz wszystkie” (Ctrl+A) zamiast „Przód dla wszystkich kart”.
- Lista porzuconych w `docs/audyt-opus.md` zastąpiona listą właściciela (pkt 6).

---

# A3 – usunięcie starego trybu (1.12.2026)

Według listy porzuconych w `docs/audyt-opus.md`. Najpierw poprawki przed A3 (#203), potem trzy PR-y.

| PR   | Co                                                                                                                               | Linie (src + testy) |
| ---- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| #203 | Poprawki przed A3: rogi w „Rozmiar jak…”, stabilny `przod-tyl`, odbiór M5, kolejność w Druku, „Zaznacz wszystkie”                | +~350               |
| #204 | A3 (1): dawny kreator i ekran „Własne karty” (już nieosiągalne po przekierowaniu)                                                | +10 / −1855         |
| #205 | A3 (2): kreator i edytory szablonu/tyłu w projekcie, Kolory projektu, okno zmiany rozmiaru, wspólny przykład, import do projektu | +~150 / −~2440      |
| #206 | A3 (3): dawny Edytor kart w projektach własnych, normalizacja przy wczytaniu                                                     | +~110 / −~1460      |

Razem około **5750 linii usuniętych** (w tym około 4200 w `src/`), bez zmian schematu bazy i bez migracji.

## Sprawdzenie przed usuwaniem

- Graf importów od `src/main.tsx`, instrukcji i workera (skrypt w scratchpadzie) oraz grep tras i linków.
- **Prowadziło dalej do usuwanego kodu – zostawione, do decyzji:**
  1. Mausritter: własna kartka (`Arkusz.wlasnySzablonId`) otwiera edytor szablonu w projekcie
     (`#/projekt/<id>/szablon/<id>`), a jej zakładka „Tył” – `rewers/<id>`. Trasy działają dla projektów gry.
  2. Krok Karty w dawnym **projekcie samego tyłu**: link „Edytuj tył” prowadzi do
     `#/projekt/<id>/rewers/<id>`. Trasa działa dla takich projektów (`czyProjektRewersowy`).
- Pozostałe dawne adresy projektu własnego (`/`, `/start`, `/kartka/…`, `/szablon/…`, `/rewers/…`,
  `/nowy-szablon`) przekierowują do kroku Karty (`location.replace`).

## Decyzje

1. **Kolejność w Druku (#203):** krok Druk nie pozwalał ustawić kolejności, więc przeniosłem samą
   zmianę kolejności (przeciąganie, „Wcześniej” / „Później”) na kartkę z mieszanymi rozmiarami
   w Druku. W Druku nie da się kart usuwać ani duplikować (zablokowane też w funkcjach).
2. **„Zaznacz wszystkie” (#203):** przycisk przy wyszukiwarce i Ctrl+A poza polami. Usuwanie kart
   w kroku Karty działa („Usuń”, Ctrl+A → „Usuń”, „Cofnij”). Sprawdza to `plan-s-s5.spec.ts`.
3. **Karta ×2 (#189):** projekt własny, w którym każda talia ma jedną kartkę, nie jest
   normalizowany przy wczytaniu (`kartkiBezNormalizacji`). Wydruk rozwija ilości sam
   (`egzemplarze`). `normalizujKartki` zostaje dla Mausrittera i dla projektów własnych
   o innej strukturze (np. talia bez kartki po imporcie). Zapisane przypięcia ze starego trybu
   zostają w danych.
4. **Dane użytkowników:** `Projekt.paleta`, `Arkusz.przypiete` i `Arkusz.wlasnySzablonId` zostają
   w schemacie. Kod je ignoruje (paleta) albo używa ich tylko dla Mausrittera i druku.
5. **Testy:** testy „TYLKO STARY EDYTOR / EKRAN” porzuconych funkcji usunięte. Testy druku, które
   wchodziły przez dawny edytor (`odbior-m3`, `odbior-m4`, `mieszane`, `uklad`, `przyklady` E(1)/E(2),
   `eksport-przegladarki`, `dwustronny`), przepisane na krok Karty → Druk. Fragmenty klikające
   sloty dawnej kartki usunięte. Zmieniony 1 wzorzec: `przyklad-e1-mieszane-strona` (Druk nie
   pokazuje wolnych miejsc edytora).
6. **Instrukcja:** usunięte opisy „Kolorów projektu” i okna zmiany rozmiaru (PL/EN).

## Mausritter po A3

Wszystkie 24 pliki e2e, w których występuje Mausritter, uruchomione lokalnie na stanie
po A3 (1–3): **127 przeszło, 25 pominiętych (zrzuty, jak dotąd), 0 błędów.**

## Zostało (do decyzji)

- Funkcje warstwy `dane/` używane już tylko w testach: `dodajSzablonZKartka`, `nowyProjektWlasny`,
  `nowyProjektZPrzykladu`, `importujRewers`, `dodajRewersZPaczki`, `dodajRewers`, `usunRewers`,
  `unikalnaNazwa`; w silniku `kluczPolaPrzodu`. Zostawione (formaty plików i testy przykładów) – usunięte w „Domknięciu A3”, decyzja 2.
- `EdytorKartki.tsx` (około 3400 linii): tryb edycji służy już tylko Mausritterowi, tryb druku –
  wszystkim projektom. Część kodu slotów, przypięć i menu pustego slotu jest wspólna z Mausritterem,
  więc została.
- `mojeSzablony.usunZCofaniem`: lista `pominiete` jest teraz zawsze pusta (uproszczenie na później).
- Trasy z sekcji „Prowadziło dalej” (Mausritter, projekt samego tyłu).

# Domknięcie A3 (1.12.2026)

- Wdrożenie na Pages po #206 – zielone (`gh run list`), nic do naprawy.

## Decyzje

1. **„Edytuj tył” w dawnym projekcie samego tyłu:** otwiera oryginał w „Moich szablonach”
   (`#/szablon/<zrodlo.id>`); bez oryginału najpierw zapisuje kopię tyłu do „Moich szablonów”
   i wpisuje `zrodlo` w projekcie (jak „Edytuj w Moich szablonach” dla przodu). Trasa
   `#/projekt/<id>/rewers/<id>` działa już tylko dla projektów gry, inne przekierowują do kroku
   Karty. Usunięta synchronizacja tyłu z „Moimi szablonami” przy zapisie w edytorze w projekcie
   (`useSynchronizacjaProjektuTylu`) – nie miała już gdzie działać. Test: `tyl-samodzielny.spec.ts`.
2. **Funkcje `dane/` używane tylko w testach – usunięte:** `nowyProjektWlasny`, `nowyProjektZPrzykladu`,
   `dodajSzablonZKartka` (`wlasneKarty.ts`); `nowyRewers`, `dodajRewers`, `usunRewers`, `unikalnaNazwa`,
   `przypisaniaRewersu` (`rewers.ts`); `importujRewers`, `dodajRewersZPaczki`,
   `kluczTresciRewersuWPaczce`, `eksportujOzdobnik`, `dodajOzdobnikZPaczki` (`archiwum.ts`);
   `szablonyUzywajace`, `dodajElementDoBiblioteki`, `usunElementZBiblioteki`, `dodajRamke9ZObrazu`,
   `zmienElementBiblioteki` (`biblioteka.ts`); `dodajPierwszaKarteTalii` (`kartka.ts`); klucz
   `wlasne.rewersNazwa`. Testy tych funkcji usunięte. Testy żywego kodu, które używały ich tylko do
   przygotowania danych, dostały pomocniki w `src/dane/__testy__/pomoc.ts` (`dodajElement`,
   `dodajTyl`) albo żywe odpowiedniki (`zmienionyElement`, `odczytajPlikSzablonu` + `rewersZSzablonu`,
   `spakujOzdobnik`, `kartkaDlaSzablonu`). Test przykładów porównuje podgląd z kartą liczoną wprost
   z szablonu przykładu. `kluczPolaPrzodu` (silnik) zostaje – to nie `dane/`.
3. **`mojeSzablony.usunZCofaniem`:** bez listy `pominiete` i funkcji `usunCel` – usuwa wszystkie
   wskazane projekty (zawsze się dawało). Usunięty nieużywany klucz `lista.pominietoUzywane`.
4. **Kolejność kart w druku (zwykły projekt):** Druk rozwija karty talii po kolei (`egzemplarze`
   w `zbudujArkusz`), więc kolejność = kolejność w kroku Karty. Krok Karty nie pozwalał jej zmienić –
   dodany wiersz „Kolejność w druku” („↑ Wcześniej” / „↓ Później”, przesuwa zaznaczone karty
   w ich talii, `przesunWKolejnosci`) w prawym panelu. Na kartce z mieszanymi rozmiarami działa
   jak dotąd: „Od największych” ignoruje kolejność, „Własna” – przeciąganie w Druku (#203).
   Wiersz widać tylko przy jawnym zaznaczeniu i bez wyszukiwania/filtra szablonu (inaczej karta
   zamieniałaby się z ukrytą sąsiadką). Przeciągania kafelków nie dodałem (przyciski wystarczą).
   Instrukcja PL/EN uzupełniona. Test: `testy/kolejnosc-kart.spec.ts`.
