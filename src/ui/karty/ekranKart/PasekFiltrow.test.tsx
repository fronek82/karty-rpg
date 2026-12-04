// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Projekt } from '../../../model/projekt';
import { WIELKOSC_KAFELKA_DOMYSLNA } from './pamiec';
import { PasekFiltrow } from './PasekFiltrow';

afterEach(() => {
  cleanup();
});

const projektBazowy: Projekt = {
  wersja: 38,
  id: 'p1',
  nazwa: 'Test',
  utworzono: '2026-01-01T00:00:00.000Z',
  zmieniono: '2026-01-01T00:00:00.000Z',
  role: {},
  szablony: [
    {
      id: 's1',
      nazwa: 'Zaklęcie',
      rozmiar: { tryb: 'mm', szerokosc: 63, wysokosc: 88 },
      korzen: { id: 'k', typ: 'kolumna', dzieci: [] },
    },
  ],
  talie: [],
  arkusze: [],
  zasoby: [],
};

const polaSortowania = [
  { klucz: 'koszt', nazwa: 'Koszt' },
  { klucz: 'szkola', nazwa: 'Szkoła' },
];

function renderujPasek(nadpisania: Partial<Parameters<typeof PasekFiltrow>[0]> = {}) {
  const props: Parameters<typeof PasekFiltrow>[0] = {
    widok: 'podglad',
    ustawWidok: vi.fn(),
    strona: 'przod',
    ustawStrona: vi.fn(),
    wielkoscKafelkow: WIELKOSC_KAFELKA_DOMYSLNA,
    ustawWielkoscKafelkow: vi.fn(),
    szukaj: '',
    ustawSzukaj: vi.fn(),
    liczbaProblemow: 0,
    tylkoProblemy: false,
    ustawTylkoProblemy: vi.fn(),
    polaSortowania,
    poleSortowania: '',
    ustawPoleSortowania: vi.fn(),
    kierunekSortowania: 'rosnaco',
    ustawKierunekSortowania: vi.fn(),
    poleGrupowania: '',
    ustawPoleGrupowania: vi.fn(),
    odswiezKolejnosc: vi.fn(),
    widoczneWpisy: [],
    zaznaczWszystkie: vi.fn(),
    projekt: projektBazowy,
    filtrSzablonu: '',
    ustawFiltrSzablonu: vi.fn(),
    ...nadpisania,
  };
  return { ...render(<PasekFiltrow {...props} />), props };
}

