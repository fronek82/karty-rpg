// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { t } from '../../../i18n';
import { wszystkieWezly, type Karta, type Rewers, type Szablon } from '../../../model/szablon';
import type { WyrenderowanaKarta } from '../../../silnik/karta';
import {
  czyKolejnoscNieaktualna,
  grupyWpisow,
  ostrzezeniaKarty,
  polaDoSortowania,
  problemyKarty,
  uporzadkujWpisy,
  wedlugKolejnosci,
  wpisyWedlugZamrozenia,
  wymiaryTyluKarty,
} from './porzadekKart';

const wpis = (id: string, dane: Record<string, string>) => ({
  karta: { id, szablonId: 's1', dane, ilosc: 1 } satisfies Karta,
});

const szablonTestowy: Szablon = {
  id: 's1',
  nazwa: 'Karta',
  rozmiar: { tryb: 'mm', szerokosc: 63, wysokosc: 88 },
  korzen: {
    id: 'korzen',
    typ: 'kolumna',
    dzieci: [
      {
        id: 'p-tytul',
        typ: 'tekst',
        nazwa: 'Tytuł karty',
        klucz: 'tytul',
        styl: { czcionka: 'tresc', rozmiar: 4 },
      },
      {
        id: 'p-koszt',
        typ: 'wartosc',
        klucz: 'koszt',
        ksztalt: 'kolo',
        styl: { czcionka: 'tresc', rozmiar: 3 },
      },
      {
        id: 'p-bez-klucza',
        typ: 'tekst',
        etykieta: { tekst: 'Dopisek', pozycja: 'nad' },
        styl: { czcionka: 'tresc', rozmiar: 3 },
      },
      {
        id: 'p-obraz',
        typ: 'obraz',
        nazwa: 'Ilustracja',
        klucz: 'obraz',
        dopasowanie: 'dopasuj',
      },
      {
        id: 'p-znaczniki',
        typ: 'znaczniki',
        nazwa: 'Ładunki',
        klucz: 'ladunki',
        kolumny: 3,
        rzedy: 1,
        ksztalt: 'kolo',
        srednica: 3,
        odstep: 1,
        grubosc: 0.3,
      },
    ],
  },
};

describe('uporzadkujWpisy', () => {
  it('dla pustego pola zachowuje kolejność projektu bez zmian', () => {
    const lista = [wpis('k1', { koszt: '10' }), wpis('k2', { koszt: '2' })];
    const wynik = uporzadkujWpisy(lista, { pole: '', kierunek: 'rosnaco' });
    expect(wynik.map((w) => w.karta.id)).toEqual(['k1', 'k2']);
  });

  it('sortuje liczbowo („2” przed „10”), a malejąco odwraca kolejność', () => {
    const lista = [
      wpis('k10', { koszt: '10' }),
      wpis('k2', { koszt: '2' }),
      wpis('k1', { koszt: '1' }),
    ];
    expect(
      uporzadkujWpisy(lista, { pole: 'koszt', kierunek: 'rosnaco' }).map((w) => w.karta.id),
    ).toEqual(['k1', 'k2', 'k10']);
    expect(
      uporzadkujWpisy(lista, { pole: 'koszt', kierunek: 'malejaco' }).map((w) => w.karta.id),
    ).toEqual(['k10', 'k2', 'k1']);
  });

  it('umieszcza puste wartości zawsze na końcu (rosnąco i malejąco)', () => {
    const lista = [
      wpis('pusta1', {}),
      wpis('b', { typ: 'Broń' }),
      wpis('pusta2', { typ: '   ' }),
      wpis('a', { typ: 'Artefakt' }),
    ];
    expect(
      uporzadkujWpisy(lista, { pole: 'typ', kierunek: 'rosnaco' }).map((w) => w.karta.id),
    ).toEqual(['a', 'b', 'pusta1', 'pusta2']);
    expect(
      uporzadkujWpisy(lista, { pole: 'typ', kierunek: 'malejaco' }).map((w) => w.karta.id),
    ).toEqual(['b', 'a', 'pusta1', 'pusta2']);
  });

  it('zachowuje stabilną kolejność kart o tej samej wartości pola', () => {
    const lista = [
      wpis('k1', { kategoria: 'Ogień' }),
      wpis('k2', { kategoria: 'Woda' }),
      wpis('k3', { kategoria: 'ogień' }),
      wpis('k4', { kategoria: 'Ogień' }),
    ];
    expect(
      uporzadkujWpisy(lista, { pole: 'kategoria', kierunek: 'rosnaco' }).map((w) => w.karta.id),
    ).toEqual(['k1', 'k3', 'k4', 'k2']);
  });

  it('z opcją grupuj tworzy ciągłe grupy (rosnąco, puste na końcu) i sortuje w obrębie grupy', () => {
    const lista = [
      wpis('pusta-2', { koszt: '2' }),
      wpis('woda-5', { szkola: 'Woda', koszt: '5' }),
      wpis('ogien-10', { szkola: 'Ogień', koszt: '10' }),
      wpis('pusta-1', { szkola: '  ', koszt: '1' }),
      wpis('ogien-2', { szkola: 'ogień', koszt: '2' }),
      wpis('woda-1', { szkola: 'Woda', koszt: '1' }),
      wpis('ogien-brak', { szkola: 'Ogień' }),
    ];

    const rosnaco = uporzadkujWpisy(lista, {
      pole: 'koszt',
      kierunek: 'rosnaco',
      grupuj: 'szkola',
    });
    expect(rosnaco.map((w) => w.karta.id)).toEqual([
      'ogien-2',
      'ogien-10',
      'ogien-brak',
      'woda-1',
      'woda-5',
      'pusta-1',
      'pusta-2',
    ]);
    expect(grupyWpisow(rosnaco, 'szkola').map((g) => g.wartosc)).toEqual(['ogień', 'Woda', '']);

    const malejaco = uporzadkujWpisy(lista, {
      pole: 'koszt',
      kierunek: 'malejaco',
      grupuj: 'szkola',
    });
    expect(malejaco.map((w) => w.karta.id)).toEqual([
      'ogien-10',
      'ogien-2',
      'ogien-brak',
      'woda-5',
      'woda-1',
      'pusta-2',
      'pusta-1',
    ]);
  });

  it('z samym grupuj (bez pola sortowania) zachowuje kolejność projektu w obrębie grup', () => {
    const lista = [
      wpis('pusta', {}),
      wpis('w1', { szkola: 'Woda' }),
      wpis('o2', { szkola: 'Ogień' }),
      wpis('w2', { szkola: 'Woda' }),
      wpis('o1', { szkola: 'Ogień' }),
    ];
    expect(
      uporzadkujWpisy(lista, { pole: '', kierunek: 'malejaco', grupuj: 'szkola' }).map(
        (w) => w.karta.id,
      ),
    ).toEqual(['o2', 'o1', 'w1', 'w2', 'pusta']);
  });
});

