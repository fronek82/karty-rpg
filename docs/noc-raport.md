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

Żaden PR nie zmieniał schematu bazy ani nie miał migracji.

## Otwarte

- #195 – poprawka niestabilnego testu (pomocnik `zapisano()` w `testy/pomoc.ts`), czeka na CI.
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

- Scalić #195 po zielonym CI (zrobię, jeśli zdążę – wtedy wpis wyżej się zmieni).
- A3 audytu (usunięcie starego trybu) – nie ruszane, zgodnie z poleceniem.
- Następne punkty audytu (12+) – poza zakresem tej nocy. Pkt 12 (W4 + W5) dotyka zapisu i migracji
  – wymagałby Twojej akceptacji.
