// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BlokadaEdytora } from './BlokadaEdytora';

afterEach(cleanup);

describe('BlokadaEdytora', () => {
  it('bez blokady przepuszcza klawisze i nie pokazuje nakładki', () => {
    const skrot = vi.fn();
    window.addEventListener('keydown', skrot);
    const { queryByRole, container } = render(
      <BlokadaEdytora aktywna={false}>
        <button type="button">Edytor</button>
      </BlokadaEdytora>,
    );
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
    expect(skrot).toHaveBeenCalledTimes(1);
    expect(queryByRole('status')).toBeNull();
    expect(container.querySelector('.blokada-edytora-tresc')?.hasAttribute('inert')).toBe(false);
    window.removeEventListener('keydown', skrot);
  });

  it('w czasie blokady zatrzymuje skróty i wklejanie, a po niej je przywraca', () => {
    const skrot = vi.fn();
    const wklejanie = vi.fn();
    window.addEventListener('keydown', skrot);
    window.addEventListener('paste', wklejanie);
    const { getByRole, queryByRole, container, rerender } = render(
      <BlokadaEdytora aktywna>
        <button type="button">Edytor</button>
      </BlokadaEdytora>,
    );
    expect(getByRole('status').textContent).toBe('Zapisywanie…');
    expect(container.querySelector('.blokada-edytora-tresc')?.hasAttribute('inert')).toBe(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
    window.dispatchEvent(new Event('paste'));
    expect(skrot).not.toHaveBeenCalled();
    expect(wklejanie).not.toHaveBeenCalled();
    // Przeładowanie strony zostaje dostępne.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F5' }));
    expect(skrot).toHaveBeenCalledTimes(1);
    skrot.mockClear();

    // Błąd zakładania projektu: edytor odblokowany.
    act(() =>
      rerender(
        <BlokadaEdytora aktywna={false}>
          <button type="button">Edytor</button>
        </BlokadaEdytora>,
      ),
    );
    expect(queryByRole('status')).toBeNull();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }));
    expect(skrot).toHaveBeenCalledTimes(1);
    window.removeEventListener('keydown', skrot);
    window.removeEventListener('paste', wklejanie);
  });
});
