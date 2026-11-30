import { describe, expect, it } from 'vitest';
import { migruj, schematProjektu } from '../../dane/schemat';
import { WERSJA_SCHEMATU } from '../../model/projekt';
import {
  formatujMmLinii,
  kreskiPrzypietejLinijki,
  krokEtykietCm,
  mmNaPxLinijki,
  nowaLiniaPomocnicza,
  pxLinijkiNaMm,
  zaokraglijLinie,
} from './linijki';

describe('linijki i linie pomocnicze (UI2 R5 + R10)', () => {
  it('przelicza mm ↔ px jednej skali i dostosowuje krok etykiet cm przy małym zoomie', () => {
    expect(mmNaPxLinijki(0, 120, 4)).toBe(120);
    expect(mmNaPxLinijki(10, 120, 4)).toBe(160);
    expect(pxLinijkiNaMm(160, 120, 4)).toBe(10);
    expect(krokEtykietCm(4)).toBe(1);
    expect(krokEtykietCm(1.5)).toBe(2);
    expect(krokEtykietCm(0.7)).toBe(5);
    const kreski = kreskiPrzypietejLinijki(300, 50, 1.5);
    const etykiety = kreski.filter((k) => k.etykieta !== undefined).map((k) => Number(k.etykieta));
    expect(etykiety.every((cm) => Math.abs(cm) % 2 === 0)).toBe(true);
  });
  it('zaokrągla pozycję linii pomocniczej do kroku 0,5 mm', () => {
    expect(zaokraglijLinie(10.2)).toBe(10);
    expect(zaokraglijLinie(10.3)).toBe(10.5);
    expect(zaokraglijLinie(10.74)).toBe(10.5);
    expect(zaokraglijLinie(10.76)).toBe(11);
    expect(zaokraglijLinie(-2.3)).toBe(-2.5);
  });

  it('tworzy unikalne identyfikatory linii i formatuje ich pozycję', () => {
    const l1 = nowaLiniaPomocnicza([], 'h', 12.3);
    expect(l1).toEqual({ id: 'lp-1', os: 'h', mm: 12.5 });
    const l2 = nowaLiniaPomocnicza([l1], 'v', 31.4);
    expect(l2).toEqual({ id: 'lp-2', os: 'v', mm: 31.5 });
    expect(formatujMmLinii(12.5)).toBe('12,5 mm');
    expect(formatujMmLinii(20)).toBe('20 mm');
  });

  it('migruje projekt z wersji 34 do 35 i waliduje liniePomocnicze w schemacie', () => {
    expect(WERSJA_SCHEMATU).toBeGreaterThanOrEqual(35);
    const stary = {
      wersja: 34,
      id: 'p1',
      nazwa: 'Test',
      utworzono: '2026-01-01T00:00:00.000Z',
      zmieniono: '2026-01-01T00:00:00.000Z',
      role: {},
      zasoby: [],
      szablony: [
        {
          id: 's1',
          nazwa: 'Karta',
          rozmiar: { tryb: 'mm', szerokosc: 63, wysokosc: 88 },
          korzen: { id: 'k', typ: 'swobodny', dzieci: [] },
        },
      ],
      talie: [],
      arkusze: [],
    };
    const poMigracji = migruj(stary) as Record<string, unknown>;
    expect(poMigracji.wersja).toBe(WERSJA_SCHEMATU);
    expect(schematProjektu.safeParse(poMigracji).success).toBe(true);

    const zLiniami = {
      ...poMigracji,
      szablony: [
        {
          ...stary.szablony[0]!,
          liniePomocnicze: [
            { id: 'lp-1', os: 'h', mm: 15 },
            { id: 'lp-2', os: 'v', mm: 31.5 },
          ],
        },
      ],
    };
    expect(schematProjektu.safeParse(zLiniami).success).toBe(true);
  });
});
