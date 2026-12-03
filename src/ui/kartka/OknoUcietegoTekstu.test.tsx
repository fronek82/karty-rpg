// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  OknoUcietegoTekstu,
  useOknoUcietegoTekstu,
  type DecyzjaUcietegoTekstu,
} from './OknoUcietegoTekstu';

afterEach(() => {
  cleanup();
});

describe('OknoUcietegoTekstu', () => {
  it('pokazuje tytuł z liczbą kart i listę ich nazw', () => {
    render(
      <OknoUcietegoTekstu
        nazwyKart={['Kula ognia', 'Miecz świetlny', 'Tarcza dębowa']}
        onPokazKarty={vi.fn()}
        onDrukujMimoTo={vi.fn()}
        onAnuluj={vi.fn()}
      />,
    );

    const dialog = screen.getByRole('dialog');
    expect(dialog).toBeTruthy();
    expect(screen.getByRole('heading', { name: '3 karty mają ucięty tekst' })).toBeTruthy();
    expect(screen.getByText('Kula ognia')).toBeTruthy();
    expect(screen.getByText('Miecz świetlny')).toBeTruthy();
    expect(screen.getByText('Tarcza dębowa')).toBeTruthy();
  });

  it('wywołuje właściwą funkcję dla każdego przycisku oraz anuluje klawiszem Escape i przyciskiem zamknięcia', () => {
    const onPokazKarty = vi.fn();
    const onDrukujMimoTo = vi.fn();
    const onAnuluj = vi.fn();

    render(
      <OknoUcietegoTekstu
        nazwyKart={['Kula ognia']}
        onPokazKarty={onPokazKarty}
        onDrukujMimoTo={onDrukujMimoTo}
        onAnuluj={onAnuluj}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pokaż karty' }));
    expect(onPokazKarty).toHaveBeenCalledTimes(1);
    expect(onDrukujMimoTo).not.toHaveBeenCalled();
    expect(onAnuluj).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Drukuj mimo to' }));
    expect(onDrukujMimoTo).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onAnuluj).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Zamknij okno' }));
    expect(onAnuluj).toHaveBeenCalledTimes(2);
  });

  it('ukrywa przycisk „Pokaż karty”, gdy pokazPrzyciskKart jest wyłączone (np. projekt gry)', () => {
    const onDrukujMimoTo = vi.fn();
    const onAnuluj = vi.fn();

    render(
      <OknoUcietegoTekstu
        nazwyKart={['Kula ognia']}
        pokazPrzyciskKart={false}
        onPokazKarty={vi.fn()}
        onDrukujMimoTo={onDrukujMimoTo}
        onAnuluj={onAnuluj}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Pokaż karty' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Drukuj mimo to' }));
    expect(onDrukujMimoTo).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onAnuluj).toHaveBeenCalledTimes(1);
  });
});

describe('useOknoUcietegoTekstu', () => {
  it('przy nowym pytaniu rozwiązuje poprzednie nierozstrzygnięte jako anuluj', async () => {
    const { result } = renderHook(() => useOknoUcietegoTekstu());

    let obietnica1!: Promise<DecyzjaUcietegoTekstu>;
    let obietnica2!: Promise<DecyzjaUcietegoTekstu>;

    act(() => {
      obietnica1 = result.current.pytaj(['Karta A']);
    });
    expect(result.current.okno).toBeTruthy();

    act(() => {
      obietnica2 = result.current.pytaj(['Karta B']);
    });

    await expect(obietnica1).resolves.toBe('anuluj');

    render(<>{result.current.okno}</>);
    expect(screen.getByText('Karta B')).toBeTruthy();
    expect(screen.queryByText('Karta A')).toBeNull();

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Drukuj mimo to' }));
    });
    await expect(obietnica2).resolves.toBe('drukuj');
  });

  it('rozwiązuje poprzednie pytanie jako anuluj, gdy nowe pytanie ma pustą listę kart', async () => {
    const { result } = renderHook(() => useOknoUcietegoTekstu());

    let obietnica1!: Promise<DecyzjaUcietegoTekstu>;
    let obietnica2!: Promise<DecyzjaUcietegoTekstu>;

    act(() => {
      obietnica1 = result.current.pytaj(['Karta A']);
    });
    act(() => {
      obietnica2 = result.current.pytaj([]);
    });

    await expect(obietnica1).resolves.toBe('anuluj');
    await expect(obietnica2).resolves.toBe('drukuj');
    expect(result.current.okno).toBeFalsy();
  });
});
