import { describe, expect, it } from 'vitest';
import { pt } from '../model/jednostki';
import type { Szablon } from '../model/szablon';
import {
  czyPuste,
  daneZParametrami,
  konturRombu,
  konturScietego,
  renderujKarte,
  wartoscPola,
  normalizujUstawieniaObrazu,
  wolnyObszar,
} from './karta';
import { kluczeTabeli, korzenKarty } from '../model/szablon';
import type { ElementSceny, Scena } from './scena';
import { scenaDoSvg } from './svg';
import { PAS_ROZCIAGANIA } from './karta/renderuj';
import { rejestrTestowy, szablonBroni } from './__testy__/pomoc';
import {
  daneCzaru,
  daneStatystyk,
  daneWroga,
  szablonCzaru,
  szablonStatystyk,
  szablonWroga,
} from './__testy__/przyklady';

const czcionki = rejestrTestowy();
const ctx = {
  czcionki,
  obraz: (z: string) => (z === 'kij.png' ? { szerokosc: 400, wysokosc: 300 } : undefined),
};

const daneBroni = { nazwa: 'Kij z sękiem', obrazenia: 'k6', klasa: 'Lekka', obraz: 'kij.png' };

const wszystkie = (s: Scena): ElementSceny[] =>
  s.elementy.flatMap((e) => (e.typ === 'grupa' ? [e, ...e.elementy] : [e]));
const ile = (s: Scena, typ: ElementSceny['typ']) =>
  wszystkie(s).filter((e) => e.typ === typ).length;

describe('renderujKarte', () => {
  it('stosuje reguły tła karty, panelu i etykiety oraz styl grupy w jednej scenie', () => {
    const z = (domyslny: string, kolor: string) => ({
      klucz: 'klasa',
      domyslny,
      mapa: [
        { wartosc: 'Noc', kolor },
        { wartosc: ' Noc ', kolor: '#123456' },
      ],
    });
    const s: Szablon = {
      id: 'k',
      nazwa: 'Karta',
      rozmiar: { tryb: 'mm', szerokosc: 64, wysokosc: 88 },
      tloZDanych: z('#eeeeee', '#340077'),
      grupyStylow: [
        { id: 'g', nazwa: 'Wspólny', styl: { czcionka: 'tresc', rozmiar: 5, kolor: '#00aa00' } },
      ],
      korzen: {
        id: 'panel',
        typ: 'kolumna',
        tloZDanych: z('#ffccdd', '#886600'),
        margines: 2,
        dzieci: [
          {
            id: 'tekst',
            typ: 'tekst',
            tekst: 'Opis',
            grupaStyluId: 'g',
            styl: { czcionka: 'tresc', rozmiar: 2, kolor: '#111111' },
            etykieta: { tekst: 'Tytuł', pozycja: 'nad', kolorZDanych: z('#883344', '#667788') },
          },
        ],
      },
    };
    const oryginal = structuredClone(s);
    const wynik = (dane: Record<string, string>) =>
      scenaDoSvg(renderujKarte(s, { dane }, ctx).scena);
    const noc = wynik({ klasa: ' Noc ' });
    for (const kolor of ['#340077', '#886600', '#667788', '#00aa00']) expect(noc).toContain(kolor);
    expect(noc).not.toContain('#123456');
    const dzien = wynik({ klasa: 'noc' });
    for (const kolor of ['#eeeeee', '#ffccdd', '#883344', '#00aa00'])
      expect(dzien).toContain(kolor);
    expect(wynik({})).toBe(dzien);
    expect(s).toEqual(oryginal);
  });

  it('karta broni 1×1 – wzorzec SVG', async () => {
    const { scena, ostrzezenia } = renderujKarte(szablonBroni, { dane: daneBroni }, ctx);
    expect(ostrzezenia).toEqual([]);
    expect(scena.szer).toBeCloseTo(25.75);
    expect(scena.wys).toBeCloseTo(25.75);
    const svg = scenaDoSvg(scena, { adresObrazu: () => 'kij.png' });
    await expect(svg).toMatchFileSnapshot('./__snapshots__/bron-1x1.svg');
  });

  it('jest deterministyczna', () => {
    const a = scenaDoSvg(renderujKarte(szablonBroni, { dane: daneBroni }, ctx).scena);
    const b = scenaDoSvg(renderujKarte(szablonBroni, { dane: daneBroni }, ctx).scena);
    expect(a).toBe(b);
  });

  it('rozmiar w slotach z karty: 1×2', () => {
    const { scena } = renderujKarte(
      szablonBroni,
      { dane: daneBroni, rozmiar: { kolumny: 1, rzedy: 2 } },
      ctx,
    );
    expect(scena.wys).toBeCloseTo(51.5);
  });

  it('pusta karta: ramka nagłówka i znaczniki zostają, ukryta wartość znika', () => {
    const { scena } = renderujKarte(szablonBroni, { dane: {} }, ctx);
    expect(ile(scena, 'tekst')).toBe(0);
    expect(ile(scena, 'okrag')).toBe(3);
    expect(ile(scena, 'linia')).toBe(1); // linia pod nagłówkiem
    expect(ile(scena, 'prostokat')).toBe(1); // tylko tło karty – ramka wartości ukryta
  });

  it('liczba znaczników z danych łamie się na rzędy', () => {
    const { scena } = renderujKarte(szablonBroni, { dane: { uzycia: '6' } }, ctx);
    const okregi = wszystkie(scena).filter((e) => e.typ === 'okrag');
    expect(okregi).toHaveLength(6);
    expect(new Set(okregi.map((o) => (o.typ === 'okrag' ? o.cy : 0))).size).toBe(2);
  });

  it('ostrzega o brakującym obrazie i znakach spoza czcionki', () => {
    const { ostrzezenia } = renderujKarte(
      szablonBroni,
      { dane: { nazwa: '★ Gwiazda', obraz: 'brak.png' } },
      ctx,
    );
    expect(ostrzezenia).toContainEqual({
      pole: 'naglowek',
      komunikat: 'brak-znakow',
      szczegoly: '★',
    });
    expect(ostrzezenia).toContainEqual({
      pole: 'obraz',
      komunikat: 'brak-obrazu',
      szczegoly: 'brak.png',
    });
  });

  it('brakujący obraz rysuje szary prostokąt zastępczy z przerywanym obrysem i przekątnymi', () => {
    const { scena } = renderujKarte(szablonBroni, { dane: { nazwa: 'X', obraz: 'brak.png' } }, ctx);
    const plaskie = (e: (typeof scena.elementy)[number]): (typeof scena.elementy)[number][] =>
      e.typ === 'grupa' ? e.elementy.flatMap(plaskie) : [e];
    const zastepcze = scena.elementy
      .flatMap(plaskie)
      .flatMap((e) =>
        (e.typ === 'prostokat' || e.typ === 'linia') && e.obrys?.kolor === '#9e9e9e'
          ? [{ typ: e.typ, kreska: e.obrys.kreska }]
          : [],
      );
    expect(zastepcze.filter((e) => e.typ === 'prostokat')).toHaveLength(1);
    expect(zastepcze.filter((e) => e.typ === 'linia')).toHaveLength(2);
    expect(zastepcze.every((e) => e.kreska?.length)).toBe(true);
  });

  it('zawija długi ciąg w polu i przycina treść po wyczerpaniu wysokości', () => {
    const pole = {
      typ: 'tekst' as const,
      id: 'opis',
      klucz: 'opis',
      styl: { czcionka: 'tresc', rozmiar: 4 },
      szerokosc: { mm: 34 },
      wysokosc: { mm: 24 },
    };
    const szablon: Szablon = {
      id: 'karta',
      nazwa: 'Karta',
      rozmiar: { tryb: 'mm', szerokosc: 62, wysokosc: 86 },
      korzen: { id: 'k', typ: 'kolumna', padding: 4, dzieci: [pole] },
    };
    const krotki = renderujKarte(szablon, { dane: { opis: 'a'.repeat(46) } }, ctx);
    expect(krotki.ostrzezenia).toEqual([]);
    const glify = wszystkie(krotki.scena).flatMap((e) => (e.typ === 'tekst' ? e.glify : []));
    expect(glify).toHaveLength(46);
    expect(new Set(glify.map((g) => g.y)).size).toBeGreaterThan(1);
    const zaDlugi = renderujKarte(szablon, { dane: { opis: 'a'.repeat(250) } }, ctx);
    expect(zaDlugi.ostrzezenia).toContainEqual({ pole: 'opis', komunikat: 'tekst-nie-miesci-sie' });
    expect(zaDlugi.scena.elementy).toContainEqual(
      expect.objectContaining({ typ: 'grupa', przyciecie: { x: 4, y: 4, szer: 34, wys: 24 } }),
    );
    expect(scenaDoSvg(zaDlugi.scena)).toContain('clip-path=');
  });

  it('chroni granicę karty przy długim tekście o automatycznej wysokości', () => {
    const pole = {
      typ: 'tekst' as const,
      id: 'opis',
      klucz: 'opis',
      styl: { czcionka: 'tresc', rozmiar: 4 },
      szerokosc: { mm: 34 },
    };
    const szablon: Szablon = {
      id: 'karta',
      nazwa: 'Karta',
      rozmiar: { tryb: 'mm', szerokosc: 62, wysokosc: 86 },
      korzen: { id: 'k', typ: 'kolumna', padding: 4, dzieci: [pole] },
    };
    const karta = { dane: { opis: 'a'.repeat(1000) } };
    const { scena, ostrzezenia } = renderujKarte(szablon, karta, ctx);
    expect(ostrzezenia).toContainEqual({ pole: 'opis', komunikat: 'tekst-nie-miesci-sie' });
    expect(scena.elementy).toContainEqual(
      expect.objectContaining({ typ: 'grupa', przyciecie: { x: 4, y: 4, szer: 34, wys: 82 } }),
    );
    const obrocone: Szablon = {
      ...szablon,
      korzen: {
        id: 'k',
        typ: 'swobodny',
        dzieci: [
          {
            ...pole,
            pozycja: { x: 15, y: 25, obrot: 90 },
          },
        ],
      },
    };
    const wynik = renderujKarte(obrocone, karta, ctx);
    expect(wszystkie(wynik.scena)).toContainEqual(
      expect.objectContaining({ typ: 'grupa', przyciecieKonturem: expect.any(Array) }),
    );
  });

  it('auto-dopasowanie nagłówka i ostrzeżenie o przepełnieniu', () => {
    const krotki = renderujKarte(szablonBroni, { dane: { nazwa: 'Średni tytuł karty' } }, ctx);
    expect(krotki.ostrzezenia).toEqual([]);
    const dlugi = renderujKarte(
      szablonBroni,
      { dane: { nazwa: 'Bardzo długi tytuł, który nie ma szans się zmieścić' } },
      ctx,
    );
    expect(dlugi.ostrzezenia).toContainEqual({
      pole: 'naglowek',
      komunikat: 'tekst-nie-miesci-sie',
    });
  });
});

