import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { en } from '../i18n/en';
import { pl } from '../i18n/pl';
import { rejestrTestowy } from '../silnik/__testy__/pomoc';
import { podgladElementu } from '../ui/biblioteka/podgladElementu';
import { ELEMENTY_DODATKOWE, ELEMENTY_WBUDOWANE, MOTYWY_DODATKOWE, SYMBOLE_WBUDOWANE } from '.';

describe('dodatkowe ozdobniki wbudowane', () => {
  it('są w katalogu, mają unikalne id i nazwy PL/EN', () => {
    const id = ELEMENTY_WBUDOWANE.map((e) => e.id);
    expect(new Set(id).size).toBe(id.length);
    for (const e of ELEMENTY_DODATKOWE) {
      expect(id).toContain(e.id);
      const klucz = `ozdobniki.nazwa.${e.id.slice(3)}`;
      expect((pl as Record<string, string>)[klucz], klucz).toBeTruthy();
      expect((en as Record<string, string>)[klucz], klucz).toBeTruthy();
    }
  });

  it('rysunki mają skończone współrzędne, motywy – kostkę narożną', () => {
    for (const e of ELEMENTY_DODATKOWE) {
      expect(e.kontury.length, e.id).toBeGreaterThan(0);
      for (const c of [...e.kontury, ...(e.kostka ?? []), ...(e.zdobienia ?? [])])
        for (const k of c.kontur)
          for (const v of k.slice(1)) expect(Number.isFinite(v), e.id).toBe(true);
    }
    for (const e of MOTYWY_DODATKOWE) expect(e.kostka?.length, e.id).toBeGreaterThan(0);
    expect(SYMBOLE_WBUDOWANE.length).toBeGreaterThanOrEqual(10);
  });

  it('każdy element ma podgląd w bibliotece (symbol jako wzór tła)', () => {
    const czcionki = rejestrTestowy();
    const svg = ELEMENTY_DODATKOWE.map((e, i) => {
      const p = podgladElementu(e, czcionki, `g${i}`);
      expect(p, e.id).toBeDefined();
      if (e.rodzaj === 'symbol') expect(p!.svg.match(/<use /g)?.length ?? 0).toBeGreaterThan(4);
      return `<figure><div style="width:${p!.szer * 2.2}mm">${p!.svg}</div><figcaption>${e.id}</figcaption></figure>`;
    });
    // Podgląd do obejrzenia: GALERIA=plik.html npx vitest run src/ozdobniki/dodatkowe.test.ts
    const plik = process.env.GALERIA;
    if (plik)
      writeFileSync(
        plik,
        `<meta charset="utf-8"><style>body{display:flex;flex-wrap:wrap;gap:12px;font:12px sans-serif}svg{width:100%;height:auto}</style>${svg.join('')}`,
      );
  });
});