describe('grupyWpisow', () => {
  it('tworzy kolejne grupy o tej samej wartości i grupę z wartością pustą', () => {
    const uporzadkowane = uporzadkujWpisy(
      [
        wpis('k1', { szkola: 'Ogień' }),
        wpis('k2', {}),
        wpis('k3', { szkola: 'ogień' }),
        wpis('k4', { szkola: 'Woda' }),
        wpis('k5', { szkola: '  ' }),
      ],
      { pole: 'szkola', kierunek: 'rosnaco' },
    );
    const grupy = grupyWpisow(uporzadkowane, 'szkola');
    expect(grupy.map((g) => ({ wartosc: g.wartosc, ids: g.wpisy.map((w) => w.karta.id) }))).toEqual(
      [
        { wartosc: 'Ogień', ids: ['k1', 'k3'] },
        { wartosc: 'Woda', ids: ['k4'] },
        { wartosc: '', ids: ['k2', 'k5'] },
      ],
    );
  });
});

describe('polaDoSortowania', () => {
  it('zwraca pola tekstowe i liczbowe bez obrazów i bez duplikatów kluczy', () => {
    const drugiSzablon: Szablon = {
      ...szablonTestowy,
      id: 's2',
      korzen: {
        id: 'k2',
        typ: 'kolumna',
        dzieci: [
          {
            id: 'p-tytul-2',
            typ: 'tekst',
            nazwa: 'Inny tytuł',
            klucz: 'tytul',
            styl: { czcionka: 'tresc', rozmiar: 4 },
          },
          {
            id: 'p-rzadkosc',
            typ: 'tekst',
            nazwa: 'Rzadkość',
            klucz: 'rzadkosc',
            styl: { czcionka: 'tresc', rozmiar: 3 },
          },
        ],
      },
    };
    expect(polaDoSortowania([szablonTestowy, drugiSzablon])).toEqual([
      { klucz: 'tytul', nazwa: 'Tytuł karty' },
      { klucz: 'koszt', nazwa: 'Koszt' },
      { klucz: 'ladunki', nazwa: 'Ładunki' },
      { klucz: 'rzadkosc', nazwa: 'Rzadkość' },
    ]);
  });
});

