// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { KLUCZ_USTAWIEN_WIDOKU_KART, KLUCZ_WIELKOSCI_KAFELKOW } from '../../../wspolne/ustawienia';
import {
  czyWidokDomyslny,
  DOMYSLNE_USTAWIENIA_WIDOKU_KART,
  WIELKOSC_KAFELKA_DOMYSLNA,
  WIELKOSC_KAFELKA_MAKS,
  WIELKOSC_KAFELKA_MIN,
  wczytajUstawieniaWidokuKart,
  wczytajWielkoscKafelkow,
  zapiszUstawieniaWidokuKart,
  zapiszWielkoscKafelkow,
} from './pamiec';

afterEach(() => {
  window.localStorage.clear();
});

describe('wczytajWielkoscKafelkow / zapiszWielkoscKafelkow', () => {
  it('zwraca wartość domyślną, gdy brak wpisu lub wartość jest niepoprawna', () => {
    expect(wczytajWielkoscKafelkow()).toBe(WIELKOSC_KAFELKA_DOMYSLNA);
    window.localStorage.setItem(KLUCZ_WIELKOSCI_KAFELKOW, 'nie-liczba');
    expect(wczytajWielkoscKafelkow()).toBe(WIELKOSC_KAFELKA_DOMYSLNA);
    window.localStorage.setItem(KLUCZ_WIELKOSCI_KAFELKOW, '');
    expect(wczytajWielkoscKafelkow()).toBe(WIELKOSC_KAFELKA_DOMYSLNA);
  });

  it('zapisuje i odczytuje szerokość kafelków z ograniczeniem do dozwolonego zakresu', () => {
    zapiszWielkoscKafelkow(240);
    expect(window.localStorage.getItem(KLUCZ_WIELKOSCI_KAFELKOW)).toBe('240');
    expect(wczytajWielkoscKafelkow()).toBe(240);

    zapiszWielkoscKafelkow(50);
    expect(wczytajWielkoscKafelkow()).toBe(WIELKOSC_KAFELKA_MIN);

    zapiszWielkoscKafelkow(999);
    expect(wczytajWielkoscKafelkow()).toBe(WIELKOSC_KAFELKA_MAKS);
  });

  it('ogranicza ręcznie zmodyfikowaną wartość z localStorage poza zakresem', () => {
    window.localStorage.setItem(KLUCZ_WIELKOSCI_KAFELKOW, '10');
    expect(wczytajWielkoscKafelkow()).toBe(WIELKOSC_KAFELKA_MIN);
    window.localStorage.setItem(KLUCZ_WIELKOSCI_KAFELKOW, '800');
    expect(wczytajWielkoscKafelkow()).toBe(WIELKOSC_KAFELKA_MAKS);
  });
});

describe('wczytajUstawieniaWidokuKart / zapiszUstawieniaWidokuKart', () => {
  it('zapisuje i odczytuje ustawienia widoku z localStorage', () => {
    expect(wczytajUstawieniaWidokuKart()).toEqual(DOMYSLNE_USTAWIENIA_WIDOKU_KART);

    const ustawienia = { pole: 'koszt', kierunek: 'malejaco' as const, grupuj: 'szkola' };
    zapiszUstawieniaWidokuKart(ustawienia);
    expect(wczytajUstawieniaWidokuKart()).toEqual(ustawienia);
  });

  it('zwraca wartości domyślne dla błędnego JSON-a lub niepoprawnych pól', () => {
    window.localStorage.setItem(KLUCZ_USTAWIEN_WIDOKU_KART, '{zepsuty');
    expect(wczytajUstawieniaWidokuKart()).toEqual(DOMYSLNE_USTAWIENIA_WIDOKU_KART);

    window.localStorage.setItem(KLUCZ_USTAWIEN_WIDOKU_KART, 'null');
    expect(wczytajUstawieniaWidokuKart()).toEqual(DOMYSLNE_USTAWIENIA_WIDOKU_KART);

    window.localStorage.setItem(
      KLUCZ_USTAWIEN_WIDOKU_KART,
      JSON.stringify({ pole: 123, kierunek: 'bokiem', grupuj: 'szkola' }),
    );
    expect(wczytajUstawieniaWidokuKart()).toEqual({
      pole: '',
      kierunek: 'rosnaco',
      grupuj: 'szkola',
    });
  });
});

describe('czyWidokDomyslny', () => {
  it('zwraca true tylko gdy wszystkie ustawienia i wielkość kafelków są domyślne', () => {
    expect(czyWidokDomyslny(DOMYSLNE_USTAWIENIA_WIDOKU_KART, WIELKOSC_KAFELKA_DOMYSLNA)).toBe(true);
    expect(
      czyWidokDomyslny(
        { ...DOMYSLNE_USTAWIENIA_WIDOKU_KART, pole: 'koszt' },
        WIELKOSC_KAFELKA_DOMYSLNA,
      ),
    ).toBe(false);
    expect(
      czyWidokDomyslny(
        { ...DOMYSLNE_USTAWIENIA_WIDOKU_KART, kierunek: 'malejaco' },
        WIELKOSC_KAFELKA_DOMYSLNA,
      ),
    ).toBe(false);
    expect(
      czyWidokDomyslny(
        { ...DOMYSLNE_USTAWIENIA_WIDOKU_KART, grupuj: 'szkola' },
        WIELKOSC_KAFELKA_DOMYSLNA,
      ),
    ).toBe(false);
    expect(czyWidokDomyslny(DOMYSLNE_USTAWIENIA_WIDOKU_KART, WIELKOSC_KAFELKA_DOMYSLNA + 20)).toBe(
      false,
    );
  });
});
