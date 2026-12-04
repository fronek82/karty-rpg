// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { KLUCZ_WIELKOSCI_KAFELKOW } from '../../../wspolne/ustawienia';
import {
  WIELKOSC_KAFELKA_DOMYSLNA,
  WIELKOSC_KAFELKA_MAKS,
  WIELKOSC_KAFELKA_MIN,
  wczytajWielkoscKafelkow,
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