describe('ostrzezeniaKarty', () => {
  it('zamienia id pola na nazwę lub etykietę z szablonu, a gdy brak – zostawia id', () => {
    const wynik: WyrenderowanaKarta = {
      scena: { szer: 63, wys: 88, elementy: [], glify: {} },
      wezly: [],
      ostrzezenia: [
        { pole: 'p-tytul', komunikat: 'tekst-nie-miesci-sie' },
        { pole: 'p-koszt', komunikat: 'tekst-nie-miesci-sie' },
        { pole: 'p-bez-klucza', komunikat: 'tekst-nie-miesci-sie' },
        { pole: 'nieznane-id', komunikat: 'brak-obrazu', szczegoly: 'obr1' },
        { pole: 'p-pusty-obraz', komunikat: 'brak-obrazu', szczegoly: '' },
      ],
    };
    const lista = ostrzezeniaKarty(wynik, szablonTestowy);
    expect(lista.map((o) => o.pole)).toEqual(['Tytuł karty', 'Koszt', 'Dopisek', 'nieznane-id']);
    expect(lista[0]!.tekst).toContain('Tytuł karty');
    expect(lista[1]!.tekst).toContain('Koszt');
    expect(lista[2]!.tekst).toContain('Dopisek');
    expect(lista[3]!.tekst).toContain('nieznane-id');
  });

  it('zwraca pustą tablicę dla braku wyniku lub braku ostrzeżeń', () => {
    expect(ostrzezeniaKarty(undefined, szablonTestowy)).toEqual([]);
    expect(
      ostrzezeniaKarty(
        { scena: { szer: 63, wys: 88, elementy: [], glify: {} }, wezly: [], ostrzezenia: [] },
        szablonTestowy,
      ),
    ).toEqual([]);
  });
});

describe('problemyKarty', () => {
  it('pomija przepełnienie pola z kontynuacją na następnej karcie (ciąg dalszy w druku)', () => {
    const szablon = structuredClone(szablonTestowy);
    const tytul = wszystkieWezly(szablon).find((w) => w.id === 'p-tytul');
    if (tytul?.typ === 'tekst') tytul.kontynuuj = true;
    const karta: Karta = { id: 'k1', szablonId: 's1', dane: {}, ilosc: 1 };
    const wynik: WyrenderowanaKarta = {
      scena: { szer: 63, wys: 88, elementy: [], glify: {} },
      wezly: [],
      ostrzezenia: [
        { pole: 'p-tytul', komunikat: 'tekst-nie-miesci-sie' },
        { pole: 'p-koszt', komunikat: 'tekst-nie-miesci-sie' },
      ],
    };
    expect(problemyKarty({ karta, szablon }, wynik).map((o) => o.pole)).toEqual(['Koszt']);
  });

  it('dodaje komunikat o przepełnieniu po zmianie rozmiaru, gdy silnik nie zgłosił tekst-nie-miesci-sie', () => {
    const karta: Karta = {
      id: 'k1',
      szablonId: 's1',
      dane: {},
      ilosc: 1,
      rozmiaryTekstu: { tytul: 6 },
    };
    const wynik: WyrenderowanaKarta = {
      scena: { szer: 63, wys: 88, elementy: [], glify: {} },
      wezly: [],
      ostrzezenia: [{ pole: 'p-obraz', komunikat: 'brak-obrazu', szczegoly: 'obr1' }],
      polaTekstu: { tytul: { rozmiar: 6, przepelnienie: true } },
    };
    const lista = problemyKarty({ karta, szablon: szablonTestowy }, wynik);
    expect(lista).toHaveLength(2);
    expect(lista[0]!.pole).toBe('Ilustracja');
    expect(lista[1]).toEqual({ pole: '', tekst: t('karty.rozmiar.nieMiesci') });
  });

  it('nie dubluje ostrzeżenia, gdy wynik zawiera już tekst-nie-miesci-sie', () => {
    const karta: Karta = {
      id: 'k1',
      szablonId: 's1',
      dane: {},
      ilosc: 1,
      rozmiaryTekstu: { tytul: 6 },
    };
    const wynik: WyrenderowanaKarta = {
      scena: { szer: 63, wys: 88, elementy: [], glify: {} },
      wezly: [],
      ostrzezenia: [{ pole: 'p-tytul', komunikat: 'tekst-nie-miesci-sie' }],
      polaTekstu: { tytul: { rozmiar: 6, przepelnienie: true } },
    };
    const lista = problemyKarty({ karta, szablon: szablonTestowy }, wynik);
    expect(lista).toHaveLength(1);
    expect(lista[0]!.pole).toBe('Tytuł karty');
  });

  it('zwraca pustą listę dla karty bez ostrzeżeń i bez nadpisanego przepełnienia', () => {
    const karta: Karta = { id: 'k1', szablonId: 's1', dane: {}, ilosc: 1 };
    const wynik: WyrenderowanaKarta = {
      scena: { szer: 63, wys: 88, elementy: [], glify: {} },
      wezly: [],
      ostrzezenia: [],
      polaTekstu: { tytul: { rozmiar: 4, przepelnienie: true } },
    };
    expect(problemyKarty({ karta, szablon: szablonTestowy }, wynik)).toEqual([]);
  });
});

