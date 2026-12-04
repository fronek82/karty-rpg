import { PAPIERY, type Papier, type UstawieniaArkusza } from '../model/arkusz';

/** Dane jednego arkusza potrzebne do policzenia podsumowania druku. */
export interface DaneArkuszaDoPodsumowania {
  ustawienia: Pick<UstawieniaArkusza, 'papier' | 'wymiaryPapieru' | 'rozmiary' | 'drukarnia'>;
  liczbaKopii: number;
  liczbaStronPrzodu: number;
  dwustronny: boolean;
  /** Liczba kart w siatce na stronę (pomijana przy układzie mieszanym i pojedynczej karcie drukarni). */
  naStrone?: number;
}

/** Wynik obliczeń do licznika na ekranie Druk (formatowanie tekstów należy do warstwy UI/i18n). */
export interface PodsumowanieDruku {
  /** Łączna liczba kart z kopiami (tylko karty uwzględnione w druku). */
  liczbaKart: number;
  /** Łączna liczba fizycznych arkuszy papieru (stron przodu). */
  liczbaArkuszy: number;
  /** Łączna liczba stron PDF (przy druku dwustronnym: 2 × liczbaArkuszy, bo przody + tyły). */
  liczbaStronPdf: number;
  /** Czy choć jeden arkusz w druku ma włączony druk dwustronny. */
  dwustronny: boolean;
  /** Unikalne oznaczenia formatów papieru w kolejności występowania (np. ['A4'], ['150×200 mm']). */
  formaty: string[];
  /** Wspólna liczba kart na stronę (gdy układ nie jest mieszany i jest jedna dodatnia wartość). */
  naStrone?: number;
}

const ETYKIETY_PAPIERU: Record<Exclude<Papier, 'wlasny'>, string> = {
  A4: 'A4',
  Letter: 'Letter',
  A5: 'A5',
  'foto-10x15': '10×15',
  'foto-13x18': '13×18',
  'foto-15x21': '15×21',
};

const wymiarTekst = (x: number): string => String(Math.round(x * 10) / 10);

/** Krótkie, niezależne od języka oznaczenie formatu papieru arkusza (dla własnego: `szer×wys mm`). */
export function nazwaFormatuPapieru(
  u: Pick<UstawieniaArkusza, 'papier' | 'wymiaryPapieru'>,
): string {
  if (u.papier === 'wlasny') {
    const w = u.wymiaryPapieru ?? PAPIERY.A4;
    return `${wymiarTekst(w.szer)}×${wymiarTekst(w.wys)} mm`;
  }
  return ETYKIETY_PAPIERU[u.papier] ?? u.papier;
}

/**
 * Liczy podsumowanie ekranu Druk na podstawie bieżących wyników arkuszy:
 * karty z kopiami, fizyczne arkusze papieru (przody), strony PDF (przody + tyły przy dwustronnym),
 * formaty papieru oraz wspólną liczbę kart na stronę.
 */
export function obliczPodsumowanieDruku(
  arkusze: readonly DaneArkuszaDoPodsumowania[],
): PodsumowanieDruku {
  let liczbaKart = 0;
  let liczbaArkuszy = 0;
  let dwustronny = false;
  const formatyWidziane = new Set<string>();
  const formaty: string[] = [];
  const wartosciNaStrone = new Set<number>();
  let maMieszaneLubBezSiatki = false;

  for (const a of arkusze) {
    liczbaKart += Math.max(0, a.liczbaKopii);
    liczbaArkuszy += Math.max(0, a.liczbaStronPrzodu);
    if (a.dwustronny) dwustronny = true;
    const fmt = nazwaFormatuPapieru(a.ustawienia);
    if (!formatyWidziane.has(fmt)) {
      formatyWidziane.add(fmt);
      formaty.push(fmt);
    }
    const mieszane = a.ustawienia.rozmiary === 'mieszane';
    const pojedynczaDrukarnia =
      a.ustawienia.drukarnia?.wlaczony && a.ustawienia.drukarnia.uklad === 'pojedyncza';
    if (mieszane || pojedynczaDrukarnia || !a.naStrone || a.naStrone <= 0) {
      maMieszaneLubBezSiatki = true;
    } else {
      wartosciNaStrone.add(a.naStrone);
    }
  }

  const naStrone =
    !maMieszaneLubBezSiatki && wartosciNaStrone.size === 1 ? [...wartosciNaStrone][0] : undefined;

  return {
    liczbaKart,
    liczbaArkuszy,
    liczbaStronPdf: dwustronny ? liczbaArkuszy * 2 : liczbaArkuszy,
    dwustronny,
    formaty,
    ...(naStrone !== undefined ? { naStrone } : {}),
  };
}
