import { useState, type ReactNode } from 'react';
import {
  moznaZmienic,
  naPt,
  odpowiednikPola,
  oKrok,
  polaRozmiaruTekstu,
  rozmiarPola,
  zmienRozmiarKart,
  zmienRozmiarSzablonu,
  type PoleRozmiaru,
} from '../../dane/rozmiaryTekstu';
import { formatujLiczbe, t } from '../../i18n';
import type { Mm } from '../../model/jednostki';
import type { Projekt } from '../../model/projekt';
import type { Karta, Szablon } from '../../model/szablon';
import type { StanPolaTekstu } from '../../silnik/karta';

/** Poziom zmiany rozmiaru tekstu w kroku Karty. */
export type PoziomRozmiaru = 'karta' | 'zaznaczone' | 'wszystkie';

interface KartaZSzablonem {
  karta: Karta;
  szablon: Szablon | undefined;
}

interface Wlasciwosci {
  /** Bieżąca karta („Ta karta”) – ostatnio zaznaczona; brak – nic do pokazania. */
  biezaca: KartaZSzablonem | undefined;
  /** Wszystkie zaznaczone karty (z bieżącą). */
  zaznaczone: readonly KartaZSzablonem[];
  /** Faktyczne rozmiary i przepełnienia pól bieżącej karty (z renderu). */
  stany: Record<string, StanPolaTekstu> | undefined;
  zmien: (f: (p: Projekt) => Projekt) => void;
}

const pt = (mm: Mm) => formatujLiczbe(naPt(mm), 1);

/**
 * Rozmiar tekstu w kroku Karty: przełącznik poziomu (Ta karta / Zaznaczone / Wszystkie karty
 * szablonu), „Cały tekst” (−/+/przywróć) i wiersz −/+/↺ przy każdym polu tekstowym. Ustawienia
 * zapisują się w projekcie (`dane/rozmiaryTekstu.ts`), szablon w „Moich szablonach” bez zmian.
 */
