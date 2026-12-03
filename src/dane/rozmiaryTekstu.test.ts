// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { pt } from '../model/jednostki';
import { WERSJA_SCHEMATU, type Projekt } from '../model/projekt';
import type { Szablon } from '../model/szablon';
import {
  bezRozmiarowTekstu,
  moznaZmienic,
  naPt,
  odpowiednikPola,
  oKrok,
  polaRozmiaruTekstu,
  rozmiarPola,
  zaokraglijRozmiar,
  zmienRozmiarKart,
  zmienRozmiarSzablonu,
} from './rozmiaryTekstu';
import {
  eksportujProjekt,
  eksportujSzablon,
  importujProjekt,
  odczytajPlikSzablonu,
} from './archiwum';
import { migruj, przygotujProjekt } from './schemat';

function szablon(id: string, pola: { klucz: string; nazwa: string; pt: number; min?: number }[]) {
  return {
    id,
    nazwa: id,
    rozmiar: { tryb: 'mm', szerokosc: 63, wysokosc: 88 },
    korzen: {
      id: 'k',
      typ: 'kolumna',
      dzieci: pola.map((p, i) => ({
        id: `p${i}`,
        nazwa: p.nazwa,
        typ: 'tekst' as const,
        klucz: p.klucz,
        styl: {
          czcionka: 'tresc',
          rozmiar: pt(p.pt),
          ...(p.min ? { minRozmiar: pt(p.min) } : {}),
        },
      })),
    },
  } satisfies Szablon;
}

function projekt(szablony: Szablon[], karty: { id: string; szablonId: string }[]): Projekt {
  return {
    wersja: WERSJA_SCHEMATU,
    id: 'p',
    nazwa: 'P',
    utworzono: '',
    zmieniono: '',
    role: {},
    zasoby: [],
    szablony,
    talie: [{ id: 't', nazwa: 'T', karty: karty.map((k) => ({ ...k, dane: {}, ilosc: 1 })) }],
    arkusze: [],
  };
}

const A = szablon('A', [
  { klucz: 'tytul', nazwa: 'Tytuł', pt: 12 },
  { klucz: 'opis', nazwa: 'Opis', pt: 9, min: 6 },
]);
const B = szablon('B', [{ klucz: 'naglowek', nazwa: 'tytuł', pt: 10 }]);
const ptKarty = (p: Projekt, id: string, klucz: string) => {
  const k = p.talie[0]!.karty.find((x) => x.id === id)!;
  const r = k.rozmiaryTekstu?.[klucz];
  return r === undefined ? undefined : naPt(r);
};

describe('rozmiary tekstu – pola i rozmiar', () => {
  it('pola tekstowe z kluczem, rozmiar i auto-dopasowanie', () => {
    expect(polaRozmiaruTekstu(A).map((p) => [p.klucz, naPt(p.rozmiar), p.auto])).toEqual([
      ['tytul', 12, false],
      ['opis', 9, true],
    ]);
  });

  it('karta wygrywa z ustawieniem „wszystkie”, a to z szablonem', () => {
    const s = { ...A, rozmiaryTekstu: { tytul: pt(14) } };
    expect(rozmiarPola(s, undefined, 'tytul')).toEqual({ rozmiar: pt(14), zrodlo: 'wszystkie' });
    expect(rozmiarPola(s, { rozmiaryTekstu: { tytul: pt(8) } }, 'tytul')).toEqual({
      rozmiar: pt(8),
      zrodlo: 'karta',
    });
    expect(rozmiarPola(s, undefined, 'opis')?.zrodlo).toBe('szablon');
    expect(rozmiarPola(s, undefined, 'brak')).toBeUndefined();
  });

  it('granice 4–72 pt i krok 0,5 pt', () => {
    expect(naPt(zaokraglijRozmiar(pt(2)))).toBe(4);
    expect(naPt(zaokraglijRozmiar(pt(100)))).toBe(72);
    expect(naPt(zaokraglijRozmiar(pt(9.3)))).toBe(9.5);
    expect(naPt(oKrok(1)(pt(9)))).toBe(9.5);
    expect(moznaZmienic(pt(4), -1)).toBe(false);
    expect(moznaZmienic(pt(72), 1)).toBe(false);
    expect(moznaZmienic(pt(9), 1)).toBe(true);
  });

  it('odpowiednik pola: ten sam klucz, potem nazwa (bez wielkości liter)', () => {
    expect(odpowiednikPola(B, { klucz: 'tytul', nazwa: 'Tytuł' })).toBe('naglowek');
    expect(odpowiednikPola(A, { klucz: 'tytul', nazwa: 'x' })).toBe('tytul');
    expect(odpowiednikPola(B, { klucz: 'opis', nazwa: 'Opis' })).toBeUndefined();
  });
});