describe('etykieta i pole do wpisania', () => {
  const szablon: Szablon = {
    id: 'stan',
    nazwa: 'Stan (test)',
    rozmiar: { tryb: 'mm', szerokosc: 25.75, wysokosc: 25.75 },
    korzen: {
      id: 'k',
      typ: 'kolumna',
      padding: 1,
      dzieci: [
        {
          id: 'opis',
          typ: 'tekst',
          klucz: 'opis',
          wysokosc: { wypelnij: 1 },
          styl: { czcionka: 'tresc', wariant: 'kursywa', rozmiar: pt(6) },
        },
        {
          id: 'usuniecie',
          typ: 'tekst',
          klucz: 'usuniecie',
          etykieta: { tekst: 'Usunięcie:', pozycja: 'nad', styl: { wariant: 'pogrubiony' } },
          styl: { czcionka: 'tresc', rozmiar: pt(6) },
        },
        {
          id: 'sakiewka',
          typ: 'wpis',
          klucz: 'stan',
          sufiks: '/ 250p',
          styl: { czcionka: 'tresc', wariant: 'pogrubiony', rozmiar: pt(6) },
          obramowanie: { grubosc: 0.2, kolor: '#000000' },
          padding: 0.6,
        },
      ],
    },
  };

  it('etykieta zostaje przy pustej wartości', () => {
    const { scena } = renderujKarte(szablon, { dane: {} }, { czcionki });
    const tekst = wszystkie(scena).filter((e) => e.typ === 'tekst');
    // „Usunięcie:” + sufiks wpisu.
    const glify = tekst.flatMap((e) => (e.typ === 'tekst' ? e.glify : []));
    expect(glify.length).toBe('Usunięcie:'.length + '/250p'.length);
  });

  it('etykieta nad wartością = dwa wiersze', () => {
    const { scena } = renderujKarte(szablon, { dane: { usuniecie: 'Odpoczynek' } }, { czcionki });
    const ys = new Set(
      wszystkie(scena)
        .flatMap((e) => (e.typ === 'tekst' ? e.glify : []))
        .map((g) => Math.round(g.y * 100)),
    );
    expect(ys.size).toBe(3); // etykieta, wartość, sufiks wpisu
  });

  it('wartoscPola i czyPuste', () => {
    const p = szablon.korzen.dzieci[1]!;
    if (p.typ !== 'tekst') throw new Error();
    expect(wartoscPola(p, { usuniecie: '  ' })).toBe('');
    expect(czyPuste(p, {})).toBe(true);
  });
});

describe('poprawki po przeglądzie E2', () => {
  const okregi = (dane: Record<string, string>) =>
    wszystkie(renderujKarte(szablonBroni, { dane }, ctx).scena).filter((e) => e.typ === 'okrag')
      .length;

  it('znaczniki: ułamki w dół, limit, pusta komórka = wartość domyślna', () => {
    expect(okregi({ uzycia: '2.5' })).toBe(2);
    expect(okregi({ uzycia: '2,9' })).toBe(2);
    expect(okregi({ uzycia: '100000' })).toBe(60);
    expect(okregi({ uzycia: '' })).toBe(3);
    expect(okregi({})).toBe(3);
    expect(okregi({ uzycia: '0' })).toBe(0);
  });

  it('wpis z kluczem i pustymi danymi nadal pokazuje sufiks', () => {
    const szablon: Szablon = {
      id: 'sakiewka',
      nazwa: 'Sakiewka',
      rozmiar: { tryb: 'mm', szerokosc: 25, wysokosc: 6 },
      korzen: {
        id: 'k',
        typ: 'kolumna',
        dzieci: [
          {
            id: 'wpis',
            typ: 'wpis',
            klucz: 'stan',
            sufiks: '/ 250p',
            styl: { czcionka: 'tresc', rozmiar: pt(6) },
            obramowanie: { grubosc: 0.2, kolor: '#000000' },
          },
        ],
      },
    };
    const pusty = renderujKarte(szablon, { dane: {} }, { czcionki }).scena;
    expect(ile(pusty, 'tekst')).toBe(1);
    expect(ile(pusty, 'prostokat')).toBe(1);
    const wypelniony = renderujKarte(szablon, { dane: { stan: '120' } }, { czcionki }).scena;
    const glify = wszystkie(wypelniony).flatMap((e) => (e.typ === 'tekst' ? e.glify : []));
    expect(glify).toHaveLength('/250p'.length + '120'.length);
  });
});

