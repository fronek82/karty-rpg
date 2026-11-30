// @vitest-environment jsdom
/// <reference types="node" />
import 'fake-indexeddb/auto';
import { Blob as NodeBlob } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { dodajZasoby } from '../../dane/edycja';
import type { Projekt } from '../../model/projekt';
import { PUSTA_KARTA } from '../../przyklady';
import { baza } from '../bazaUI';
import { useSzablonBiblioteki } from './EdytorSzablonuStrona';

const PNG = readFileSync('src/pakiety/mausritter/obrazy/zastepczy.png');

beforeAll(() => {
  // Blob z jsdom nie przeżywa klonowania w fake-indexeddb – natywny z Node.
  globalThis.Blob = NodeBlob as unknown as typeof Blob;
  URL.createObjectURL = () => 'blob:test';
  URL.revokeObjectURL = () => undefined;
  vi.stubGlobal('fetch', async (adres: string) => {
    const bajty = readFileSync(`public/czcionki/${adres.split('/czcionki/')[1]}`);
    return {
      ok: true,
      status: 200,
      arrayBuffer: async () =>
        bajty.buffer.slice(bajty.byteOffset, bajty.byteOffset + bajty.byteLength),
    };
  });
});

async function otworz(zapytanie?: string) {
  const { szablon } = await PUSTA_KARTA.laduj();
  const { id } = await baza().dodajSzablonDoBiblioteki(
    { ...szablon, nazwa: `Test ${Math.random()}` },
    {},
    { bezDeduplikacji: true },
  );
  const h = renderHook(({ z }) => useSzablonBiblioteki(id, z), {
    initialProps: { z: zapytanie },
  });
  await waitFor(() => expect(h.result.current.typ).toBe('gotowy'), { timeout: 4000 });
  return h;
}

const edycja = (h: Awaited<ReturnType<typeof otworz>>) => {
  const s = h.result.current;
  if (s.typ !== 'gotowy') throw new Error(s.typ);
  return s.edycja;
};

const zmienNazwe = (nazwa: string) => (p: Projekt) => ({
  ...p,
  szablony: p.szablony.map((s) => ({ ...s, nazwa })),
});

describe('samodzielny edytor szablonu (audyt K2)', () => {
  it('edycja zrobiona w trakcie dodawania obrazu do biblioteki nie ginie', async () => {
    const h = await otworz();
    const opis = {
      rodzaj: 'obraz' as const,
      id: 'tymczasowy-obraz',
      nazwa: 'k2.png',
      format: 'png' as const,
      szerokosc: 1,
      wysokosc: 1,
    };
    const dane = new Uint8Array([...PNG, ...new TextEncoder().encode('k2')]);
    let obietnica!: Promise<void>;
    act(() => {
      obietnica = edycja(h).zmienZZasobami((p, d) => dodajZasoby(p, d, [{ opis, dane }]));
      // Kolejna edycja, zanim obraz trafi do biblioteki.
      edycja(h).zmien(zmienNazwe('Po zmianie'));
    });
    await act(() => obietnica);
    const { projekt } = edycja(h);
    expect(projekt.szablony[0]!.nazwa).toBe('Po zmianie');
    const obraz = projekt.zasoby.find((z) => z.nazwa === 'k2.png');
    expect(obraz).toBeDefined();
    // Obraz jest w bibliotece użytkownika pod id, które wskazuje szablon.
    expect((await baza().wpisyBiblioteki('obraz')).map((w) => w.id)).toContain(obraz!.id);
    expect(edycja(h).dane.has(obraz!.id)).toBe(true);
    // Cofnij zdejmuje zmianę nazwy, a obraz zostaje z id z biblioteki.
    act(() => edycja(h).cofnij());
    expect(edycja(h).projekt.zasoby.map((z) => z.id)).toContain(obraz!.id);
  });

  it('zapis widzi zmianę zrobioną tuż przed nim (bez czekania na render)', async () => {
    const h = await otworz();
    let zapis!: Promise<void>;
    act(() => {
      edycja(h).zmien(zmienNazwe('Zapisana od razu'));
      zapis = edycja(h).zapiszTeraz();
    });
    await act(() => zapis);
    const s = h.result.current;
    if (s.typ !== 'gotowy') throw new Error(s.typ);
    const wpis = await baza().szablonBiblioteki(s.dane.wpis.id);
    expect(wpis?.nazwa).toBe('Zapisana od razu');
  });

  it('zmiana samego ?powrot= nie wczytuje szablonu od nowa', async () => {
    const h = await otworz('powrot=/');
    act(() => edycja(h).zmien(zmienNazwe('Niezapisana')));
    h.rerender({ z: 'powrot=/inny' });
    await new Promise((r) => setTimeout(r, 50));
    expect(edycja(h).projekt.szablony[0]!.nazwa).toBe('Niezapisana');
    expect(edycja(h).niezapisane).toBe(true);
  });
});
