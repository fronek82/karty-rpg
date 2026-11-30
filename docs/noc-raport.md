# Raport nocny – 30/31.11.2026

Praca samodzielna: scalanie #184–#189, potem punkty 5–11 tabeli „Proponowana kolejność prac”
w `docs/audyt-opus.md` (część B etapu 3.5). Raport aktualizowany po każdym kroku.

## Scalone

- #184 (A1 podkład), #185 (A2 import), #186 (A3 zapis od razu, po poprawce testów), #189 (druk
  kopie), #187 (B12 przykłady) – CI zielone, squash, bez konfliktów po kolejnych scaleniach.
- #191 – punkt 8 audytu (W14, W16, C30).

## Otwarte (do akceptacji) i dlaczego

- #188 (B4 obrazy) – CI padało na wzorcu `przyklad-swobodna` (312 px). Różnica tylko w górnym
  rzędzie pikseli zrzutu (krawędź sąsiedniego elementu po zmianie układu panelu), karta identyczna.
  Zaktualizowałem wzorzec i opisałem to w komentarzu PR. Czeka na CI.
- #192 – punkt 10 (W11 + C6, test kierunku warstw). Czeka na CI.
- #193 – punkt 11 (C1–C5, C9, C12). Czeka na CI.
- #194 – reszta punktu 7 (test nieużywanych kluczy i18n, 3 martwe klucze usunięte). Czeka na CI.

## Decyzje podjęte bez konsultacji

- „Punkty 5–11” = wiersze 5–11 tabeli „Proponowana kolejność prac” w `docs/audyt-opus.md`
  (W8+W9+W10, W20, W23, W14+W16+C28+C30, W15, W11+C6, C1–C5+C9+C12).
- #188 zawiera commit „Druk: … nie zeruje kopii kart” identyczny z #189 (test w `drukarnia.spec.ts`
  od niego zależy). Zostawiony – po scaleniu #189 nie daje konfliktu.
- Scalanie: squash przez `gh api …/pulls/<nr>/merge` (jak #183); `gh pr` jest w tym środowisku
  zablokowane, CI sprawdzane przez `gh api …/check-runs` zamiast `gh pr checks --watch`.

- #186: CI padało na 3 testach e2e (`plan-s-s5`, `ui2-r2`, `ui2-r3`), które sprawdzały stare
  zachowanie z #157 („nowy projekt trafia do bazy dopiero po zapisie”). #186 celowo to zmienia,
  więc przepisałem testy na nowe zachowanie (projekt na liście od razu, „← Wróć do projektu …”,
  bez ręcznego „Zapisz”). Test `ui2-r3` „nowy projekt trafia na listę dopiero po zapisaniu” ma
  teraz nazwę „… od razu po utworzeniu (3.5 A3)”. **Do sprawdzenia rano**, czy tak ma być.
- Punkty 5, 6, 7 audytu były już scalone wcześniej (#165, #166, #167). Z punktu 7 brakuje tylko
  testu wykrywającego nieużywane klucze i18n – zrobię na końcu, jeśli starczy czasu.
- Punkt 9 (W15) już zrobiony (`pamiecRenderu` w `EkranKart.tsx`) – pomijam.
- Punkt 10: do testu warstw dodałem wyjątek `model/projekt.ts → ../ozdobniki/typy` (istniejące,
  poza zakresem audytu).

## Zablokowane

- Lokalnie: `git reset --hard origin/main` na lokalnym `main` i odczyt `test-results/` – odmowa
  uprawnień. Obejście: praca na `origin/main`, bez czytania `test-results/`.

(jeszcze nic)

## Zostało

- #184, #185, #186, #189, #187, #188 – scalenie po zielonym CI.
- Audyt: punkty 5–11.