describe('ramka ze ściętymi rogami', () => {
  it('kontur to ośmiokąt ze ścięciem ograniczonym do połowy krótszego boku', () => {
    const k = konturScietego({ x: 0, y: 0, szer: 10, wys: 4 }, 3);
    expect(k).toHaveLength(9);
    expect(k[0]).toEqual(['M', 2, 0]);
    expect(k[2]).toEqual(['L', 10, 2]);
  });

  it('obrys leży wewnątrz tła: zewnętrzna krawędź linii pokrywa się z krawędzią tła', () => {
    const szablon: Szablon = {
      id: 'z',
      nazwa: 'z',
      rozmiar: { tryb: 'mm', szerokosc: 20, wysokosc: 10 },
      korzen: {
        id: 'k',
        typ: 'warstwy',
        dzieci: [
          {
            id: 'w',
            typ: 'wartosc',
            tekst: '-1 obr',
            ksztalt: 'sciety',
            promien: 1,
            tlo: '#ffffff',
            obramowanie: { grubosc: 0.2, kolor: '#000000' },
            styl: { czcionka: 'tresc', rozmiar: pt(8) },
          },
        ],
      },
    };
    const sciezki = renderujKarte(szablon, { dane: {} }, { czcionki }).scena.elementy.filter(
      (e) => e.typ === 'sciezka',
    );
    expect(sciezki).toHaveLength(2);
    const [tlo, obrys] = sciezki;
    if (tlo?.typ !== 'sciezka' || obrys?.typ !== 'sciezka') throw new Error();
    // Ukośny bok: odległość między równoległymi ukosami tła i osi linii = g/2.
    const odlUkosu = (kontur: typeof tlo.kontur) => {
      const [, x1, y1] = kontur[0] as ['M', number, number];
      const [, x2, y2] = kontur[7] as ['L', number, number];
      // Prosta przez (x1,y1) i (x2,y2); odległość od początku układu (lewy górny róg).
      return (
        Math.abs((y2 - y1) * 0 - (x2 - x1) * 0 + x2 * y1 - y2 * x1) / Math.hypot(y2 - y1, x2 - x1)
      );
    };
    expect(odlUkosu(obrys.kontur) - odlUkosu(tlo.kontur)).toBeCloseTo(0.1, 6);
  });
});

describe('parametry szablonu i warianty układu', () => {
  const zParametrem: Szablon = {
    id: 'p',
    nazwa: 'p',
    rozmiar: { tryb: 'sloty', slot: { szerokosc: 25.75, wysokosc: 25.75 }, kolumny: 1, rzedy: 1 },
    parametry: [{ klucz: 'etykieta', nazwa: 'Etykieta', domyslnie: 'Usunięcie:' }],
    korzen: {
      id: 'k',
      typ: 'kolumna',
      dzieci: [
        {
          id: 't',
          typ: 'tekst',
          klucz: 'wartosc',
          etykieta: { tekst: { parametr: 'etykieta' }, pozycja: 'przed' },
          styl: { czcionka: 'tresc', rozmiar: pt(8) },
        },
      ],
    },
    warianty: [{ kolumny: 1, rzedy: 2, korzen: { id: 'inny', typ: 'kolumna', dzieci: [] } }],
  };
  const liczbaGlifow = (
    dane: Record<string, string>,
    rozmiar?: { kolumny: number; rzedy: number },
  ) =>
    wszystkie(renderujKarte(zParametrem, { dane, rozmiar }, { czcionki }).scena).flatMap((e) =>
      e.typ === 'tekst' ? e.glify : [],
    ).length;

  it('daneZParametrami: domyślna wartość, nadpisanie niepustą wartością z danych', () => {
    expect(daneZParametrami(zParametrem, {})).toEqual({ etykieta: 'Usunięcie:' });
    expect(daneZParametrami(zParametrem, { etykieta: '  ' })).toEqual({ etykieta: 'Usunięcie:' });
    expect(daneZParametrami(zParametrem, { etykieta: 'Leczenie:' }).etykieta).toBe('Leczenie:');
  });

  it('etykieta z parametru i jej nadpisanie w danych karty', () => {
    expect(liczbaGlifow({})).toBe('Usunięcie:'.length);
    expect(liczbaGlifow({ etykieta: 'Leczenie:' })).toBe('Leczenie:'.length);
    expect(liczbaGlifow({ etykieta: 'Ok:', wartosc: 'sen' })).toBe('Ok:sen'.length);
  });

  it('wariant układu wybierany wg rozmiaru karty w slotach', () => {
    expect(korzenKarty(zParametrem).id).toBe('k');
    expect(korzenKarty(zParametrem, { rozmiar: { kolumny: 1, rzedy: 2 } }).id).toBe('inny');
    expect(liczbaGlifow({}, { kolumny: 1, rzedy: 2 })).toBe(0);
  });

  it('obwódka trafia do elementu tekstu sceny', () => {
    const s: Szablon = {
      ...zParametrem,
      korzen: {
        id: 'k',
        typ: 'kolumna',
        dzieci: [
          {
            id: 't',
            typ: 'tekst',
            tekst: 'Lekka',
            styl: {
              czcionka: 'tresc',
              rozmiar: pt(8),
              obwodka: { grubosc: 0.7, kolor: '#ffffff' },
            },
          },
        ],
      },
    };
    const [tekst] = wszystkie(renderujKarte(s, { dane: {} }, { czcionki }).scena).filter(
      (e) => e.typ === 'tekst',
    );
    expect(tekst).toMatchObject({ obwodka: { grubosc: 0.7, kolor: '#ffffff' } });
  });
});

