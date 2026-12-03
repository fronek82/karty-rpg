import type { KonturSymbolu } from '../silnik/scena';
import { gwiazda, okrag, pierscien, prostokat } from './rysunek';
import { splaszczSciezke } from './svgImport';
import type { ElementOzdobny } from './typy';

/**
 * Dodatkowe wbudowane ozdobniki (rysunki własne, licencja projektu – `LICENCJE.md`), zapisane
 * ścieżkami SVG (`d`) i spłaszczane do M/L/C/Z przy wczytaniu modułu. Konwencje jak w `katalog.ts`
 * (narożnik 10 × 10 dla lewego górnego rogu), `motywy.ts` (kafelek wysokości 10, góra = zewnętrzna
 * krawędź ramki) i `separatory.ts` (zakończenie: czubek przy x = 0, linia do x = szer na osi wys / 2).
 * Symbole (`rodzaj: 'symbol'`) to samodzielne rysunki, np. na wzór tła tyłu karty.
 */
const d = splaszczSciezke;
const kreska = (sciezka: string, grubosc = 0.55): KonturSymbolu => ({
  kontur: d(sciezka),
  obrys: { grubosc, kolor: 'kolor' },
});
// Każda wypełniona część osobno – nakładające się części nie wycinają dziur (nonzero).
const wyp = (sciezka: string): KonturSymbolu => ({ kontur: d(sciezka), wypelnienie: 'kolor' });
const kolo = (cx: number, cy: number, r: number): KonturSymbolu => ({
  kontur: okrag(cx, cy, r),
  wypelnienie: 'kolor',
});
const okragLinia = (cx: number, cy: number, r: number, grubosc = 0.55): KonturSymbolu => ({
  kontur: okrag(cx, cy, r),
  obrys: { grubosc, kolor: 'kolor' },
});

const element = (
  rodzaj: ElementOzdobny['rodzaj'],
  id: string,
  szer: number,
  wys: number,
  kontury: KonturSymbolu[],
  reszta: Partial<ElementOzdobny> = {},
): ElementOzdobny => ({ id, rodzaj, szer, wys, kontury, ...reszta });

/** Promienie od środka (cx, cy) między r1 a r2, kąty od `od` do `do` (radiany), `n` sztuk. */
function promienie(
  cx: number,
  cy: number,
  r1: number,
  r2: number,
  n: number,
  od = 0,
  doK = Math.PI / 2,
) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const a = n === 1 ? od : od + ((doK - od) * i) / (n - 1);
    s += `M${cx + r1 * Math.cos(a)} ${cy + r1 * Math.sin(a)}L${cx + r2 * Math.cos(a)} ${cy + r2 * Math.sin(a)}`;
  }
  return s;
}

// ---------------------------------------------------------------------------------------------
// Narożniki (10 × 10)

const naroznik = (id: string, kontury: KonturSymbolu[]) => element('naroznik', id, 10, 10, kontury);