export function useRozmiaryTekstu({ biezaca, zaznaczone, stany, zmien }: Wlasciwosci) {
  const [wybranyPoziom, ustawPoziom] = useState<PoziomRozmiaru>('karta');
  const wiele = zaznaczone.length > 1;
  // Jedna zaznaczona karta: „Zaznaczone” znika, zmiany dotyczą tej karty.
  const poziom: PoziomRozmiaru = !wiele && wybranyPoziom === 'zaznaczone' ? 'karta' : wybranyPoziom;

  const szablon = biezaca?.szablon;
  const pola = szablon ? polaRozmiaruTekstu(szablon) : [];
  const idsZaznaczonych = new Set(zaznaczone.map((z) => z.karta.id));
  const rozneSzablony = new Set(zaznaczone.map((z) => z.karta.szablonId)).size > 1;

  /** Karty, których dotyczy zmiana pola na poziomie kart, z kluczem odpowiednika. */
  const celeKart = (pole: PoleRozmiaru) => {
    const lista = poziom === 'zaznaczone' ? zaznaczone : biezaca ? [biezaca] : [];
    return lista.flatMap((z) => {
      const klucz = z.szablon && odpowiednikPola(z.szablon, pole);
      return z.szablon && klucz ? [{ ...z, szablon: z.szablon, klucz }] : [];
    });
  };

  /** Rozmiary pola na wybranym poziomie (jeden albo kilka różnych) i czy jest nadpisanie. */
  const stanPola = (pole: PoleRozmiaru) => {
    if (!szablon) return { rozmiary: [] as Mm[], nadpisane: false, dotyczy: 0 };
    if (poziom === 'wszystkie') {
      const r = szablon.rozmiaryTekstu?.[pole.klucz];
      return { rozmiary: [r ?? pole.rozmiar], nadpisane: r !== undefined, dotyczy: 0 };
    }
    const cele = celeKart(pole);
    const wyniki = cele.map((c) => rozmiarPola(c.szablon, c.karta, c.klucz)!);
    return {
      rozmiary: wyniki.map((w) => w.rozmiar),
      nadpisane: wyniki.some((w) => w.zrodlo === 'karta'),
      dotyczy: cele.length,
    };
  };

  const zmienPole = (pole: PoleRozmiaru, zmiana: (mm: Mm) => Mm | undefined) => {
    if (!szablon) return;
    if (poziom === 'wszystkie')
      zmien((p) => zmienRozmiarSzablonu(p, szablon.id, pole.klucz, zmiana));
    else {
      const ids = poziom === 'zaznaczone' ? idsZaznaczonych : new Set([biezaca!.karta.id]);
      zmien((p) => zmienRozmiarKart(p, ids, pole, zmiana));
    }
  };

  const zmienWszystkie = (zmiana: (mm: Mm) => Mm | undefined) => {
    if (!szablon) return;
    zmien((p) =>
      pola.reduce((q, pole) => {
        if (poziom === 'wszystkie') return zmienRozmiarSzablonu(q, szablon.id, pole.klucz, zmiana);
        const ids = poziom === 'zaznaczone' ? idsZaznaczonych : new Set([biezaca!.karta.id]);
        return zmienRozmiarKart(q, ids, pole, zmiana);
      }, p),
    );
  };

  if (!biezaca || !szablon || pola.length === 0)
    return { naglowek: null, wiersz: () => null, lista: null };

  const stanyPol = pola.map((pole) => ({ pole, ...stanPola(pole) }));
  const ktorykolwiek = (kierunek: -1 | 1) =>
    stanyPol.some((s) => s.rozmiary.some((r) => moznaZmienic(r, kierunek)));
  const cokolwiekNadpisane = stanyPol.some((s) => s.nadpisane);

  const naglowek: ReactNode = (
    <div className="karty-ui2-rozmiary" data-testid="rozmiary-tekstu">
      <span className="karty-ui2-rozmiary-tytul">{t('karty.rozmiar.tytul')}</span>
      <div className="ui2-segmenty" role="group" aria-label={t('karty.rozmiar.poziom')}>
        <button
          type="button"
          className="ui2-segment"
          aria-pressed={poziom === 'karta'}
          onClick={() => ustawPoziom('karta')}
        >
          {t('karty.rozmiar.taKarta')}
        </button>
        {wiele && (
          <button
            type="button"
            className="ui2-segment"
            aria-pressed={poziom === 'zaznaczone'}
            onClick={() => ustawPoziom('zaznaczone')}
          >
            {t('karty.rozmiar.zaznaczone', { n: zaznaczone.length })}
          </button>
        )}
        <button
          type="button"
          className="ui2-segment"
          aria-pressed={poziom === 'wszystkie'}
          onClick={() => ustawPoziom('wszystkie')}
        >
          {t('karty.rozmiar.wszystkie', { nazwa: szablon.nazwa })}
        </button>
      </div>
      <div className="karty-ui2-rozmiar-wiersz">
        <span>{t('karty.rozmiar.calyTekst')}</span>
        <button
          type="button"
          aria-label={t('karty.rozmiar.zmniejszWszystko')}
          disabled={!ktorykolwiek(-1)}
          onClick={() => zmienWszystkie(oKrok(-1))}
        >
          A−
        </button>
        <button
          type="button"
          aria-label={t('karty.rozmiar.zwiekszWszystko')}
          disabled={!ktorykolwiek(1)}
          onClick={() => zmienWszystkie(oKrok(1))}
        >
          A+
        </button>
        {cokolwiekNadpisane && (
          <button type="button" onClick={() => zmienWszystkie(() => undefined)}>
            ↺ {t('karty.rozmiar.przywrocWszystko')}
          </button>
        )}
      </div>
    </div>
  );

  const wiersz = (klucz: string): ReactNode => {
    const s = stanyPol.find((x) => x.pole.klucz === klucz);
    if (!s) return null;
    const { pole, rozmiary, nadpisane, dotyczy } = s;
    const rozne = rozmiary.some((r) => naPt(r) !== naPt(rozmiary[0]!));
    const stan = stany?.[klucz];
    const zrodloBiezacej = rozmiarPola(szablon, biezaca.karta, klucz)?.zrodlo;
    const ostrzezenie =
      !!stan?.przepelnienie && (zrodloBiezacej === 'karta' || zrodloBiezacej === 'wszystkie');
    const dopisek =
      poziom === 'wszystkie'
        ? nadpisane && t('karty.rozmiar.dopisekWszystkie')
        : poziom === 'karta' &&
          (zrodloBiezacej === 'karta'
            ? t('karty.rozmiar.dopisekKarta')
            : zrodloBiezacej === 'wszystkie' && t('karty.rozmiar.dopisekWszystkie'));
    return (
      <div
        className="karty-ui2-rozmiar-wiersz"
        data-testid={`rozmiar-${klucz}`}
        role="group"
        aria-label={t('karty.rozmiar.pola', { nazwa: pole.nazwa })}
      >
        <span
          className="karty-ui2-rozmiar-wartosc"
          data-testid="rozmiar-wartosc"
          aria-live="polite"
        >
          Aa{' '}
          {rozmiary.length === 0
            ? '—'
            : rozne
              ? t('karty.rozmiar.rozne')
              : t('karty.rozmiar.pt', { pt: pt(rozmiary[0]!) })}
          {pole.auto && !rozne && stan && (
            <> {t('karty.rozmiar.naKarcie', { pt: formatujLiczbe(naPt(stan.rozmiar), 1) })}</>
          )}
          {dopisek && <span className="karty-ui2-rozmiar-dopisek"> · {dopisek}</span>}
        </span>
        <button
          type="button"
          aria-label={t('karty.rozmiar.zmniejsz', { nazwa: pole.nazwa })}
          disabled={!rozmiary.some((r) => moznaZmienic(r, -1))}
          onClick={() => zmienPole(pole, oKrok(-1))}
        >
          −
        </button>
        <button
          type="button"
          aria-label={t('karty.rozmiar.zwieksz', { nazwa: pole.nazwa })}
          disabled={!rozmiary.some((r) => moznaZmienic(r, 1))}
          onClick={() => zmienPole(pole, oKrok(1))}
        >
          +
        </button>
        {nadpisane && (
          <button
            type="button"
            title={t('karty.rozmiar.przywroc')}
            aria-label={t('karty.rozmiar.przywrocPole', { nazwa: pole.nazwa })}
            onClick={() => zmienPole(pole, () => undefined)}
          >
            ↺
          </button>
        )}
        {ostrzezenie && (
          <span
            className="karty-ui2-rozmiar-ostrzezenie"
            role="img"
            aria-label={t('karty.rozmiar.nieMiesci')}
            title={t('karty.rozmiar.nieMiesci')}
            data-testid="rozmiar-ostrzezenie"
          >
            ⚠
          </span>
        )}
        {poziom === 'wszystkie' && zrodloBiezacej === 'karta' && (
          <span className="karty-ui2-rozmiar-podpowiedz">{t('karty.rozmiar.kartaWygrywa')}</span>
        )}
        {poziom === 'zaznaczone' && (rozneSzablony || dotyczy < zaznaczone.length) && (
          <span className="karty-ui2-rozmiar-podpowiedz">
            {t('karty.rozmiar.dotyczy', { n: dotyczy, m: zaznaczone.length })}
          </span>
        )}
      </div>
    );
  };

  /** Lista pól (wiele zaznaczonych kart – bez pól danych w panelu). */
  const lista: ReactNode = (
    <div className="karty-ui2-rozmiary-lista">
      {pola.map((pole) => (
        <div key={pole.klucz} className="karty-ui2-pole">
          <span>{pole.nazwa}</span>
          {wiersz(pole.klucz)}
        </div>
      ))}
    </div>
  );

  return { naglowek, wiersz, lista };
}

/** Czy karta ma pole z nadpisanym rozmiarem, w którym tekst się nie mieści (⚠ na kafelku). */
export function przepelnionePoZmianie(
  szablon: Szablon | undefined,
  karta: Karta,
  stany: Record<string, StanPolaTekstu> | undefined,
): boolean {
  if (!szablon || !stany) return false;
  return Object.entries(stany).some(
    ([klucz, s]) =>
      s.przepelnienie &&
      (karta.rozmiaryTekstu?.[klucz] !== undefined ||
        szablon.rozmiaryTekstu?.[klucz] !== undefined),
  );
}
