import { describe, expect, it } from 'vitest';
import { przewiniecieZKotwica } from './powiekszenieKotwica';

describe('przewiniecieZKotwica', () => {
  it('utrzymuje punkt pod kotwicą w środku widoku przy powiększaniu i pomniejszaniu', () => {
    // Obszar 400px (środek = 200), odstęp 20px, obecny scroll 100px, skala 1 → 2.
    // Punkt treści: (100 + 200 - 20) / 1 = 280. Po powiększeniu: 280 * 2 + 20 - 200 = 380.
    const poPowiekszeniu = przewiniecieZKotwica({
      skalaStara: 1,
      skalaNowa: 2,
      przewiniecie: 100,
      kotwica: 200,
      odstep: 20,
    });
    expect(poPowiekszeniu).toBe(380);

    // Powrót ze skali 2 do 1 z nowym przewinięciem przywraca dokładnie 100.
    const poPomniejszeniu = przewiniecieZKotwica({
      skalaStara: 2,
      skalaNowa: 1,
      przewiniecie: poPowiekszeniu,
      kotwica: 200,
      odstep: 20,
    });
    expect(poPomniejszeniu).toBe(100);
  });

  it('utrzymuje punkt pod kotwicą w rogu (lewy górny i prawy dolny)', () => {
    // Kursor dokładnie na lewym górnym rogu treści (przewiniecie=0, kotwica=odstep=20):
    // punkt treści = 0 → po powiększeniu nadal 0.
    expect(
      przewiniecieZKotwica({
        skalaStara: 1,
        skalaNowa: 3,
        przewiniecie: 0,
        kotwica: 20,
        odstep: 20,
      }),
    ).toBe(0);

    // Kursor blisko prawego/dolnego rogu (kotwica=350, przewiniecie=50, skala 1 → 1.5):
    // punkt treści = (50 + 350 - 20) / 1 = 380 → 380 * 1.5 + 20 - 350 = 240.
    expect(
      przewiniecieZKotwica({
        skalaStara: 1,
        skalaNowa: 1.5,
        przewiniecie: 50,
        kotwica: 350,
        odstep: 20,
      }),
    ).toBe(240);
  });

  it('ogranicza wynik do 0, gdy nowe przewinięcie wychodzi ujemne', () => {
    expect(
      przewiniecieZKotwica({
        skalaStara: 4,
        skalaNowa: 1,
        przewiniecie: 50,
        kotwica: 300,
        odstep: 20,
      }),
    ).toBe(0);

    // Kursor w lewo od treści (na paddingu sceny, kotwica < odstep) przy powiększaniu:
    expect(
      przewiniecieZKotwica({
        skalaStara: 1,
        skalaNowa: 2,
        przewiniecie: 0,
        kotwica: 5,
        odstep: 20,
      }),
    ).toBe(0);
  });

  it('nie zmienia przewinięcia, gdy skala pozostaje taka sama', () => {
    expect(
      przewiniecieZKotwica({
        skalaStara: 1.3,
        skalaNowa: 1.3,
        przewiniecie: 145,
        kotwica: 210,
        odstep: 20,
      }),
    ).toBe(145);
  });

  it('uwzględnia zmianę odstępu przy przejściu z wyśrodkowanej treści do przepełnienia', () => {
    // Obszar 800px, karta 240px wyśrodkowana (odstep=280), kursor 180px od lewej krawędzi karty (kotwica=460).
    // Skala 1 → 4: karta 960px przy krawędzi (odstepNowy=20).
    // Punkt 180px po powiększeniu jest w 720px od krawędzi karty, czyli 740px od początku sceny.
    // Aby został pod kotwicą 460px, scrollLeft = 740 - 460 = 280px.
    expect(
      przewiniecieZKotwica({
        skalaStara: 1,
        skalaNowa: 4,
        przewiniecie: 0,
        kotwica: 460,
        odstep: 280,
        odstepNowy: 20,
      }),
    ).toBe(280);
  });
});