describe('obraz – omijanie pól i ustawienia karty', () => {
  const kwadrat = { szerokosc: 100, wysokosc: 100 };
  const ramka = { x: 0, y: 0, szer: 20, wys: 14 };

  it('wolny obszar: największy prostokąt obok przeszkody, z odstępem', () => {
    // Przeszkoda w prawym górnym rogu: lewa strona 13 × 14 > dół 20 × 6.
    const p = { x: 14, y: 0, szer: 6, wys: 7.5 };
    expect(wolnyObszar(ramka, [p], 0.5, kwadrat, 'dopasuj')).toEqual({
      x: 0,
      y: 0,
      szer: 13.5,
      wys: 14,
    });
    // Dla „wypełnij” liczy się powierzchnia prostokąta: 13,5 × 14 = 189 > 20 × 6 = 120.
    expect(wolnyObszar(ramka, [p], 0.5, kwadrat, 'wypelnij').szer).toBe(13.5);
    // Szeroki obraz (4:1) lepiej mieści się pod przeszkodą.
    expect(wolnyObszar(ramka, [p], 0.5, { szerokosc: 4, wysokosc: 1 }, 'dopasuj')).toEqual({
      x: 0,
      y: 8,
      szer: 20,
      wys: 6,
    });
    // Przeszkoda poza ramką nic nie zmienia.
    expect(wolnyObszar(ramka, [{ x: 30, y: 0, szer: 5, wys: 5 }], 0.5, kwadrat, 'dopasuj')).toEqual(
      ramka,
    );
  });

  const szablon: Szablon = {
    id: 'o',
    nazwa: 'Obraz',
    rozmiar: { tryb: 'mm', szerokosc: 30, wysokosc: 20 },
    korzen: {
      id: 'k',
      typ: 'warstwy',
      dzieci: [
        { id: 'obraz', typ: 'obraz', klucz: 'obraz', dopasowanie: 'dopasuj', omijaj: ['znak'] },
        {
          id: 'znak',
          typ: 'ikona',
          ikona: 'gwiazdka',
          rozmiar: 8,
          wyrownanie: { poziomo: 'koniec', pionowo: 'poczatek' },
        },
      ],
    },
  };
  const obrazy = (sc: Scena) => wszystkie(sc).filter((e) => e.typ === 'obraz');

  it('obraz nie wchodzi pod omijane pole', () => {
    const [o] = obrazy(renderujKarte(szablon, { dane: { obraz: 'kij.png' } }, ctx).scena);
    // Ramka 30 × 20, gwiazdka 8 × 8 w prawym górnym rogu: wolne 21,5 × 20 po lewej.
    expect(o).toMatchObject({ typ: 'obraz' });
    if (o?.typ !== 'obraz') return;
    expect(o.x + o.szer).toBeLessThanOrEqual(21.5 + 1e-9);
    expect(o.szer / o.wys).toBeCloseTo(4 / 3);
    expect(o.przyciecie).toBeUndefined();
  });

  it('skala, przesunięcie i obrót z danych karty; przycięcie do ramki pola', () => {
    const bez = obrazy(renderujKarte(szablon, { dane: { obraz: 'kij.png' } }, ctx).scena)[0]!;
    const z = obrazy(
      renderujKarte(
        szablon,
        {
          dane: { obraz: 'kij.png' },
          obrazy: { obraz: { skala: 2, przesuniecie: { x: 1, y: -2 }, obrot: 30 } },
        },
        ctx,
      ).scena,
    )[0]!;
    if (bez.typ !== 'obraz' || z.typ !== 'obraz') throw new Error('brak obrazu');
    expect(z.szer).toBeCloseTo(bez.szer * 2);
    expect(z.x + z.szer / 2).toBeCloseTo(bez.x + bez.szer / 2 + 1);
    expect(z.y + z.wys / 2).toBeCloseTo(bez.y + bez.wys / 2 - 2);
    expect(z.obrot).toBe(30);
    expect(z.przyciecie).toEqual({ x: 0, y: 0, szer: 30, wys: 20 });
  });

  it('ustawienia neutralne nic nie zmieniają; dopasowanie z karty nadpisuje szablon', () => {
    const bez = renderujKarte(szablon, { dane: { obraz: 'kij.png' } }, ctx).scena;
    const neutralne = renderujKarte(
      szablon,
      {
        dane: { obraz: 'kij.png' },
        obrazy: { obraz: { skala: 1, obrot: 360, przesuniecie: { x: 0, y: 0 } } },
      },
      ctx,
    ).scena;
    expect(scenaDoSvg(neutralne)).toBe(scenaDoSvg(bez));
    const [r] = obrazy(
      renderujKarte(
        szablon,
        { dane: { obraz: 'kij.png' }, obrazy: { obraz: { dopasowanie: 'rozciagnij' } } },
        ctx,
      ).scena,
    );
    expect(r).toMatchObject({ x: 0, y: 0, szer: 21.5, wys: 20 });
  });

  it('SVG: obrót na obrazie, przycięcie na grupie (nie obraca się z obrazem)', () => {
    const { scena } = renderujKarte(
      szablon,
      { dane: { obraz: 'kij.png' }, obrazy: { obraz: { obrot: 90 } } },
      ctx,
    );
    const svg = scenaDoSvg(scena, { adresObrazu: () => 'kij.png' });
    expect(svg).toMatch(
      /<g clip-path="url\(#p0\)"><image [^>]*transform="rotate\(90 [\d.]+ [\d.]+\)"\/><\/g>/,
    );
  });
});

describe('obraz – przypadki z przeglądu E4a', () => {
  const szablon = (omijaj: string[], extra: Record<string, unknown> = {}): Szablon => ({
    id: 'o',
    nazwa: 'Obraz',
    rozmiar: { tryb: 'mm', szerokosc: 20, wysokosc: 14 },
    korzen: {
      id: 'k',
      typ: 'warstwy',
      dzieci: [
        { id: 'obraz', typ: 'obraz', klucz: 'obraz', dopasowanie: 'dopasuj', omijaj, ...extra },
        {
          id: 'znak',
          typ: 'ikona',
          ikona: 'gwiazdka',
          klucz: 'znak',
          gdyPuste: 'ukryj',
          rozmiar: 6,
          minWysokosc: 7.5,
          wyrownanie: { poziomo: 'koniec', pionowo: 'poczatek' },
        },
        {
          id: 'drugi',
          typ: 'ikona',
          ikona: 'gwiazdka',
          rozmiar: 4,
          wyrownanie: { poziomo: 'poczatek', pionowo: 'koniec' },
        },
      ],
    },
  });
  const kwadrat = {
    czcionki,
    obraz: (z: string) => (z === 'k.png' ? { szerokosc: 100, wysokosc: 100 } : undefined),
  };
  const obraz = (sz: Szablon, dane: Record<string, string>, obrazy?: Record<string, object>) => {
    const w = renderujKarte(
      sz,
      { dane: { obraz: 'k.png', ...dane }, ...(obrazy ? { obrazy } : {}) },
      kwadrat,
    );
    const o = wszystkie(w.scena).find((e) => e.typ === 'obraz');
    return { o: o?.typ === 'obraz' ? o : undefined, ostrzezenia: w.ostrzezenia };
  };

  it('„wypełnij” z omijaniem przycina do wolnego obszaru, nie do ramki pola', () => {
    const { o } = obraz(szablon(['znak'], { dopasowanie: 'wypelnij' }), { znak: '1' });
    // Wolny obszar po lewej: 20 − 6 − 0,5 = 13,5 × 14.
    expect(o!.przyciecie).toEqual({ x: 0, y: 0, szer: 13.5, wys: 14 });
  });

  it('ukryte omijane pole nie zabiera miejsca; kilka przeszkód naraz', () => {
    const pelny = obraz(szablon(['znak']), {}).o!;
    expect([pelny.x, pelny.y, pelny.szer, pelny.wys].map((v) => +v.toFixed(6) + 0)).toEqual([
      3, 0, 14, 14,
    ]);
    // Znak (prawy górny róg, do y 7,5) i drugi (lewy dolny, od y 10): obraz omija oba z odstępem.
    const { o } = obraz(szablon(['znak', 'drugi']), { znak: '1' });
    const rozlaczne = (p: { x: number; y: number; szer: number; wys: number }) =>
      o!.x + o!.szer <= p.x + 1e-9 ||
      p.x + p.szer <= o!.x + 1e-9 ||
      o!.y + o!.wys <= p.y + 1e-9 ||
      p.y + p.wys <= o!.y + 1e-9;
    expect(rozlaczne({ x: 13.5, y: 0, szer: 6.5, wys: 8 })).toBe(true);
    expect(rozlaczne({ x: 0, y: 9.5, szer: 4.5, wys: 4.5 })).toBe(true);
    expect(o!.wys).toBeCloseTo(9.5);
  });

  it('brak miejsca – ostrzeżenie zamiast obrazu 0×0; nieznany identyfikator – ostrzeżenie', () => {
    const pelna = obraz(szablon(['k']), {});
    expect(pelna.o).toBeUndefined();
    expect(pelna.ostrzezenia.map((x) => x.komunikat)).toContain('brak-miejsca-na-obraz');
    const literowka = obraz(szablon(['znakk']), {});
    expect(literowka.ostrzezenia).toContainEqual({
      pole: 'obraz',
      komunikat: 'nieznane-pole-do-omijania',
      szczegoly: 'znakk',
    });
  });

  it('niepoprawne ustawienia z danych są normalizowane; obrót ujemny działa', () => {
    expect(
      normalizujUstawieniaObrazu({
        skala: 0,
        przesuniecie: { x: Number.NaN, y: Infinity },
        obrot: Infinity,
        dopasowanie: 'zle' as never,
      }),
    ).toEqual({ skala: 1, przesuniecie: { x: 0, y: 0 }, obrot: 0 });
    expect(normalizujUstawieniaObrazu({ skala: -2, obrot: -400 })).toMatchObject({
      skala: 1,
      obrot: -40,
    });
    const bez = obraz(szablon([]), {}).o!;
    const nan = obraz(szablon([]), {}, { obraz: { skala: Number.NaN, obrot: Number.NaN } }).o!;
    expect(nan).toEqual(bez);
    const ujemny = obraz(szablon([]), {}, { obraz: { obrot: -30 } }).o!;
    expect(ujemny.obrot).toBe(-30);
    expect(
      scenaDoSvg(
        { szer: 20, wys: 14, elementy: [ujemny], glify: {} },
        { adresObrazu: () => 'k.png' },
      ),
    ).toContain('rotate(-30 ');
  });
});

