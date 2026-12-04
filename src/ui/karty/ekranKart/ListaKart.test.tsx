// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Rewers, Szablon, Talia } from '../../../model/szablon';
import type { WyrenderowanaKarta } from '../../../silnik/karta';
import { ListaKart } from './ListaKart';
import type { WpisKarty } from './pamiec';

afterEach(() => {
  cleanup();
});

const szablon: Szablon = {
  id: 's1',
  nazwa: 'Zaklęcie',
  rozmiar: { tryb: 'mm', szerokosc: 63, wysokosc: 88 },
  korzen: {
    id: 'k',
    typ: 'kolumna',
    dzieci: [
      {
        id: 'p-opis',
        typ: 'tekst',
        nazwa: 'Opis',
        klucz: 'opis',
        styl: { czcionka: 'tresc', rozmiar: 3 },
      },
    ],
  },
};

const talia: Talia = { id: 't1', nazwa: 'Talia', karty: [] };

const wpis: WpisKarty = {
  talia,
  karta: { id: 'k1', szablonId: 's1', dane: { opis: 'Kula ognia' }, ilosc: 1 },
  szablon,
  rewers: undefined,
  etykieta: 'Kula ognia',
};

const wynikCzysty: WyrenderowanaKarta = {
  scena: { szer: 63, wys: 88, elementy: [], glify: {} },
  wezly: [],
  ostrzezenia: [],
};

function renderujListe(nadpisania: Partial<Parameters<typeof ListaKart>[0]> = {}) {
  const props: Parameters<typeof ListaKart>[0] = {
    widok: 'podglad',
    strona: 'przod',
    wielkoscKafelkow: 170,
    poleGrupowania: '',
    widoczneWpisy: [wpis],
    wszystkieWpisy: [wpis],
    aktywneIds: ['k1'],
    wybierzKarte: vi.fn(),
    otworzPodglad: vi.fn(),
    svgPrzodu: () => '<svg></svg>',
    svgTylu: () => '',
    renderPrzodu: () => wynikCzysty,
    nadUpuszczaniem: false,
    tylSamodzielny: undefined,
    otworzTylWMoichSzablonach: vi.fn(),
    kolumnyTabeli: [],
    wielowierszowePoSzablonie: new Map(),
    zmienPoleKarty: vi.fn(),
    zmienKopie: vi.fn(),
    wartoscSelectTylu: () => '__domyslny__',
    zmienTylKarty: vi.fn(),
    opcjeTylu: null,
    tylkoProblemy: false,
    wylaczTylkoProblemy: vi.fn(),
    kolejnoscNieaktualna: false,
    odswiezKolejnosc: vi.fn(),
    ...nadpisania,
  };
  return { ...render(<ListaKart {...props} />), props };
}

describe('ListaKart', () => {
  it('renderuje lupę jako osobny <button> obok przycisku kafelka bez zagnieżdżania', () => {
    const { props } = renderujListe();

    const kafelek = screen.getByTestId('kafelek-karty');
    const lupa = screen.getByTestId('kafelek-podglad');

    expect(kafelek.tagName).toBe('BUTTON');
    expect(lupa.tagName).toBe('BUTTON');
    expect(kafelek.contains(lupa)).toBe(false);

    fireEvent.click(kafelek);
    expect(props.wybierzKarte).toHaveBeenCalledTimes(1);
    expect(props.otworzPodglad).not.toHaveBeenCalled();

    fireEvent.click(lupa);
    expect(props.otworzPodglad).toHaveBeenCalledWith('k1');
    expect(props.wybierzKarte).toHaveBeenCalledTimes(1);
  });

  it('w pustym stanie filtra problemów (Podgląd i Tabela) pokazuje komunikat z przyciskiem „Pokaż wszystkie karty”', () => {
    const { rerender, props } = renderujListe({
      widok: 'podglad',
      tylkoProblemy: true,
      widoczneWpisy: [],
      wszystkieWpisy: [wpis],
    });

    expect(screen.getByText('Brak kart z problemami')).toBeTruthy();
    expect(screen.queryByTestId('strefa-upuszczania-szablonu')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Pokaż wszystkie karty' }));
    expect(props.wylaczTylkoProblemy).toHaveBeenCalledTimes(1);

    rerender(<ListaKart {...props} widok="tabela" />);
    expect(screen.getByText('Brak kart z problemami')).toBeTruthy();
    expect(screen.queryByTestId('tabela-kart')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Pokaż wszystkie karty' }));
    expect(props.wylaczTylkoProblemy).toHaveBeenCalledTimes(2);
  });

  it('gdy projekt nie ma żadnych kart, nie nadpisuje komunikatu o braku kart stanem filtra problemów', () => {
    renderujListe({
      widok: 'podglad',
      tylkoProblemy: true,
      widoczneWpisy: [],
      wszystkieWpisy: [],
    });

    expect(screen.queryByText('Brak kart z problemami')).toBeNull();
    expect(screen.getByTestId('strefa-upuszczania-szablonu')).toBeTruthy();
  });

  it('pokazuje pasek „Kolejność nieaktualna” (role="status") z przyciskiem „Odśwież” tylko gdy kolejność jest nieaktualna', () => {
    const { rerender, props } = renderujListe({ kolejnoscNieaktualna: false });
    expect(screen.queryByRole('status')).toBeNull();

    rerender(<ListaKart {...props} kolejnoscNieaktualna={true} />);
    const pasek = screen.getByRole('status');
    expect(pasek.textContent).toContain('Kolejność nieaktualna');
    fireEvent.click(screen.getByRole('button', { name: 'Odśwież' }));
    expect(props.odswiezKolejnosc).toHaveBeenCalledTimes(1);
  });

  it('renderuje SVG tyłu bezpośrednio w .karty-ui2-svg-box bez dodatkowego diva', () => {
    const rewers: Rewers = {
      id: 'r1',
      nazwa: 'Rewers',
      rozmiar: { tryb: 'mm', szerokosc: 63, wysokosc: 88 },
      korzen: { id: 'rk', typ: 'swobodny', dzieci: [] },
    };
    const wpisZRewersem: WpisKarty = { ...wpis, rewers };
    renderujListe({
      strona: 'obie',
      widoczneWpisy: [wpisZRewersem],
      wszystkieWpisy: [wpisZRewersem],
      svgTylu: () => '<svg data-testid="svg-tyl"></svg>',
    });

    const tyl = screen.getByTestId('podglad-tyl');
    expect(tyl.firstElementChild?.tagName.toLowerCase()).toBe('svg');
    expect(tyl.querySelector('div')).toBeNull();
  });
});
