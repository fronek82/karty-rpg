// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Szablon, Talia } from '../../../model/szablon';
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

describe('ListaKart', () => {
  it('renderuje lupę jako osobny <button> obok przycisku kafelka bez zagnieżdżania', () => {
    const wybierzKarte = vi.fn();
    const otworzPodglad = vi.fn();

    render(
      <ListaKart
        widok="podglad"
        strona="przod"
        wielkoscKafelkow={170}
        poleGrupowania=""
        widoczneWpisy={[wpis]}
        wszystkieWpisy={[wpis]}
        aktywneIds={['k1']}
        wybierzKarte={wybierzKarte}
        otworzPodglad={otworzPodglad}
        svgPrzodu={() => '<svg></svg>'}
        svgTylu={() => ''}
        renderPrzodu={() => wynikCzysty}
        nadUpuszczaniem={false}
        tylSamodzielny={undefined}
        otworzTylWMoichSzablonach={vi.fn()}
        kolumnyTabeli={[]}
        wielowierszowePoSzablonie={new Map()}
        zmienPoleKarty={vi.fn()}
        zmienKopie={vi.fn()}
        wartoscSelectTylu={() => '__domyslny__'}
        zmienTylKarty={vi.fn()}
        opcjeTylu={null}
      />,
    );

    const kafelek = screen.getByTestId('kafelek-karty');
    const lupa = screen.getByTestId('kafelek-podglad');

    expect(kafelek.tagName).toBe('BUTTON');
    expect(lupa.tagName).toBe('BUTTON');
    expect(kafelek.contains(lupa)).toBe(false);

    fireEvent.click(kafelek);
    expect(wybierzKarte).toHaveBeenCalledTimes(1);
    expect(otworzPodglad).not.toHaveBeenCalled();

    fireEvent.click(lupa);
    expect(otworzPodglad).toHaveBeenCalledWith('k1');
    expect(wybierzKarte).toHaveBeenCalledTimes(1);
  });
});
