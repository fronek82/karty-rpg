// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OknoModalne } from './OknoModalne';

afterEach(() => {
  cleanup();
});

describe('OknoModalne', () => {
  it('przenosi fokus do okna przy otwarciu i przywraca go na poprzedni element po zamknięciu', () => {
    const { rerender } = render(
      <>
        <button type="button">Otwórz</button>
      </>,
    );
    const przycisk = screen.getByRole('button', { name: 'Otwórz' });
    przycisk.focus();
    expect(document.activeElement).toBe(przycisk);

    rerender(
      <>
        <button type="button">Otwórz</button>
        <OknoModalne tytul="Test" zamknij={vi.fn()}>
          <p>Treść</p>
        </OknoModalne>
      </>,
    );
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Zamknij okno' }));

    rerender(
      <>
        <button type="button">Otwórz</button>
      </>,
    );
    expect(document.activeElement).toBe(przycisk);
  });

  it('nie rzuca błędu przy zamknięciu, gdy element sprzed otwarcia zniknął z dokumentu', () => {
    const { rerender } = render(<button type="button">Tymczasowy</button>);
    screen.getByRole('button', { name: 'Tymczasowy' }).focus();

    rerender(
      <OknoModalne tytul="Test" zamknij={vi.fn()}>
        <p>Treść</p>
      </OknoModalne>,
    );

    expect(() => rerender(<div />)).not.toThrow();
  });
});