export const NAROZNIKI_DODATKOWE: ElementOzdobny[] = [
  naroznik('wb:art-deco', [
    kreska('M10 1H1V10'),
    kreska('M6 1A5 5 0 0 1 1 6'),
    kreska('M8.4 1A7.4 7.4 0 0 1 1 8.4', 0.4),
    kreska('M1 1L3.6 3.6M1 1L4.6 2.2M1 1L2.2 4.6', 0.45),
  ]),
  naroznik('wb:trojlisc', [
    kreska('M10 1H6.2M1 10V6.2'),
    okragLinia(4.1, 2.3, 1.45),
    okragLinia(2.3, 4.1, 1.45),
    okragLinia(4.5, 4.5, 1.45),
    kreska('M5.6 5.6L7.6 7.6'),
  ]),
  naroznik('wb:nity', [
    kreska('M0.3 0.3H10V3H3V10H0.3Z', 0.45),
    kolo(1.6, 1.6, 0.7),
    kolo(5.6, 1.6, 0.7),
    kolo(8.7, 1.6, 0.7),
    kolo(1.6, 5.6, 0.7),
    kolo(1.6, 8.7, 0.7),
  ]),
  naroznik('wb:ciernie', [
    kreska('M10 1H1V10'),
    wyp('M3.6 1H5.2L4.4 3.2Z'),
    wyp('M6.8 1H8.2L7.5 2.7Z'),
    wyp('M1 3.6V5.2L3.2 4.4Z'),
    wyp('M1 6.8V8.2L2.7 7.5Z'),
    wyp('M1 1L2.4 1.3L4.6 4.6L1.3 2.4Z'),
  ]),
  naroznik('wb:obwod', [
    kreska('M10 1H4L1 4V10'),
    kreska('M10 3H5L3 5V10', 0.4),
    kreska('M7 3V5.1M3 7H5.1', 0.4),
    okragLinia(7, 5.8, 0.7, 0.35),
    okragLinia(5.8, 7, 0.7, 0.35),
  ]),
  naroznik('wb:sciety', [
    kreska('M10 0.8H3.5L0.8 3.5V10'),
    kreska('M10 2.4H4.2L2.4 4.2V10', 0.4),
    wyp('M0 0H2.2L0 2.2Z'),
  ]),
  naroznik('wb:lilia', [
    kreska('M10 1H7.2M1 10V7.2'),
    wyp('M1.5 1.5C4 2 6 4 6.6 6.6C4 6 2 4 1.5 1.5Z'),
    kreska(
      'M3 1C5 0.8 6.6 1.8 6.9 3.3C5.6 2.7 4.1 2.5 3 1ZM1 3C0.8 5 1.8 6.6 3.3 6.9C2.7 5.6 2.5 4.1 1 3Z',
      0.4,
    ),
    kreska('M2.6 5.2L5.2 2.6', 0.5),
  ]),
  naroznik('wb:slonce', [
    kreska('M10 1H5.6M1 10V5.6'),
    kolo(2.6, 2.6, 2.1),
    kreska(promienie(2.6, 2.6, 3.4, 5.6, 5), 0.45),
  ]),
];

// ---------------------------------------------------------------------------------------------
// Motywy krawędzi (kafelek szer × 10)

const KOSTKA: KonturSymbolu[] = [
  { kontur: prostokat(1.5, 1.5, 7, 7), obrys: { grubosc: 0.45, kolor: 'kolor' } },
  kolo(5, 5, 1.3),
];
const motyw = (id: string, szer: number, kontury: KonturSymbolu[], kostka = KOSTKA) =>
  element('motyw', id, szer, 10, kontury, { kostka });

export const MOTYWY_DODATKOWE: ElementOzdobny[] = [
  motyw(
    'wb:zabki',
    4,
    [kreska('M0 1H4', 0.45), wyp('M0 1H4L2 6Z')],
    [kreska('M1 10V1H10', 0.45), wyp('M1 1L6 3.4L3.4 6Z')],
  ),
  motyw(
    'wb:blanki',
    8,
    [kreska('M0 3H3V7H5V3H8'), kreska('M0 9H8', 0.4)],
    [
      kreska('M3 10V3H10'),
      kreska('M9 10V9H10', 0.4),
      { kontur: prostokat(0.8, 0.8, 4, 4), obrys: { grubosc: 0.55, kolor: 'kolor' } },
    ],
  ),
  motyw('wb:jodelka', 5, [kreska('M0 1.5L2.5 5L5 1.5M0 5L2.5 8.5L5 5')]),
  motyw('wb:scieg', 6, [
    kreska('M0 1H6M0 9H6', 0.3),
    kreska('M0.6 5H3.1M3.9 3.8L5.1 6.2M5.1 3.8L3.9 6.2', 0.5),
  ]),
  motyw(
    'wb:koraliki',
    7,
    [kreska('M0 5H7', 0.3), kolo(2, 5, 1.6), kolo(5.5, 5, 0.7)],
    [kreska('M5 10V5H10', 0.3), kolo(5, 5, 2)],
  ),
  motyw('wb:laur', 8, [
    kreska('M0 6H8', 0.4),
    wyp('M1 6C2 3.5 4 3 5.6 3.2C4.6 5 3 6 1 6Z'),
    wyp('M4 6C5 8.2 6.5 8.8 8 8.6C7 7 6 6 4 6Z'),
  ]),
  motyw(
    'wb:pas-nitow',
    6,
    [kreska('M0 1.5H6M0 8.5H6', 0.45), kolo(3, 5, 1)],
    [kreska('M1.5 10V1.5H10M8.5 10V8.5H10', 0.45), kolo(5, 5, 1.2)],
  ),
  motyw('wb:wir', 10, [
    kreska('M0 8C3 8 4 6 4.5 4.3C5 2.5 7.5 2.5 7.5 4.3C7.5 5.6 5.8 5.8 5.8 4.6'),
    kreska('M0 9.2H10', 0.35),
  ]),
];