describe('klocki M2: ramka karty, romb, etykiety, separator, tabela', () => {
  const svg = (s: Szablon, dane: Record<string, string>) => {
    const { scena, ostrzezenia } = renderujKarte(s, { dane }, ctx);
    return { scena, ostrzezenia, svg: scenaDoSvg(scena) };
  };

  it('A. karta czaru – wzorzec SVG, bez ostrzeżeń', async () => {
    const w = svg(szablonCzaru, daneCzaru);
    expect(w.ostrzezenia).toEqual([]);
    await expect(w.svg).toMatchFileSnapshot('./__snapshots__/m2-czar.svg');
  });

  it('B. blok statystyk – wzorzec SVG, bez ostrzeżeń', async () => {
    const w = svg(szablonStatystyk, daneStatystyk);
    expect(w.ostrzezenia).toEqual([]);
    await expect(w.svg).toMatchFileSnapshot('./__snapshots__/m2-statystyki.svg');
  });

  it('C. karta wroga – wzorzec SVG, puste pole zwinięte', async () => {
    const w = svg(szablonWroga, daneWroga);
    expect(w.ostrzezenia).toEqual([]);
    await expect(w.svg).toMatchFileSnapshot('./__snapshots__/m2-wrog.svg');
    // Puste pole z „ukryj” nie zajmuje miejsca: bez broni zdolności przesuwają się w górę,
    // a pusty opis daje ten sam obraz co brak klucza.
    const yOstatniegoGlifu = (sc: Scena, kolor: string) =>
      Math.max(
        ...sc.elementy.flatMap((e) =>
          e.typ === 'tekst' && e.kolor === kolor ? e.glify.map((g) => g.y) : [],
        ),
      );
    const bezBroni = svg(szablonWroga, { ...daneWroga, bron: '' });
    expect(yOstatniegoGlifu(bezBroni.scena, '#000000')).toBeLessThan(
      yOstatniegoGlifu(w.scena, '#000000') - 2,
    );
    expect(svg(szablonWroga, { ...daneWroga, opis: '' }).svg).toBe(w.svg);
  });

  it('położenia węzłów (do zaznaczania w edytorze szablonu)', () => {
    const { wezly } = renderujKarte(szablonCzaru, { dane: daneCzaru }, ctx);
    expect(wezly.find((w) => w.id === 'korzen')).toMatchObject({ x: 0, y: 0, szer: 63, wys: 88 });
    const nazwa = wezly.find((w) => w.id === 'nazwa')!;
    expect(nazwa.x).toBeCloseTo(2.5, 6);
    expect(nazwa.szer).toBeCloseTo(58, 6);
  });

  it('ramka karty: prostokąt z odsunięciem, rogi zgodne z kartą', () => {
    const { scena } = renderujKarte(szablonCzaru, { dane: {} }, ctx);
    // Karta z zaokrąglonymi rogami: zawartość w grupie przyciętej do konturu karty.
    const g = scena.elementy[0]!;
    expect(scena.elementy).toHaveLength(1);
    expect(g.typ === 'grupa' && g.przyciecieKonturem).toBeTruthy();
    const r = (g.typ === 'grupa' ? g.elementy : []).at(-1)!;
    expect(r).toMatchObject({ typ: 'prostokat', x: 1.15, y: 1.15 });
    if (r.typ !== 'prostokat') throw new Error();
    expect(r.szer).toBeCloseTo(63 - 2.3, 6);
    expect(r.promien).toBeCloseTo(3 - 1.15, 6);
    expect(r.obrys).toMatchObject({ grubosc: 0.3, kolor: '#ffffff' });
  });

  it('romb: tło i obrys to ścieżki rombu, etykieta nad kształtem', () => {
    const s: Szablon = {
      id: 's',
      nazwa: 's',
      rozmiar: { tryb: 'mm', szerokosc: 20, wysokosc: 20 },
      korzen: {
        id: 'k',
        typ: 'kolumna',
        dzieci: [
          {
            id: 'v',
            typ: 'wartosc',
            klucz: 'v',
            ksztalt: 'romb',
            tlo: '#eeeeee',
            obramowanie: { grubosc: 0.4, kolor: '#000000' },
            szerokosc: { mm: 10 },
            wysokosc: { mm: 14 },
            styl: { czcionka: 'tresc', rozmiar: pt(9) },
            etykieta: { tekst: 'SIŁA', pozycja: 'nad', odstep: 1 },
          },
        ],
      },
    };
    const { scena } = renderujKarte(s, { dane: { v: '5' } }, ctx);
    const sciezki = scena.elementy.filter((e) => e.typ === 'sciezka');
    expect(sciezki).toHaveLength(2);
    const [tlo, obr] = sciezki as Extract<ElementSceny, { typ: 'sciezka' }>[];
    // Tło: wierzchołki rombu w obszarze pod etykietą.
    const ys = tlo!.kontur.flatMap((c) => (c[0] === 'Z' ? [] : [c[2] as number]));
    const etykietaWys = 14 - (Math.max(...ys) - Math.min(...ys)) - 1;
    expect(etykietaWys).toBeGreaterThan(2);
    expect(Math.max(...ys)).toBeCloseTo(14, 6);
    expect(obr!.obrys).toMatchObject({ grubosc: 0.4 });
    // Dwa elementy tekstu: etykieta i wartość.
    expect(ile(scena, 'tekst')).toBe(2);
    expect(konturRombu({ x: 0, y: 0, szer: 4, wys: 4 })).toEqual([
      ['M', 2, 0],
      ['L', 4, 2],
      ['L', 2, 4],
      ['L', 0, 2],
      ['Z'],
    ]);
  });

  it('tabela: kolumna danych na komórkę, linie siatki, auto-dopasowanie i rozciągnięcie', () => {
    const tab = szablonStatystyk.korzen.dzieci[1]!;
    if (tab.typ !== 'tabela') throw new Error();
    expect(czyPuste(tab, {})).toBe(true);
    expect(czyPuste(tab, { cecha_ww: '30' })).toBe(false);
    const { scena } = renderujKarte(szablonStatystyk, { dane: daneStatystyk }, ctx);
    const linie = scena.elementy.filter((e) => e.typ === 'linia');
    // 11 pionowych między 12 kolumnami, 1 pod nagłówkiem, 1 separator.
    expect(linie).toHaveLength(13);
    // Tabela rozciągnięta na całą szerokość wnętrza (88 − 2·3).
    const obwodka = scena.elementy.find(
      (e) => e.typ === 'prostokat' && e.obrys?.grubosc === 0.2 && !e.wypelnienie,
    );
    expect(obwodka).toMatchObject({ x: 3.1 });
    if (obwodka?.typ !== 'prostokat') throw new Error();
    expect(obwodka.szer).toBeCloseTo(88 - 6 - 0.2, 6);
  });

  it('tabela z pustymi wartościami rysuje nagłówki i siatkę; pusta lista kolumn – nic', () => {
    const { scena, ostrzezenia } = renderujKarte(szablonStatystyk, { dane: {} }, ctx);
    expect(ostrzezenia).toEqual([]);
    // 11 pionowych + 1 pod nagłówkiem + separator.
    expect(scena.elementy.filter((e) => e.typ === 'linia')).toHaveLength(13);
    const tab = szablonStatystyk.korzen.dzieci[1]!;
    const bezKolumn: Szablon = {
      ...szablonStatystyk,
      korzen: {
        ...szablonStatystyk.korzen,
        dzieci: [{ ...tab, kolumny: [] } as typeof tab],
      },
    };
    expect(renderujKarte(bezKolumn, { dane: {} }, ctx).scena.elementy).toHaveLength(2); // tło, ramka
  });

  it('kolumna tabeli węższa niż treść daje ostrzeżenie', () => {
    const tab = szablonStatystyk.korzen.dzieci[1]!;
    if (tab.typ !== 'tabela') throw new Error();
    const waska: Szablon = {
      ...szablonStatystyk,
      korzen: {
        ...szablonStatystyk.korzen,
        dzieci: [
          {
            ...tab,
            kolumny: [{ naglowek: 'Bardzo długi nagłówek', klucz: 'x', szerokosc: { mm: 3 } }],
          },
        ],
      },
    };
    const { ostrzezenia } = renderujKarte(waska, { dane: { x: '1' } }, ctx);
    expect(ostrzezenia).toContainEqual({ pole: 'cechy', komunikat: 'tekst-nie-miesci-sie' });
  });

  it('separator nie rozpycha kontenera mierzonego wg treści', () => {
    const s: Szablon = {
      id: 's',
      nazwa: 's',
      rozmiar: { tryb: 'mm', szerokosc: 40, wysokosc: 20 },
      korzen: {
        id: 'k',
        typ: 'kolumna',
        dzieci: [
          {
            id: 'srodek',
            typ: 'kolumna',
            wyrownanie: { poziomo: 'srodek' },
            dzieci: [
              { id: 't', typ: 'tekst', tekst: 'Ab', styl: { czcionka: 'tresc', rozmiar: pt(9) } },
              { id: 'sep', typ: 'separator', kierunek: 'poziomy', grubosc: 0.3 },
            ],
          },
        ],
      },
    };
    const l = renderujKarte(s, { dane: {} }, ctx).scena.elementy.find((e) => e.typ === 'linia');
    if (l?.typ !== 'linia') throw new Error();
    expect(l.x2 - l.x1).toBeLessThan(10); // szerokość tekstu „Ab”, nie 40 mm
    expect(l.x1).toBeGreaterThan(15);
  });

  it('etykieta pod tekstem i separator pionowy', () => {
    const s: Szablon = {
      id: 's',
      nazwa: 's',
      rozmiar: { tryb: 'mm', szerokosc: 30, wysokosc: 20 },
      korzen: {
        id: 'k',
        typ: 'wiersz',
        dzieci: [
          {
            id: 't',
            typ: 'tekst',
            klucz: 't',
            szerokosc: { wypelnij: 1 },
            styl: { czcionka: 'tresc', rozmiar: pt(9) },
            etykieta: { tekst: 'podpis', pozycja: 'pod' },
          },
          {
            id: 'sep',
            typ: 'separator',
            kierunek: 'pionowy',
            grubosc: 0.5,
            stylLinii: 'przerywana',
          },
          {
            id: 'u',
            typ: 'tekst',
            klucz: 'u',
            szerokosc: { wypelnij: 1 },
            styl: { czcionka: 'tresc', rozmiar: pt(9) },
          },
        ],
      },
    };
    const { scena } = renderujKarte(s, { dane: { t: 'wartość', u: 'x' } }, ctx);
    const l = scena.elementy.find((e) => e.typ === 'linia');
    expect(l).toMatchObject({ y1: 0, y2: 20 });
    if (l?.typ !== 'linia') throw new Error();
    expect(l.x1).toBe(l.x2);
    expect(l.obrys.kreska).toBeDefined();
  });
});