describe('rozmiary tekstu – zmiany w projekcie', () => {
  const p = projekt(
    [A, B],
    [
      { id: 'k1', szablonId: 'A' },
      { id: 'k2', szablonId: 'A' },
      { id: 'k3', szablonId: 'B' },
    ],
  );

  it('„Ta karta”: zmiana tylko jednej karty, szablon bez zmian', () => {
    const po = zmienRozmiarKart(p, new Set(['k1']), { klucz: 'tytul', nazwa: 'Tytuł' }, oKrok(1));
    expect(ptKarty(po, 'k1', 'tytul')).toBe(12.5);
    expect(ptKarty(po, 'k2', 'tytul')).toBeUndefined();
    expect(po.szablony[0]).toBe(A);
  });

  it('„Zaznaczone”: różne szablony – po nazwie pola; różne rozmiary – każda o krok', () => {
    let po = zmienRozmiarKart(p, new Set(['k1']), { klucz: 'tytul', nazwa: 'Tytuł' }, () => pt(8));
    po = zmienRozmiarKart(
      po,
      new Set(['k1', 'k2', 'k3']),
      { klucz: 'tytul', nazwa: 'Tytuł' },
      oKrok(1),
    );
    expect(ptKarty(po, 'k1', 'tytul')).toBe(8.5);
    expect(ptKarty(po, 'k2', 'tytul')).toBe(12.5);
    expect(ptKarty(po, 'k3', 'naglowek')).toBe(10.5);
  });

  it('„Wszystkie”: ustawienie w kopii szablonu; karta z własnym rozmiarem wygrywa', () => {
    let po = zmienRozmiarKart(p, new Set(['k1']), { klucz: 'tytul', nazwa: 'Tytuł' }, () => pt(8));
    po = zmienRozmiarSzablonu(po, 'A', 'tytul', () => pt(16));
    const s = po.szablony[0]!;
    expect(naPt(s.rozmiaryTekstu!.tytul!)).toBe(16);
    const karty = po.talie[0]!.karty;
    expect(naPt(rozmiarPola(s, karty[0], 'tytul')!.rozmiar)).toBe(8);
    expect(naPt(rozmiarPola(s, karty[1], 'tytul')!.rozmiar)).toBe(16);
  });

  it('przywróć (undefined) i powrót do rozmiaru poziomu niżej usuwają ustawienie', () => {
    let po = zmienRozmiarSzablonu(p, 'A', 'tytul', () => pt(16));
    po = zmienRozmiarSzablonu(po, 'A', 'tytul', () => undefined);
    expect(po.szablony[0]!.rozmiaryTekstu).toBeUndefined();
    po = zmienRozmiarKart(po, new Set(['k1']), { klucz: 'tytul', nazwa: 'Tytuł' }, () => pt(9));
    po = zmienRozmiarKart(po, new Set(['k1']), { klucz: 'tytul', nazwa: 'Tytuł' }, () => pt(12));
    expect(po.talie[0]!.karty[0]!.rozmiaryTekstu).toBeUndefined();
  });

  it('bez zmian – ten sam obiekt projektu', () => {
    expect(zmienRozmiarKart(p, new Set(['k3']), { klucz: 'opis', nazwa: 'Opis' }, oKrok(1))).toBe(
      p,
    );
    expect(zmienRozmiarSzablonu(p, 'A', 'brak', oKrok(1))).toBe(p);
  });

  it('bezRozmiarowTekstu usuwa ustawienia z kopii szablonu', () => {
    expect(bezRozmiarowTekstu({ ...A, rozmiaryTekstu: { tytul: 3 } })).toEqual(A);
  });
});

