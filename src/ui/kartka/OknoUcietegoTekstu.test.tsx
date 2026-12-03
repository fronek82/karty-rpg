// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OknoUcietegoTekstu } from './OknoUcietegoTekstu';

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
});