describe('M2-4: tabela N wierszy, kształty', () => {
  const zTabela = (tab: Partial<Extract<Szablon['korzen']['dzieci'][number], { typ: 'tabela' }>>) =>
    ({
      id: 't',
      nazwa: 't',
      rozmiar: { tryb: 'mm', szerokosc: 60, wysokosc: 40 },
      korzen: {
        id: 'k',
        typ: 'kolumna',
        dzieci: [
          {
            id: 'tab',
            typ: 'tabela',
            kolumny: [
              { naglowek: 'A', klucz: 'a' },
              { naglowek: 'B', klucz: 'b', wyrownanie: 'prawo' },
            ],
            styl: { czcionka: 'tresc', rozmiar: pt(8) },
            linie: { grubosc: 0.2, kolor: '#000000' },
            ...tab,
          },
        ],
      },
    }) as Szablon;

  it('trzy wiersze wartości: klucze komórek, linie między wierszami', () => {
    const s = zTabela({ wiersze: 3 });
    const tab = s.korzen.dzieci[0]!;
    if (tab.typ !== 'tabela') throw new Error();
    expect(kluczeTabeli(tab)).toEqual(['a', 'b', 'a.2', 'b.2', 'a.3', 'b.3']);
    const { scena } = renderujKarte(s, { dane: { a: '1', 'b.3': '9' } }, ctx);
    const poziome = scena.elementy.filter((e) => e.typ === 'linia' && e.y1 === e.y2);
    expect(poziome).toHaveLength(3); // pod nagłówkiem i między trzema wierszami
    expect(czyPuste(tab, { 'b.3': '9' })).toBe(false);
  });

  it('bez wiersza nagłówków – tylko wiersze wartości', () => {
    const z = renderujKarte(zTabela({ naglowki: false, wiersze: 2 }), { dane: { a: '1' } }, ctx);
    const poziome = z.scena.elementy.filter((e) => e.typ === 'linia' && e.y1 === e.y2);
    expect(poziome).toHaveLength(1);
    const wys = z.wezly.find((w) => w.id === 'tab')!.wys;
    const zNagl = renderujKarte(zTabela({ wiersze: 2 }), { dane: { a: '1' } }, ctx);
    expect(zNagl.wezly.find((w) => w.id === 'tab')!.wys).toBeGreaterThan(wys + 1);
  });

  it('kształty: kwadrat równoboczny, tarcza i sześciokąt jako ścieżki z treścią w środku', () => {
    for (const ksztalt of ['kwadrat', 'tarcza', 'szesciokat'] as const) {
      const s: Szablon = {
        id: 's',
        nazwa: 's',
        rozmiar: { tryb: 'mm', szerokosc: 40, wysokosc: 40 },
        korzen: {
          id: 'k',
          typ: 'kolumna',
          dzieci: [
            {
              id: 'v',
              typ: 'wartosc',
              klucz: 'v',
              ksztalt,
              wyrownanie: { poziomo: 'srodek' },
              tlo: '#eeeeee',
              obramowanie: { grubosc: 0.3, kolor: '#000000' },
              styl: { czcionka: 'tresc', rozmiar: pt(9) },
            },
          ],
        },
      };
      const { scena, wezly, ostrzezenia } = renderujKarte(s, { dane: { v: '12' } }, ctx);
      expect(ostrzezenia, ksztalt).toEqual([]);
      const v = wezly.find((w) => w.id === 'v')!;
      if (ksztalt === 'kwadrat') expect(v.szer).toBeCloseTo(v.wys, 6);
      else expect(scena.elementy.filter((e) => e.typ === 'sciezka')).toHaveLength(2);
    }
  });
});

