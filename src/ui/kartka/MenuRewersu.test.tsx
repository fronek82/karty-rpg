// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { PrzypisanieRewersu, Rewers } from '../../model/szablon';
import { MenuRewersu } from './MenuRewersu';

afterEach(cleanup);

const lokalny: Rewers = {
  id: 'rev-1',
  nazwa: 'Rewers lokalny',
  rozmiar: { tryb: 'mm', szerokosc: 63, wysokosc: 88 },
  korzen: { id: 'rk', typ: 'swobodny', dzieci: [] },
};

describe('MenuRewersu', () => {
  it('wyświetla rewersy projektu i wywołuje odpowiednie akcje', () => {
    const wybraneLokalne: (PrzypisanieRewersu | undefined)[] = [];
    let zamknieto = 0;

    render(
      <MenuRewersu
        rewersyLokalne={[lokalny]}
        maNadpisanie
        styl={{}}
        wybierzLokalny={(id) => wybraneLokalne.push(id)}
        zamknij={() => {
          zamknieto++;
        }}
      />,
    );

    fireEvent.click(screen.getByRole('menuitem', { name: 'Domyślny (z talii lub szablonu)' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Bez tyłu' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Rewers lokalny' }));
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

    expect(wybraneLokalne).toEqual([undefined, null, 'rev-1']);
    expect(screen.queryByText('Zapisane tyły')).toBeNull();
    expect(zamknieto).toBe(1);
  });
});
