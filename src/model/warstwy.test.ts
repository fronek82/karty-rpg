import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Kierunek warstw z CLAUDE.md: model → ozdobniki / silnik → druk → dane → ui (importy tylko „w dół”).
// Audyt W11 i C6: `druk` nie importuje z `dane`, `wspolne` nie importuje z `ui`.
const SRC = resolve(__dirname, '..');
const ZAKAZANE: Record<string, readonly string[]> = {
  model: ['ozdobniki', 'silnik', 'druk', 'dane', 'ui'],
  ozdobniki: ['druk', 'dane', 'ui'],
  silnik: ['druk', 'dane', 'ui'],
  druk: ['dane', 'ui'],
  dane: ['ui'],
  wspolne: ['ui'],
};

// Znane wyjątki (poza zakresem audytu): typy ozdobników używane w dokumencie projektu.
const WYJATKI = new Set(['model/projekt.ts → ../ozdobniki/typy']);

function plikiZrodlowe(katalog: string): string[] {
  return readdirSync(katalog).flatMap((nazwa) => {
    const sciezka = join(katalog, nazwa);
    if (statSync(sciezka).isDirectory()) return plikiZrodlowe(sciezka);
    return /\.tsx?$/.test(nazwa) && !/\.test\.tsx?$/.test(nazwa) ? [sciezka] : [];
  });
}

describe('kierunek warstw', () => {
  for (const [warstwa, zakazane] of Object.entries(ZAKAZANE)) {
    it(`${warstwa} nie importuje z: ${zakazane.join(', ')}`, () => {
      const naruszenia: string[] = [];
      for (const plik of plikiZrodlowe(join(SRC, warstwa))) {
        const tresc = readFileSync(plik, 'utf8');
        for (const m of tresc.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) {
          const cel = relative(SRC, resolve(plik, '..', m[1]!)).split(/[\\/]/)[0]!;
          const opis = `${relative(SRC, plik).replaceAll('\\', '/')} → ${m[1]}`;
          if (zakazane.includes(cel) && !WYJATKI.has(opis)) naruszenia.push(opis);
        }
      }
      expect(naruszenia).toEqual([]);
    });
  }
});