describe('kwadrat i koło z szeroką etykietą', () => {
  it('kształt zostaje równoboczny (obszar wyśrodkowany), treść koła we wnętrzu okręgu', () => {
    for (const ksztalt of ['kwadrat', 'kolo'] as const) {
      const s: Szablon = {
        id: 's',
        nazwa: 's',
        rozmiar: { tryb: 'mm', szerokosc: 60, wysokosc: 30 },
        korzen: {
          id: 'k',
          typ: 'kolumna',
          dzieci: [
            {
              id: 'v',
              typ: 'wartosc',
              klucz: 'v',
              ksztalt,
              wyrownanie: { poziomo: 'poczatek' },
              tlo: '#eeeeee',
              styl: { czcionka: 'tresc', rozmiar: pt(9) },
              etykieta: { tekst: 'BARDZO DŁUGA ETYKIETA NAD', pozycja: 'nad' },
            },
          ],
        },
      };
      const { scena } = renderujKarte(s, { dane: { v: '5' } }, ctx);
      const tlo = scena.elementy.find((e) => e.typ === 'prostokat' && e.wypelnienie === '#eeeeee');
      if (tlo?.typ !== 'prostokat') throw new Error(ksztalt);
      expect(tlo.szer).toBeCloseTo(tlo.wys, 6);
    }
  });
});

describe('zaokrąglone rogi karty', () => {
  const s = (promienRogow?: number): Szablon => ({
    id: 's',
    nazwa: 's',
    rozmiar: { tryb: 'mm', szerokosc: 40, wysokosc: 60 },
    ...(promienRogow !== undefined ? { promienRogow } : {}),
    korzen: { id: 'k', typ: 'kolumna', tlo: '#336699', dzieci: [] },
  });

  it('cała zawartość (także tło kontenera głównego) przycięta do konturu karty', () => {
    const { scena } = renderujKarte(s(4), { dane: {} }, ctx);
    expect(scena.elementy).toHaveLength(1);
    const g = scena.elementy[0]!;
    if (g.typ !== 'grupa') throw new Error('brak grupy');
    expect(g.przyciecieKonturem).toBeDefined();
    expect(g.elementy[0]).toMatchObject({ typ: 'prostokat', szer: 40, wys: 60 });
    expect(scenaDoSvg(scena)).toContain('clip-path');
  });

  it('bez zaokrąglenia – bez grupy przycięcia', () => {
    const { scena } = renderujKarte(s(), { dane: {} }, ctx);
    expect(scena.elementy[0]).toMatchObject({ typ: 'prostokat', wypelnienie: '#336699' });
  });

  it('spad: przycięcie do ramki ze spadem, bez zaokrąglenia', () => {
    const { scena } = renderujKarte(s(4), { dane: {} }, ctx, { spad: 3 });
    const g = scena.elementy[0]!;
    expect(g.typ === 'grupa' && g.przyciecie).toEqual({ x: -3, y: -3, szer: 46, wys: 66 });
    expect(g.typ === 'grupa' && g.przyciecieKonturem).toBeFalsy();
  });
});

