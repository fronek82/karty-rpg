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

  it('Ctrl+kółko i Meta+kółko zmieniają skalę, a zwykłe kółko bez modyfikatora nie zmienia skali ani nie blokuje przewijania', () => {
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

    const obszar = screen.getByTestId('podglad-obszar');
    const skalaEl = screen.getByTestId('podglad-skala');

    // Zwykłe kółko bez Ctrl/Meta — nie zmienia skali i nie wywołuje preventDefault.
    const zwykleKolko = new WheelEvent('wheel', {
      deltaY: -100,
      bubbles: true,
      cancelable: true,
    });
    obszar.dispatchEvent(zwykleKolko);
    expect(zwykleKolko.defaultPrevented).toBe(false);
    expect(skalaEl.textContent).toBe('100%');

    // Ctrl + kółko w górę — powiększa i zatrzymuje domyślny zoom przeglądarki.
    const ctrlKolko = new WheelEvent('wheel', {
      deltaY: -40,
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    });
    fireEvent(obszar, ctrlKolko);
    expect(ctrlKolko.defaultPrevented).toBe(true);
    expect(Number.parseInt(skalaEl.textContent ?? '0', 10)).toBeGreaterThan(100);

    // Meta (⌘) + kółko w dół — pomniejsza i wywołuje preventDefault.
    const przedMeta = Number.parseInt(skalaEl.textContent ?? '0', 10);
    const metaKolko = new WheelEvent('wheel', {
      deltaY: 40,
      metaKey: true,
      bubbles: true,
      cancelable: true,
    });
    fireEvent(obszar, metaKolko);
    expect(metaKolko.defaultPrevented).toBe(true);
    expect(Number.parseInt(skalaEl.textContent ?? '0', 10)).toBeLessThan(przedMeta);
  });

  it('po powiększeniu z przejściem do przepełnienia pokazuje górę karty (scrollTop = 0), a przy dalszym powiększeniu utrzymuje kotwicę środka', () => {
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

    const obszar = screen.getByTestId('podglad-obszar');
    const karty = screen.getByTestId('podglad-karty');
    const przod = screen.getByTestId('modal-podglad-przod');

    expect(obszar.classList.contains('karty-ui2-podglad-obszar')).toBe(true);

    // Symulujemy geometrię: obszar 600×500, karta przy skali 1 ma 300×420 (mieści się),
    // po powiększeniu rośnie proporcjonalnie do szerokości w mm.
    const biezacaSkala = () => Number.parseFloat(przod.style.width) / 63;
    const szerKarty = () => 300 * biezacaSkala();
    const wysKarty = () => 420 * biezacaSkala();

    Object.defineProperties(obszar, {
      clientWidth: { get: () => 600, configurable: true },
      clientHeight: { get: () => 500, configurable: true },
      clientLeft: { get: () => 0, configurable: true },
      clientTop: { get: () => 0, configurable: true },
      scrollWidth: { get: () => Math.max(600, szerKarty() + 40), configurable: true },
      scrollHeight: { get: () => Math.max(500, wysKarty() + 40), configurable: true },
    });
    obszar.getBoundingClientRect = () => new DOMRect(0, 0, 600, 500);
    karty.getBoundingClientRect = () => {
      const w = szerKarty();
      const h = wysKarty();
      const lewo = w + 40 <= 600 ? (600 - w) / 2 : 20 - obszar.scrollLeft;
      const gora = h + 40 <= 500 ? (500 - h) / 2 : 20 - obszar.scrollTop;
      return new DOMRect(lewo, gora, w, h);
    };

    // Skala 1 → 1.25: wysokość karty 420 → 525 (+40 = 565 > 500).
    // Przejście z „mieści się” na „nie mieści się” ustawia scrollTop = 0 (góra karty).
    obszar.scrollTop = 15;
    fireEvent.click(screen.getByRole('button', { name: 'Powiększ' }));
    expect(obszar.scrollTop).toBe(0);

    // Karta już przekracza obszar (565 > 500); przewijamy do środka i powiększamy kolejny raz.
    obszar.scrollTop = 40;
    fireEvent.click(screen.getByRole('button', { name: 'Powiększ' }));
    expect(obszar.scrollTop).toBeGreaterThan(40);
  });

  it('ma strukturę wyśrodkowującą sceny i kontenera kart wewnątrz obszaru przewijania', () => {
    render(
      <OknoPodgladuKarty
        wpisy={[wpis1]}
        poczatkoweId="k1"
        stronaPoczatkowa="obie"
        svgPrzodu={svgPrzodu}
        svgTylu={svgTylu}
        renderPrzodu={() => wynikCzysty}
        zamknij={vi.fn()}
      />,
    );

    const obszar = screen.getByTestId('podglad-obszar');
    const scena = screen.getByTestId('podglad-scena');
    const karty = screen.getByTestId('podglad-karty');

    expect(obszar.classList.contains('karty-ui2-podglad-obszar')).toBe(true);
    expect(scena.classList.contains('karty-ui2-podglad-scena')).toBe(true);
    expect(karty.classList.contains('karty-ui2-podglad-karty')).toBe(true);
    expect(obszar.contains(scena)).toBe(true);
    expect(scena.contains(karty)).toBe(true);
    expect(karty.contains(screen.getByTestId('modal-podglad-przod'))).toBe(true);
    expect(karty.contains(screen.getByTestId('modal-podglad-tyl'))).toBe(true);
  });

  it('klawisze + / - zmieniają skalę, 1 przywraca 100%, a ← / → zmieniają kartę', () => {
    render(
      <OknoPodgladuKarty
        wpisy={[wpis1, wpis2]}
        poczatkoweId="k1"
        stronaPoczatkowa="przod"
        svgPrzodu={svgPrzodu}
        svgTylu={svgTylu}
        renderPrzodu={() => wynikCzysty}
        zamknij={vi.fn()}
      />,
    );

    const skalaEl = screen.getByTestId('podglad-skala');

    fireEvent.keyDown(window, { key: '+' });
    expect(skalaEl.textContent).toBe('125%');

    fireEvent.keyDown(window, { key: '+' });
    expect(skalaEl.textContent).toBe('156%');

    fireEvent.keyDown(window, { key: '-' });
    expect(skalaEl.textContent).toBe('125%');

    // Ctrl+1 jest ignorowane jak inne skróty z modyfikatorami.
    fireEvent.keyDown(window, { key: '1', ctrlKey: true });
    expect(skalaEl.textContent).toBe('125%');

    // Klawisz 1 bez modyfikatora przywraca rzeczywisty rozmiar (100%).
    fireEvent.keyDown(window, { key: '1' });
    expect(skalaEl.textContent).toBe('100%');
    expect(screen.getByTestId('modal-podglad-przod').style.width).toBe('63mm');

    // Nawigacja ← / → nadal działa.
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: 'Tarcza (2 / 2)' })).toBeTruthy();
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByRole('heading', { name: 'Kula ognia (1 / 2)' })).toBeTruthy();
  });

  it('przeciąganie obszaru lewym przyciskiem myszy przesuwa scrollLeft/scrollTop i ustawia stan przeciągania', () => {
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

    const obszar = screen.getByTestId('podglad-obszar');
    Object.defineProperties(obszar, {
      clientWidth: { value: 400, configurable: true },
      clientHeight: { value: 400, configurable: true },
      clientLeft: { value: 0, configurable: true },
      clientTop: { value: 0, configurable: true },
    });
    obszar.getBoundingClientRect = () => new DOMRect(0, 0, 400, 400);

    const setPointerCapture = vi.fn();
    const hasPointerCapture = vi.fn(() => true);
    const releasePointerCapture = vi.fn();
    obszar.setPointerCapture = setPointerCapture;
    obszar.hasPointerCapture = hasPointerCapture;
    obszar.releasePointerCapture = releasePointerCapture;

    const zdarzenieWskaznika = (
      typ: string,
      opcje: {
        pointerType?: string;
        button?: number;
        pointerId?: number;
        clientX?: number;
        clientY?: number;
      },
    ) => {
      const ev = new MouseEvent(typ, {
        bubbles: true,
        cancelable: true,
        button: opcje.button ?? 0,
        clientX: opcje.clientX ?? 0,
        clientY: opcje.clientY ?? 0,
      });
      Object.defineProperty(ev, 'pointerType', { value: opcje.pointerType ?? 'mouse' });
      Object.defineProperty(ev, 'pointerId', { value: opcje.pointerId ?? 1 });
      return ev;
    };

    obszar.scrollLeft = 100;
    obszar.scrollTop = 120;

    // Dotyk nie uruchamia przeciągania (zostaje natywne przewijanie).
    fireEvent(
      obszar,
      zdarzenieWskaznika('pointerdown', {
        pointerType: 'touch',
        pointerId: 2,
        clientX: 150,
        clientY: 150,
      }),
    );
    expect(obszar.getAttribute('data-przeciaganie')).toBeNull();
    expect(setPointerCapture).not.toHaveBeenCalled();

    // Lewy przycisk myszy rozpoczyna przeciąganie i przechwytuje wskaźnik.
    fireEvent(
      obszar,
      zdarzenieWskaznika('pointerdown', {
        pointerType: 'mouse',
        button: 0,
        pointerId: 1,
        clientX: 200,
        clientY: 200,
      }),
    );
    expect(obszar.getAttribute('data-przeciaganie')).toBe('true');
    expect(setPointerCapture).toHaveBeenCalledWith(1);

    // Przesunięcie o (-30, -45) zwiększa scrollLeft o 30 i scrollTop o 45.
    fireEvent(
      obszar,
      zdarzenieWskaznika('pointermove', {
        pointerType: 'mouse',
        pointerId: 1,
        clientX: 170,
        clientY: 155,
      }),
    );
    expect(obszar.scrollLeft).toBe(130);
    expect(obszar.scrollTop).toBe(165);

    // Puszczenie przycisku kończy przeciąganie i zwalnia wskaźnik.
    fireEvent(
      obszar,
      zdarzenieWskaznika('pointerup', {
        pointerType: 'mouse',
        pointerId: 1,
        clientX: 170,
        clientY: 155,
      }),
    );
    expect(obszar.getAttribute('data-przeciaganie')).toBeNull();
    expect(releasePointerCapture).toHaveBeenCalledWith(1);
  });

  it('w trybie Obie przy zgodnym rozmiarze tyłu z obrazem wyrównuje szerokość, renderuje SVG bezpośrednio i nie pokazuje ostrzeżenia o rozmiarze', () => {
    const rewersZObrazem: Rewers = {
      ...rewers,
      id: 'r-obr',
      korzen: {
        id: 'rk-obr',
        typ: 'swobodny',
        dzieci: [
          {
            id: 'p-obr-tyl',
            typ: 'obraz',
            zasob: 'obr-tyl',
            dopasowanie: 'wypelnij',
            pozycja: { x: 0, y: 0 },
            szerokosc: { mm: 63 },
            wysokosc: { mm: 88 },
          },
        ],
      },
    };
    const wpisZObrazem: WpisKarty = { ...wpis1, rewers: rewersZObrazem };

    render(
      <OknoPodgladuKarty
        wpisy={[wpisZObrazem]}
        poczatkoweId="k1"
        stronaPoczatkowa="obie"
        svgPrzodu={svgPrzodu}
        svgTylu={svgTylu}
        renderPrzodu={() => wynikCzysty}
        zamknij={vi.fn()}
      />,
    );

    const przod = screen.getByTestId('modal-podglad-przod');
    const tyl = screen.getByTestId('modal-podglad-tyl');
    expect(przod.style.width).toBe('63mm');
    expect(tyl.style.width).toBe(przod.style.width);
    expect(tyl.firstElementChild?.tagName.toLowerCase()).toBe('svg');
    expect(tyl.querySelector('div')).toBeNull();
    expect(document.querySelector('[data-komunikat="karta-inny-rozmiar"]')).toBeNull();
  });

  it('dla szablonu 70×120 i tyłu 63×88 zachowuje rzeczywistą szerokość obu stron i pokazuje ostrzeżenie o innym rozmiarze', () => {
    const szablon70x120: Szablon = {
      ...szablon,
      id: 's-duzy',
      rozmiar: { tryb: 'mm', szerokosc: 70, wysokosc: 120 },
    };
    const wpisRozny: WpisKarty = {
      ...wpis1,
      karta: { ...wpis1.karta, szablonId: 's-duzy' },
      szablon: szablon70x120,
      rewers,
    };

    render(
      <OknoPodgladuKarty
        wpisy={[wpisRozny]}
        poczatkoweId="k1"
        stronaPoczatkowa="obie"
        svgPrzodu={svgPrzodu}
        svgTylu={svgTylu}
        renderPrzodu={() => wynikCzysty}
        zamknij={vi.fn()}
      />,
    );

    expect(screen.getByTestId('modal-podglad-przod').style.width).toBe('70mm');
    expect(screen.getByTestId('modal-podglad-tyl').style.width).toBe('63mm');
    const komunikat = document.querySelector('[data-komunikat="karta-inny-rozmiar"]');
    expect(komunikat).not.toBeNull();
    expect(komunikat?.textContent).toContain('63×88');
    expect(komunikat?.textContent).toContain('70×120');
  });
});