describe('migracja schematu 37 → 38 (wypełnienie spadu obrazu)', () => {
  it('stary projekt bez zmian danych; nowe pola obrazu przechodzą przez walidację', () => {
    const dane = { ...projekt([A], [{ id: 'k1', szablonId: 'A' }]), wersja: 37 };
    const po = migruj(structuredClone(dane), 'projekt') as Projekt;
    expect(po).toEqual({ ...dane, wersja: 38 });
    expect(migruj(structuredClone(po), 'projekt')).toEqual(po);
    const zObrazem = {
      ...A,
      korzen: {
        ...A.korzen,
        dzieci: [
          {
            id: 'o',
            typ: 'obraz',
            dopasowanie: 'wypelnij',
            wypelnienieSpadu: 'kolor',
            kolorSpadu: '#ff0000',
          },
          { id: 'r', typ: 'obraz', dopasowanie: 'wypelnij', wypelnienieSpadu: 'rozciagnij' },
        ],
      },
    } as Szablon;
    const p = przygotujProjekt(projekt([zObrazem], []));
    expect(p.szablony[0]!.korzen.dzieci[0]).toMatchObject({
      wypelnienieSpadu: 'kolor',
      kolorSpadu: '#ff0000',
    });
    expect(p.szablony[0]!.korzen.dzieci[1]).toMatchObject({ wypelnienieSpadu: 'rozciagnij' });
    // Projekt zapisany w 37 z nową wartością (np. z wersji przedpremierowej) przechodzi migrację.
    const stary37 = { ...projekt([zObrazem], []), wersja: 37 };
    expect(
      przygotujProjekt(stary37).szablony[0]!.korzen.dzieci.map(
        (w) => (w as { wypelnienieSpadu?: string }).wypelnienieSpadu,
      ),
    ).toEqual(['kolor', 'rozciagnij']);
  });
});

describe('migracja schematu 36 → 37', () => {
  const stary = () => ({ ...projekt([A], [{ id: 'k1', szablonId: 'A' }]), wersja: 36 });

  it('stary projekt: tylko numer wersji, dane bez zmian; ponowna migracja nic nie zmienia', () => {
    const dane = stary();
    const po = migruj(structuredClone(dane), 'projekt', 37) as Projekt;
    expect(po).toEqual({ ...dane, wersja: 37 });
    expect(migruj(structuredClone(po), 'projekt', 37)).toEqual(po);
    const sprawdzony = przygotujProjekt(dane);
    expect(sprawdzony.szablony[0]!.rozmiaryTekstu).toBeUndefined();
    expect(sprawdzony.talie[0]!.karty[0]!.rozmiaryTekstu).toBeUndefined();
  });

  it('rozmiary przechodzą przez eksport projektu, ale nie przez eksport szablonu', () => {
    const p = przygotujProjekt({
      ...projekt([{ ...A, rozmiaryTekstu: { tytul: pt(14) } }], [{ id: 'k1', szablonId: 'A' }]),
    });
    p.talie[0]!.karty[0]!.rozmiaryTekstu = { opis: pt(7) };
    const poZip = importujProjekt(eksportujProjekt(p, new Map())).projekt;
    expect(poZip.szablony[0]!.rozmiaryTekstu).toEqual({ tytul: pt(14) });
    expect(poZip.talie[0]!.karty[0]!.rozmiaryTekstu).toEqual({ opis: pt(7) });
    const { bajty } = eksportujSzablon(p, new Map(), 'A');
    const plik = odczytajPlikSzablonu(bajty);
    expect(plik.szablon?.nazwa).toBe('A');
    expect(plik.szablon?.rozmiaryTekstu).toBeUndefined();
  });
});