describe('spad – przedłużenie krawędzi karty', () => {
  const zObrazem = (extra: object = {}, ramka?: Szablon['ramka']): Szablon => ({
    id: 's',
    nazwa: 's',
    rozmiar: { tryb: 'mm', szerokosc: 40, wysokosc: 60 },
    tlo: '#ffffff',
    ...(ramka ? { ramka } : {}),
    korzen: {
      id: 'k',
      typ: 'warstwy',
      dzieci: [
        { id: 'o', typ: 'obraz', klucz: 'obraz', dopasowanie: 'wypelnij', ...extra },
      ] as Szablon['korzen']['dzieci'],
    },
  });
  const scena = (sz: Szablon) =>
    renderujKarte(sz, { dane: { obraz: 'kij.png' } }, ctx, { spad: 3 }).scena;
  const grupy = (sc: Scena) =>
    wszystkie(sc).filter(
      (e): e is Extract<ElementSceny, { typ: 'grupa' }> => e.typ === 'grupa' && !!e.macierz,
    );

  it('obraz na całą kartę: 8 lustrzanych kopii w pasach spadu, obraz na karcie bez zmian', () => {
    const bez = renderujKarte(zObrazem(), { dane: { obraz: 'kij.png' } }, ctx).scena;
    const sc = scena(zObrazem());
    const g = grupy(sc);
    expect(g).toHaveLength(8);
    expect(g.find((e) => e.macierz![0] === -1 && e.macierz![3] === 1)).toMatchObject({
      macierz: [-1, 0, 0, 1, 0, 0],
      przyciecie: { x: -3, y: 0, szer: 3, wys: 60 },
    });
    const obrazy = (s: Scena) => wszystkie(s).filter((e) => e.typ === 'obraz');
    expect(obrazy(sc)[0]).toEqual(obrazy(bez)[0]);
  });

  it('rozciągnięcie krawędzi: pasy spadu pobierają tylko skrajny pasek obrazu (≤ 0,01 mm)', () => {
    const g = grupy(scena(zObrazem({ wypelnienieSpadu: 'rozciagnij' })));
    expect(g).toHaveLength(8);
    const k = 3 / PAS_ROZCIAGANIA;
    expect(g.map((e) => e.macierz)).toContainEqual([-k, 0, 0, 1, 0, 0]);
    expect(g.map((e) => e.macierz)).toContainEqual([-k, 0, 0, -k, (1 + k) * 40, (1 + k) * 60]);
    // Każdy pas po odwróceniu przekształcenia leży w pasku ≤ 0,01 mm przy krawędzi karty.
    for (const e of g) {
      const [a, , , d, ex, ey] = e.macierz!;
      const p = e.przyciecie!;
      const xs = [p.x, p.x + p.szer].map((x) => (x - ex) / a);
      const ys = [p.y, p.y + p.wys].map((y) => (y - ey) / d);
      const blisko = (v: number[], dl: number) =>
        v.every((x) => x >= -1e-9 && x <= PAS_ROZCIAGANIA + 1e-9) ||
        v.every((x) => x >= dl - PAS_ROZCIAGANIA - 1e-9 && x <= dl + 1e-9);
      if (a !== 1) expect(blisko(xs, 40)).toBe(true);
      if (d !== 1) expect(blisko(ys, 60)).toBe(true);
    }
  });

  it('powiększ: obraz ułożony w ramce poszerzonej o spad; kolor: 4 pasy', () => {
    const p = wszystkie(scena(zObrazem({ wypelnienieSpadu: 'powieksz' }))).find(
      (e) => e.typ === 'obraz',
    );
    expect(p).toMatchObject({ przyciecie: { x: -3, y: -3, szer: 46, wys: 66 } });
    const k = wszystkie(scena(zObrazem({ wypelnienieSpadu: 'kolor', kolorSpadu: '#ff0000' })));
    expect(k.filter((e) => e.typ === 'prostokat' && e.wypelnienie === '#ff0000')).toHaveLength(4);
  });

  it('„dopasuj”: spad tylko przy krawędziach, których dotyka narysowany obraz (0 / 2 / 4)', () => {
    const c = {
      czcionki,
      obraz: (z: string) =>
        z === 'poziomy.png'
          ? { szerokosc: 400, wysokosc: 300 }
          : z === 'pionowy.png'
            ? { szerokosc: 400, wysokosc: 600 }
            : undefined,
    };
    const render = (zasob: string, padding = 0, opcje: object = { spad: 3 }) => {
      const sz = zObrazem({ zasob, dopasowanie: 'dopasuj' });
      return renderujKarte({ ...sz, korzen: { ...sz.korzen, padding } }, { dane: {} }, c, opcje);
    };
    const odbicia = (w: ReturnType<typeof render>) => grupy(w.scena);
    const flaga = (w: ReturnType<typeof render>) =>
      w.wezly.find((x) => x.id === 'o')?.obrazNaKrawedzi;
    // 0 krawędzi: odsunięty od brzegów – w spadzie tło, w panelu opcja wyszarzona.
    const zero = render('pionowy.png', 4);
    expect(odbicia(zero)).toHaveLength(0);
    expect(flaga(zero)).toBeUndefined();
    // 2 krawędzie: poziomy obraz 40×30 w karcie 40×60 dotyka tylko lewej i prawej; pasy wzdłuż obrazu.
    const dwie = render('poziomy.png');
    expect(odbicia(dwie).map((g) => g.przyciecie)).toEqual([
      { x: -3, y: 15, szer: 3, wys: 30 },
      { x: 40, y: 15, szer: 3, wys: 30 },
    ]);
    expect(flaga(render('poziomy.png', 0, {}))).toBe(true);
    const kolor = wszystkie(
      renderujKarte(
        {
          ...zObrazem({ zasob: 'poziomy.png', dopasowanie: 'dopasuj', wypelnienieSpadu: 'kolor' }),
        },
        { dane: {} },
        c,
        { spad: 3 },
      ).scena,
    ).filter((e) => e.typ === 'prostokat' && e.wypelnienie === '#ffffff' && e.szer === 3);
    expect(kolor.map((e) => e.typ === 'prostokat' && [e.x, e.y, e.wys])).toEqual([
      [-3, 15, 30],
      [40, 15, 30],
    ]);
    // 4 krawędzie: proporcje jak karta – pełne odbicie z rogami.
    expect(odbicia(render('pionowy.png'))).toHaveLength(8);
  });

  it('ramka na krawędzi: pas w kolorze ramki od brzegu spadu do osi linii; z odsunięciem – brak', () => {
    const ramka = { grubosc: 2, kolor: '#112233' };
    const pas = (r: Szablon['ramka']) =>
      wszystkie(scena(zObrazem({}, r))).find((e) => e.typ === 'sciezka' && e.evenodd);
    const p = pas(ramka);
    expect(p).toMatchObject({ wypelnienie: '#112233' });
    expect(p?.typ === 'sciezka' && p.kontur[5]).toEqual(['M', 1, 1]);
    expect(pas({ ...ramka, odsuniecie: 1 })).toBeUndefined();
  });
});

describe('rozmiary tekstu z kroku Karty', () => {
  const s: Szablon = {
    id: 's',
    nazwa: 'S',
    rozmiar: { tryb: 'mm', szerokosc: 40, wysokosc: 20 },
    korzen: {
      id: 'k',
      typ: 'kolumna',
      dzieci: [
        {
          id: 'p',
          typ: 'tekst',
          klucz: 'opis',
          wysokosc: { mm: 8 },
          styl: { czcionka: 'tresc', rozmiar: pt(10), minRozmiar: pt(5) },
        },
      ],
    },
  };
  const dane = { opis: 'Krótki tekst' };

  it('bez nadpisań: faktyczny rozmiar z szablonu, bez przepełnienia', () => {
    const r = renderujKarte(s, { dane }, ctx);
    expect(r.polaTekstu?.opis?.rozmiar).toBeCloseTo(pt(10));
    expect(r.polaTekstu?.opis?.przepelnienie).toBe(false);
  });

  it('karta wygrywa z szablonem; scena i SVG używają nowego rozmiaru', () => {
    const zSzablonu = renderujKarte({ ...s, rozmiaryTekstu: { opis: pt(6) } }, { dane }, ctx);
    expect(zSzablonu.polaTekstu?.opis?.rozmiar).toBeCloseTo(pt(6));
    const zKarty = renderujKarte(
      { ...s, rozmiaryTekstu: { opis: pt(6) } },
      { dane, rozmiaryTekstu: { opis: pt(8) } },
      ctx,
    );
    expect(zKarty.polaTekstu?.opis?.rozmiar).toBeCloseTo(pt(8));
    expect(scenaDoSvg(zKarty.scena)).not.toBe(scenaDoSvg(zSzablonu.scena));
  });

  it('za duży rozmiar: auto-dopasowanie zmniejsza (min w tej samej proporcji), potem przepełnienie', () => {
    const dlugi = { opis: 'Bardzo długi tekst, który nie zmieści się w tak małym polu karty.' };
    const r = renderujKarte(s, { dane: dlugi, rozmiaryTekstu: { opis: pt(40) } }, ctx);
    const stan = r.polaTekstu!.opis!;
    expect(stan.rozmiar).toBeLessThan(pt(40));
    // Minimum skalowane razem z rozmiarem: 40 × 5/10 = 20 pt.
    expect(stan.rozmiar).toBeGreaterThanOrEqual(pt(20) - 1e-6);
    expect(stan.przepelnienie).toBe(true);
    expect(r.ostrzezenia.some((o) => o.komunikat === 'tekst-nie-miesci-sie')).toBe(true);
  });
});
