import { describe, expect, it } from 'vitest';
import { luminancja, skladoweRgb } from './kolory';

describe('kolory', () => {
  it('skladoweRgb: #rrggbb w dowolnej wielkości liter, inne zapisy → undefined', () => {
    expect(skladoweRgb('#ff8000')).toEqual([255, 128, 0]);
    expect(skladoweRgb('#FF8000')).toEqual([255, 128, 0]);
    expect(skladoweRgb('#f80')).toBeUndefined();
    expect(skladoweRgb('czerwony')).toBeUndefined();
  });
  it('luminancja: czarny 0, biały 255', () => {
    expect(luminancja([0, 0, 0])).toBe(0);
    expect(luminancja([255, 255, 255])).toBeCloseTo(255);
  });
});
