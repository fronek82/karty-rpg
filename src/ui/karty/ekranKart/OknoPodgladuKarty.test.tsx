// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Rewers, Szablon, Talia } from '../../../model/szablon';
import type { WyrenderowanaKarta } from '../../../silnik/karta';
import { OknoPodgladuKarty } from './OknoPodgladuKarty';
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
        nazwa: 'Opis działania',
        klucz: 'opis',
        styl: { czcionka: 'tresc', rozmiar: 3 },
      },
    ],
  },
};

const rewers: Rewers = {
  id: 'r1',
  nazwa: 'Rewers',
  rozmiar: { tryb: 'mm', szerokosc: 63, wysokosc: 88 },
  korzen: { id: 'rk', typ: 'swobodny', dzieci: [] },
};

const talia: Talia = { id: 't1', nazwa: 'Talia', karty: [] };

const wpis1: WpisKarty = {
  talia,
  karta: { id: 'k1', szablonId: 's1', dane: { opis: 'Kula ognia' }, ilosc: 1 },
  szablon,
  rewers,
  etykieta: 'Kula ognia',
};

const wpis2: WpisKarty = {
  talia,
  karta: { id: 'k2', szablonId: 's1', dane: { opis: 'Tarcza' }, ilosc: 1 },
  szablon,
  rewers,
  etykieta: 'Tarcza',
};

const wynikZOstrzezeniem: WyrenderowanaKarta = {
  scena: { szer: 63, wys: 88, elementy: [], glify: {} },
  wezly: [],
  ostrzezenia: [{ pole: 'p-opis', komunikat: 'tekst-nie-miesci-sie' }],
};

const wynikCzysty: WyrenderowanaKarta = {
  scena: { szer: 63, wys: 88, elementy: [], glify: {} },
  wezly: [],
  ostrzezenia: [],
};

const svgPrzodu = (w: WpisKarty, sufiks: string) =>
  `<svg data-testid="svg-przod-${w.karta.id}-${sufiks}" width="63mm" height="88mm"></svg>`;
const svgTylu = (w: WpisKarty, sufiks: string) =>
  `<svg data-testid="svg-tyl-${w.karta.id}-${sufiks}" width="63mm" height="88mm"></svg>`;

