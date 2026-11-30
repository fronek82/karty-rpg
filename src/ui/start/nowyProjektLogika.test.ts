import { describe, expect, it } from 'vitest';
import {
  FORMATY_NOWEGO_PROJEKTU,
  ikonaDlaOrientacji,
  wymiaryDlaOrientacji,
} from './nowyProjektLogika';

describe('nowyProjektLogika (UI2 R3)', () => {
  it('zamienia wymiary przy przełączeniu orientacji Pionowo ↔ Poziomo (D4)', () => {
    expect(wymiaryDlaOrientacji(63, 88, 'pion')).toEqual({ szer: 63, wys: 88 });
    expect(wymiaryDlaOrientacji(63, 88, 'poziom')).toEqual({ szer: 88, wys: 63 });
    expect(wymiaryDlaOrientacji(88, 63, 'pion')).toEqual({ szer: 63, wys: 88 });
    // Kwadrat zostaje kwadratem.
    expect(wymiaryDlaOrientacji(70, 70, 'poziom')).toEqual({ szer: 70, wys: 70 });

    const poker = FORMATY_NOWEGO_PROJEKTU[0]!;
    expect(ikonaDlaOrientacji(poker, 'pion')).toEqual({ szer: 24, wys: 34 });
    expect(ikonaDlaOrientacji(poker, 'poziom')).toEqual({ szer: 34, wys: 24 });
  });
});