describe('wedlugKolejnosci', () => {
  it('układa wpisy według zamrożonych id, pomija brakujące i dopisuje nowe na końcu', () => {
    const lista = [
      wpis('k1', { koszt: '99' }),
      wpis('k2', { koszt: '1' }),
      wpis('k3', { koszt: '5' }),
      wpis('k4', { koszt: '2' }),
    ];
    const wynik = wedlugKolejnosci(lista, ['k3', 'nieistnieje', 'k1']);
    expect(wynik.map((w) => w.karta.id)).toEqual(['k3', 'k1', 'k2', 'k4']);
  });

  it('dla pustej listy kolejności zachowuje kolejność wejściową', () => {
    const lista = [wpis('k2', {}), wpis('k1', {})];
    expect(wedlugKolejnosci(lista, []).map((w) => w.karta.id)).toEqual(['k2', 'k1']);
  });
});

describe('wpisyWedlugZamrozenia', () => {
  it('przy tylkoZListy=true zachowuje naprawioną kartę z zamrożonej listy i nie dopisuje pozostałych', () => {
    const lista = [
      wpis('k1', { opis: 'naprawiona' }),
      wpis('k2', { opis: 'bez problemu' }),
      wpis('k3', { opis: 'z problemem' }),
    ];
    // Zamrożony zbiór z filtra problemów zawierał k3 i k1; k1 została naprawiona, ale zostaje do odświeżenia.
    const wynik = wpisyWedlugZamrozenia(lista, ['k3', 'k1'], true);
    expect(wynik.map((w) => w.karta.id)).toEqual(['k3', 'k1']);
  });

  it('przy tylkoZListy=true i pustej zamrożonej liście zwraca pustą tablicę', () => {
    const lista = [wpis('k1', {}), wpis('k2', {})];
    expect(wpisyWedlugZamrozenia(lista, [], true)).toEqual([]);
  });

  it('przy tylkoZListy=false działa jak wedlugKolejnosci (nowe karty na końcu)', () => {
    const lista = [wpis('k1', {}), wpis('k2', {}), wpis('k3', {})];
    expect(wpisyWedlugZamrozenia(lista, ['k3', 'k1'], false).map((w) => w.karta.id)).toEqual([
      'k3',
      'k1',
      'k2',
    ]);
  });
});

describe('czyKolejnoscNieaktualna', () => {
  it('zwraca false dla identycznych list (w tym pustych)', () => {
    expect(czyKolejnoscNieaktualna([], [])).toBe(false);
    expect(czyKolejnoscNieaktualna(['k1', 'k2'], ['k1', 'k2'])).toBe(false);
  });

  it('wykrywa zmianę kolejności oraz zmianę zbioru kart (np. naprawioną lub nową kartę z problemem)', () => {
    expect(czyKolejnoscNieaktualna(['k1', 'k2'], ['k2', 'k1'])).toBe(true);
    expect(czyKolejnoscNieaktualna(['k1', 'k2'], ['k2'])).toBe(true);
    expect(czyKolejnoscNieaktualna(['k1'], ['k1', 'k2'])).toBe(true);
  });
});

describe('wymiaryTyluKarty', () => {
  const karta: Karta = { id: 'k1', szablonId: 's1', dane: {}, ilosc: 1 };
  const rewers63x88: Rewers = {
    id: 'r1',
    nazwa: 'Rewers',
    rozmiar: { tryb: 'mm', szerokosc: 63, wysokosc: 88 },
    promienRogow: 0,
    korzen: { id: 'rk', typ: 'swobodny', dzieci: [] },
  };

  it('dla zgodnego rozmiaru (63×88 i 63×88) zwraca wymiar i rogi przodu oraz innyRozmiar: false', () => {
    const szablonZPromieniem: Szablon = { ...szablonTestowy, promienRogow: 3 };
    expect(wymiaryTyluKarty({ karta, szablon: szablonZPromieniem, rewers: rewers63x88 })).toEqual({
      szer: 63,
      wys: 88,
      promienRogow: 3,
      innyRozmiar: false,
    });
  });

  it('dla niezgodnego rozmiaru (przód 70×120, tył 63×88) zwraca rozmiar tyłu bez promienia i innyRozmiar: true', () => {
    const szablon70x120: Szablon = {
      ...szablonTestowy,
      rozmiar: { tryb: 'mm', szerokosc: 70, wysokosc: 120 },
      promienRogow: 3,
    };
    expect(wymiaryTyluKarty({ karta, szablon: szablon70x120, rewers: rewers63x88 })).toEqual({
      szer: 63,
      wys: 88,
      innyRozmiar: true,
    });
  });

  it('dla braku rewersu zwraca undefined', () => {
    expect(wymiaryTyluKarty({ karta, szablon: szablonTestowy, rewers: undefined })).toBeUndefined();
  });
});