describe('OknoPodgladuKarty', () => {
  it('renderuje SVG przodu, tytuł z numerem, przełącza na tył i pokazuje ostrzeżenie z nazwą pola', () => {
    render(
      <OknoPodgladuKarty
        wpisy={[wpis1, wpis2]}
        poczatkoweId="k1"
        stronaPoczatkowa="przod"
        svgPrzodu={svgPrzodu}
        svgTylu={svgTylu}
        renderPrzodu={(w) => (w.karta.id === 'k1' ? wynikZOstrzezeniem : wynikCzysty)}
        zamknij={vi.fn()}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Kula ognia (1 / 2)' })).toBeTruthy();
    expect(screen.getByTestId('svg-przod-k1-m')).toBeTruthy();
    expect(screen.getByTestId('podglad-ostrzezenia').textContent).toContain('Opis działania');

    fireEvent.click(screen.getByRole('tab', { name: 'Tył' }));
    expect(screen.getByTestId('svg-tyl-k1-m')).toBeTruthy();
    expect(screen.queryByTestId('svg-przod-k1-m')).toBeNull();
  });

  it('klawisz → przechodzi do następnej karty i zatrzymuje się na końcu, a Esc zamyka okno', () => {
    const zamknij = vi.fn();
    render(
      <OknoPodgladuKarty
        wpisy={[wpis1, wpis2]}
        poczatkoweId="k1"
        stronaPoczatkowa="przod"
        svgPrzodu={svgPrzodu}
        svgTylu={svgTylu}
        renderPrzodu={(w) => (w.karta.id === 'k1' ? wynikZOstrzezeniem : wynikCzysty)}
        zamknij={zamknij}
      />,
    );

    expect(
      (screen.getByRole('button', { name: 'Poprzednia karta' }) as HTMLButtonElement).disabled,
    ).toBe(true);

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: 'Tarcza (2 / 2)' })).toBeTruthy();
    expect(screen.getByTestId('svg-przod-k2-m')).toBeTruthy();
    expect(screen.queryByTestId('podglad-ostrzezenia')).toBeNull();
    expect(
      (screen.getByRole('button', { name: 'Następna karta' }) as HTMLButtonElement).disabled,
    ).toBe(true);

    // Kolejne → na ostatniej karcie nie zawija na początek.
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: 'Tarcza (2 / 2)' })).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(zamknij).toHaveBeenCalledTimes(1);
  });

  it('przycisk i klawisz + zwiększają skalę, a Rzeczywisty rozmiar przywraca 1:1 w mm', () => {
    render(
      <OknoPodgladuKarty
        wpisy={[wpis1]}
        poczatkoweId="k1"
        stronaPoczatkowa="przod"
        svgPrzodu={svgPrzodu}
        svgTylu={svgTylu}
        renderPrzodu={() => wynikCzysty}
        zamknij={vi.fn()}
      />,
    );

    const skalaEl = screen.getByTestId('podglad-skala');
    expect(skalaEl.textContent).toBe('100%');
    expect(screen.getByTestId('modal-podglad-przod').style.width).toBe('63mm');

    fireEvent.click(screen.getByRole('button', { name: 'Powiększ' }));
    expect(skalaEl.textContent).toBe('125%');

    fireEvent.keyDown(window, { key: '+' });
    expect(skalaEl.textContent).toBe('156%');

    fireEvent.click(screen.getByRole('button', { name: 'Rzeczywisty rozmiar' }));
    expect(skalaEl.textContent).toBe('100%');
    expect(screen.getByTestId('modal-podglad-przod').style.width).toBe('63mm');
  });

  it('ignoruje skróty z modyfikatorami Ctrl, Meta i Alt (np. Ctrl++ i Alt+←)', () => {
    render(
      <OknoPodgladuKarty
        wpisy={[wpis1, wpis2]}
        poczatkoweId="k2"
        stronaPoczatkowa="przod"
        svgPrzodu={svgPrzodu}
        svgTylu={svgTylu}
        renderPrzodu={() => wynikCzysty}
        zamknij={vi.fn()}
      />,
    );

    const skalaEl = screen.getByTestId('podglad-skala');
    fireEvent.keyDown(window, { key: '+', ctrlKey: true });
    fireEvent.keyDown(window, { key: '-', metaKey: true });
    fireEvent.keyDown(window, { key: 'ArrowLeft', altKey: true });

    expect(skalaEl.textContent).toBe('100%');
    expect(screen.getByRole('heading', { name: 'Tarcza (2 / 2)' })).toBeTruthy();
  });

  it('wylicza szerokość pudełka tyłu osobno z rozmiaru rewersu', () => {
    const innyRewers: Rewers = {
      ...rewers,
      id: 'r2',
      rozmiar: { tryb: 'mm', szerokosc: 70, wysokosc: 120 },
    };
    const wpisZInnymTylem: WpisKarty = { ...wpis1, rewers: innyRewers };

    render(
      <OknoPodgladuKarty
        wpisy={[wpisZInnymTylem]}
        poczatkoweId="k1"
        stronaPoczatkowa="obie"
        svgPrzodu={svgPrzodu}
        svgTylu={svgTylu}
        renderPrzodu={() => wynikCzysty}
        zamknij={vi.fn()}
      />,
    );

    expect(screen.getByTestId('modal-podglad-przod').style.width).toBe('63mm');
    expect(screen.getByTestId('modal-podglad-tyl').style.width).toBe('70mm');
  });

  it('zamyka okno zamiast skakać na indeks 0, gdy bieżąca karta znika z listy wpisów', () => {
    const zamknij = vi.fn();
    const onZmienId = vi.fn();
    const { rerender } = render(
      <OknoPodgladuKarty
        wpisy={[wpis1, wpis2]}
        poczatkoweId="k1"
        onZmienId={onZmienId}
        stronaPoczatkowa="przod"
        svgPrzodu={svgPrzodu}
        svgTylu={svgTylu}
        renderPrzodu={() => wynikCzysty}
        zamknij={zamknij}
      />,
    );

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(onZmienId).toHaveBeenCalledWith('k2');
    expect(screen.getByRole('heading', { name: 'Tarcza (2 / 2)' })).toBeTruthy();

    rerender(
      <OknoPodgladuKarty
        wpisy={[wpis1]}
        poczatkoweId="k2"
        onZmienId={onZmienId}
        stronaPoczatkowa="przod"
        svgPrzodu={svgPrzodu}
        svgTylu={svgTylu}
        renderPrzodu={() => wynikCzysty}
        zamknij={zamknij}
      />,
    );

    expect(zamknij).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('okno-podgladu-karty')).toBeNull();
  });
});
