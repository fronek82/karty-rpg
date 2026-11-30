// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { atrybutyZrodla, wybranaOpcja } from './zrodloOpcji';

afterEach(cleanup);

it('wybrana pozycja: zwykłe id i źródło z data-zrodlo (bez atrybutu – projekt)', () => {
  const wybor = vi.fn();
  render(
    <select aria-label="lista" defaultValue="" onChange={(e) => wybor(wybranaOpcja(e))}>
      <option value="">—</option>
      <option value="r1">Rewers projektu</option>
      <option value="p:s" {...atrybutyZrodla('inny-projekt')}>
        Awers z innego projektu
      </option>
    </select>,
  );
  const lista = screen.getByRole('combobox', { name: 'lista' });
  fireEvent.change(lista, { target: { value: 'r1' } });
  fireEvent.change(lista, { target: { value: 'p:s' } });
  expect(wybor.mock.calls.map((c) => c[0])).toEqual([
    { id: 'r1', zrodlo: 'projekt' },
    { id: 'p:s', zrodlo: 'inny-projekt' },
  ]);
});