// ---------------------------------------------------------------------------------------------
// Separatory

export const ZAKONCZENIA_DODATKOWE: ElementOzdobny[] = [
  element('zakonczenie', 'wb:zak-lotka', 12, 6, [
    kreska('M12 3H0'),
    kreska('M0 0.6L2.4 3L0 5.4M3 0.6L5.4 3L3 5.4M6 0.6L8.4 3L6 5.4'),
  ]),
  element('zakonczenie', 'wb:zak-petla', 12, 6, [
    kreska('M12 3H5C1.5 3 0.8 0.6 2.8 0.6C4.8 0.6 4.8 5.4 2.8 5.4C0.8 5.4 1.5 3 5 3', 0.6),
  ]),
  element('zakonczenie', 'wb:zak-kwiatek', 9, 6, [
    kolo(3, 1.55, 1.25),
    kolo(3, 4.45, 1.25),
    kolo(1.55, 3, 1.25),
    kolo(4.45, 3, 1.25),
    kreska('M5.6 3H9', 0.5),
  ]),
  element('zakonczenie', 'wb:zak-klamra', 8, 6, [
    kreska('M3 0.4H0.6V5.6H3', 0.6),
    kolo(4.4, 3, 0.8),
    kreska('M5.6 3H8', 0.5),
  ]),
];

export const SRODKI_DODATKOWE: ElementOzdobny[] = [
  element('srodek', 'wb:sr-oko', 10, 6, [
    kreska('M0 3C3 0 7 0 10 3C7 6 3 6 0 3Z'),
    kolo(5, 3, 1.2),
  ]),
  element('srodek', 'wb:sr-trzy-romby', 13, 5, [
    wyp('M2 1.3L3.2 2.5L2 3.7L0.8 2.5Z'),
    wyp('M6.5 0L9 2.5L6.5 5L4 2.5Z'),
    wyp('M11 1.3L12.2 2.5L11 3.7L9.8 2.5Z'),
  ]),
  element('srodek', 'wb:sr-slonce', 8, 8, [
    kolo(4, 4, 1.5),
    kreska(promienie(4, 4, 2.3, 3.8, 8, 0, (7 * Math.PI) / 4), 0.5),
  ]),
  element('srodek', 'wb:sr-polksiezyc', 6, 6, [
    wyp('M4.2 0.3A2.9 2.9 0 1 0 4.2 5.7A3.8 3.8 0 0 1 4.2 0.3Z'),
  ]),
  element('srodek', 'wb:sr-splot', 10, 6, [okragLinia(3.6, 3, 2.4), okragLinia(6.4, 3, 2.4)]),
];

// ---------------------------------------------------------------------------------------------
// Kształty wartości (obrys = tło i obramowanie pola; zdobienia w kolorze ozdoby)

function zebatka(n = 10, rz = 14, rw = 11.6): string {
  let s = '';
  for (let i = 0; i < n * 4; i++) {
    const a = (i / (n * 4)) * 2 * Math.PI - Math.PI / 2;
    const r = i % 4 < 2 ? rz : rw;
    s += `${i ? 'L' : 'M'}${14 + r * Math.cos(a)} ${14 + r * Math.sin(a)}`;
  }
  return s + 'Z';
}
function zabkowany(n = 14, r = 12.4): string {
  let s = '';
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 2 * Math.PI - Math.PI / 2;
    const x = 14 + r * Math.cos(a);
    const y = 14 + r * Math.sin(a);
    s += i ? `A2.9 2.9 0 0 1 ${x} ${y}` : `M${x} ${y}`;
  }
  return s + 'Z';
}
const zdobienie = (sciezka: string): KonturSymbolu => ({
  kontur: d(sciezka),
  obrys: { grubosc: 0.28, kolor: 'kolor' },
});