describe('PasekFiltrow', () => {
  it('ukrywa przycisk ⚠ przy N = 0 i wyłączonym filtrze, ale zostawia „⚠ 0” gdy filtr jest włączony', () => {
    const { rerender, props } = renderujPasek({ liczbaProblemow: 0, tylkoProblemy: false });
    expect(screen.queryByRole('button', { name: /Pokaż tylko karty z problemami/ })).toBeNull();

    const ustawTylkoProblemy = vi.fn();
    rerender(
      <PasekFiltrow
        {...props}
        liczbaProblemow={0}
        tylkoProblemy={true}
        ustawTylkoProblemy={ustawTylkoProblemy}
      />,
    );
    const przyciskZero = screen.getByRole('button', { name: /Pokaż tylko karty z problemami/ });
    expect(przyciskZero.textContent).toContain('0');
    expect(przyciskZero.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(przyciskZero);
    expect(ustawTylkoProblemy).toHaveBeenCalledWith(false);
  });

  it('przy liczbie problemów > 0 przełącza filtr z aria-pressed', () => {
    const ustawTylkoProblemy = vi.fn();
    const { rerender, props } = renderujPasek({
      liczbaProblemow: 3,
      tylkoProblemy: false,
      ustawTylkoProblemy,
    });
    const przycisk = screen.getByRole('button', { name: /Pokaż tylko karty z problemami/ });
    expect(przycisk.textContent).toContain('3');
    expect(przycisk.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(przycisk);
    expect(ustawTylkoProblemy).toHaveBeenCalledWith(true);

    rerender(
      <PasekFiltrow
        {...props}
        liczbaProblemow={3}
        tylkoProblemy={true}
        ustawTylkoProblemy={ustawTylkoProblemy}
      />,
    );
    expect(przycisk.getAttribute('aria-pressed')).toBe('true');
  });

  it('w menu Widok zmiana „Sortuj według” nie zmienia grupowania, a „Grupuj według” działa osobno', () => {
    const { props } = renderujPasek();

    const przyciskWidok = screen.getByRole('button', { name: 'Widok' });
    fireEvent.click(przyciskWidok);
    expect(screen.getByRole('dialog', { name: 'Widok' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Sortuj według'), { target: { value: 'koszt' } });
    expect(props.ustawPoleSortowania).toHaveBeenCalledWith('koszt');
    expect(props.ustawPoleGrupowania).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Grupuj według'), { target: { value: 'szkola' } });
    expect(props.ustawPoleGrupowania).toHaveBeenCalledWith('szkola');
    expect(props.ustawPoleSortowania).toHaveBeenCalledTimes(1);
  });

  it('„Przywróć domyślne” przywraca wszystkie ustawienia widoku i jest wyłączony przy domyślnych', () => {
    const { rerender, props } = renderujPasek();

    fireEvent.click(screen.getByRole('button', { name: 'Widok' }));
    const resetDomyslny = screen.getByRole('button', {
      name: 'Przywróć domyślne',
    }) as HTMLButtonElement;
    expect(resetDomyslny.disabled).toBe(true);

    rerender(
      <PasekFiltrow
        {...props}
        poleSortowania="koszt"
        kierunekSortowania="malejaco"
        poleGrupowania="szkola"
        wielkoscKafelkow={240}
      />,
    );
    const resetAktywny = screen.getByRole('button', {
      name: 'Przywróć domyślne',
    }) as HTMLButtonElement;
    expect(resetAktywny.disabled).toBe(false);

    fireEvent.click(resetAktywny);
    expect(props.ustawPoleSortowania).toHaveBeenCalledWith('');
    expect(props.ustawKierunekSortowania).toHaveBeenCalledWith('rosnaco');
    expect(props.ustawPoleGrupowania).toHaveBeenCalledWith('');
    expect(props.ustawWielkoscKafelkow).toHaveBeenCalledWith(WIELKOSC_KAFELKA_DOMYSLNA);
  });

  it('pokazuje kropkę i dopisek „(zmienione)” w aria-label tylko przy ustawieniach niedomyślnych', () => {
    const { rerender, props } = renderujPasek();
    expect(screen.queryByTestId('widok-zmieniony-kropka')).toBeNull();
    expect(screen.getByRole('button', { name: 'Widok' })).toBeTruthy();

    rerender(<PasekFiltrow {...props} poleGrupowania="szkola" />);
    expect(screen.getByTestId('widok-zmieniony-kropka')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Widok (zmienione)' })).toBeTruthy();
  });

  it('po otwarciu menu Widok przenosi fokus do panelu, a Escape w panelu i kliknięcie poza zamykają go', () => {
    renderujPasek();
    const przyciskWidok = screen.getByRole('button', { name: 'Widok' });

    fireEvent.click(przyciskWidok);
    const panel = screen.getByRole('dialog', { name: 'Widok' });
    const suwak = screen.getByLabelText('Wielkość kafelków');
    expect(panel.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(suwak);

    fireEvent.keyDown(suwak, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Widok' })).toBeNull();
    expect(document.activeElement).toBe(przyciskWidok);

    fireEvent.click(przyciskWidok);
    expect(screen.getByRole('dialog', { name: 'Widok' })).toBeTruthy();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('dialog', { name: 'Widok' })).toBeNull();
  });

  it('w widoku Tabela ukrywa suwak, wyłącza „Grupuj według” z dymkiem i pokazuje „Odśwież kolejność” także przy filtrze problemów', () => {
    const { rerender, props } = renderujPasek({ widok: 'tabela' });
    fireEvent.click(screen.getByRole('button', { name: 'Widok' }));

    expect(screen.queryByLabelText('Wielkość kafelków')).toBeNull();
    const grupuj = screen.getByLabelText('Grupuj według') as HTMLSelectElement;
    expect(grupuj.disabled).toBe(true);
    expect(grupuj.parentElement?.getAttribute('title')).toBe('Grupowanie działa w trybie Podgląd');
    expect(document.activeElement).toBe(screen.getByLabelText('Sortuj według'));
    expect(screen.queryByTestId('odswiez-kolejnosc')).toBeNull();

    rerender(<PasekFiltrow {...props} widok="tabela" tylkoProblemy={true} />);
    const odswiezProblemy = screen.getByTestId('odswiez-kolejnosc');
    fireEvent.click(odswiezProblemy);
    expect(props.odswiezKolejnosc).toHaveBeenCalledTimes(1);

    rerender(<PasekFiltrow {...props} widok="podglad" poleGrupowania="szkola" />);
    expect(screen.getByLabelText('Wielkość kafelków')).toBeTruthy();
    const grupujPodglad = screen.getByLabelText('Grupuj według') as HTMLSelectElement;
    expect(grupujPodglad.disabled).toBe(false);
    expect(grupujPodglad.parentElement?.getAttribute('title')).toBeNull();
    const odswiez = screen.getByTestId('odswiez-kolejnosc');
    fireEvent.click(odswiez);
    expect(props.odswiezKolejnosc).toHaveBeenCalledTimes(2);
  });
});