export const KSZTALTY_DODATKOWE: ElementOzdobny[] = [
  element('ksztalt', 'wb:zebatka', 28, 28, [wyp(zebatka())], {
    zdobienia: [{ kontur: okrag(14, 14, 9.6), obrys: { grubosc: 0.28, kolor: 'kolor' } }],
    tresc: { x: 0.22, y: 0.22, szer: 0.56, wys: 0.56 },
  }),
  element('ksztalt', 'wb:medalion', 28, 28, [wyp(zabkowany())], {
    zdobienia: [{ kontur: okrag(14, 14, 9.5), obrys: { grubosc: 0.28, kolor: 'kolor' } }],
    tresc: { x: 0.2, y: 0.2, szer: 0.6, wys: 0.6 },
  }),
  element(
    'ksztalt',
    'wb:wstega',
    36,
    12,
    [wyp('M5 0H31V2H36L33.5 6L36 10H31V12H5V10H0L2.5 6L0 2H5Z')],
    {
      zdobienia: [zdobienie('M5 2V10M31 2V10')],
      tresc: { x: 0.17, y: 0.1, szer: 0.66, wys: 0.8 },
    },
  ),
  element(
    'ksztalt',
    'wb:kartusz',
    28,
    28,
    [wyp('M4 0H24A4 4 0 0 0 28 4V24A4 4 0 0 0 24 28H4A4 4 0 0 0 0 24V4A4 4 0 0 0 4 0Z')],
    {
      zdobienia: [zdobienie('M5 2.5H23M5 25.5H23')],
      tresc: { x: 0.12, y: 0.14, szer: 0.76, wys: 0.72 },
    },
  ),
];

// ---------------------------------------------------------------------------------------------
// Symbole – pojedyncze rysunki do wzoru tła (np. tył karty) i bloku grafiki

const symbol = (id: string, szer: number, wys: number, kontury: KonturSymbolu[]) =>
  element('symbol', id, szer, wys, kontury);

export const SYMBOLE_WBUDOWANE: ElementOzdobny[] = [
  symbol('wb:sym-serce', 10, 9, [
    wyp(
      'M5 8.8C1.5 6.3 0 4.3 0 2.6C0 1 1.2 0 2.6 0C3.7 0 4.5 0.6 5 1.5C5.5 0.6 6.3 0 7.4 0C8.8 0 10 1 10 2.6C10 4.3 8.5 6.3 5 8.8Z',
    ),
  ]),
  symbol('wb:sym-karo', 7, 10, [
    wyp(
      'M3.5 0C4.4 1.9 5.6 3.6 7 5C5.6 6.4 4.4 8.1 3.5 10C2.6 8.1 1.4 6.4 0 5C1.4 3.6 2.6 1.9 3.5 0Z',
    ),
  ]),
  symbol('wb:sym-pik', 9, 10, [
    wyp(
      'M4.5 0C6 2 9 3.6 9 5.8C9 7.2 8 8 6.9 8C6 8 5.3 7.5 4.9 6.9C5 8.2 5.5 9.3 6.4 10H2.6C3.5 9.3 4 8.2 4.1 6.9C3.7 7.5 3 8 2.1 8C1 8 0 7.2 0 5.8C0 3.6 3 2 4.5 0Z',
    ),
  ]),
  symbol('wb:sym-trefl', 10, 10, [
    kolo(5, 2.4, 2.3),
    kolo(2.4, 5.7, 2.3),
    kolo(7.6, 5.7, 2.3),
    kolo(5, 5, 1.3),
    wyp('M4.4 5.5C4.4 7.6 4 9 3 10H7C6 9 5.6 7.6 5.6 5.5Z'),
  ]),
  symbol('wb:sym-dzwonek', 10, 10.6, [
    {
      // Kulisty dzwonek: opaska i szczelina jako dziury (evenodd).
      kontur: [
        ...okrag(5, 6.2, 4.2),
        ...d('M1.4 5H8.6V5.6H1.4Z'),
        ...okrag(5, 8.1, 0.7),
        ...d('M4.75 8.1H5.25V10.1H4.75Z'),
      ],
      wypelnienie: 'kolor',
      evenodd: true,
    },
    { kontur: pierscien(5, 1.1, 1, 0.5), wypelnienie: 'kolor' },
  ]),
  symbol('wb:sym-zoladz', 8, 10, [
    wyp('M0.6 4.4C0.6 2 2.2 0.9 4 0.9C5.8 0.9 7.4 2 7.4 4.4Z'),
    wyp('M3.6 0H4.4V1.3H3.6Z'),
    wyp('M1.2 4.9H6.8C6.8 7.6 5.6 9.8 4 9.8C2.4 9.8 1.2 7.6 1.2 4.9Z'),
  ]),
  symbol('wb:sym-wino', 8, 10, [
    wyp(
      'M4 0C6.5 1.5 8 3.8 8 6C8 7.5 6.6 8.3 5 7.9C4.6 7.8 4.3 7.6 4.2 7.4L4.6 10H3.4L3.8 7.4C3.7 7.6 3.4 7.8 3 7.9C1.4 8.3 0 7.5 0 6C0 3.8 1.5 1.5 4 0Z',
    ),
  ]),
  symbol('wb:sym-korona', 10, 8, [
    wyp('M0.4 2L2.6 4.6L5 1L7.4 4.6L9.6 2L8.8 6.6H1.2Z'),
    wyp('M1.2 7.1H8.8V8H1.2Z'),
    kolo(0.6, 1.5, 0.6),
    kolo(5, 0.6, 0.6),
    kolo(9.4, 1.5, 0.6),
  ]),
  symbol('wb:sym-czworolisc', 10, 10, [
    kolo(5, 2.6, 2.5),
    kolo(7.4, 5, 2.5),
    kolo(5, 7.4, 2.5),
    kolo(2.6, 5, 2.5),
  ]),
  symbol('wb:sym-gwiazda', 10, 10, [{ kontur: gwiazda(5, 5, 5, 2.2, 8), wypelnienie: 'kolor' }]),
  symbol('wb:sym-sniezka', 10, 10, [
    kreska(promienie(5, 5, 0, 4.8, 6, -Math.PI / 2, (7 * Math.PI) / 6), 0.6),
    kreska(
      [0, 1, 2, 3, 4, 5]
        .map((i) => {
          const a = -Math.PI / 2 + (i * Math.PI) / 3;
          const p = (r: number, da: number) =>
            `${5 + r * Math.cos(a + da)} ${5 + r * Math.sin(a + da)}`;
          return `M${p(3.9, -0.35)}L${p(3, 0)}L${p(3.9, 0.35)}`;
        })
        .join(''),
      0.5,
    ),
  ]),
  symbol('wb:sym-ksiezyc', 8, 10, [wyp('M6.5 0.2A4.9 4.9 0 1 0 6.5 9.8A6.2 6.2 0 0 1 6.5 0.2Z')]),
  symbol('wb:sym-kwiat', 10, 10, [
    ...[0, 1, 2, 3, 4].map((i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      return kolo(5 + 2.7 * Math.cos(a), 5 + 2.7 * Math.sin(a), 2.1);
    }),
    { kontur: pierscien(5, 5, 1.6, 0.8), wypelnienie: 'kolor' },
  ]),
];

export const ELEMENTY_DODATKOWE: ElementOzdobny[] = [
  ...NAROZNIKI_DODATKOWE,
  ...MOTYWY_DODATKOWE,
  ...ZAKONCZENIA_DODATKOWE,
  ...SRODKI_DODATKOWE,
  ...KSZTALTY_DODATKOWE,
  ...SYMBOLE_WBUDOWANE,
];
