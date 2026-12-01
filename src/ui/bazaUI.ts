import { BazaProjektow } from '../dane/baza';
import { dodajRewersZPaczki } from '../dane/archiwum';
import { BladDanych } from '../dane/schemat';
import type { UkladTylu } from '../dane/rewers';
import type { UkladStartowy } from '../dane/szablon';
import { t } from '../i18n';
import type { Pakiet } from '../pakiety/typy';

let instancja: BazaProjektow | undefined;

/** Wspólna baza projektów aplikacji (IndexedDB), tworzona przy pierwszym użyciu. */
export function baza(): BazaProjektow {
  instancja ??= new BazaProjektow();
  return instancja;
}

/** Sprawdza dekodowanie obrazu ramki przed zapisaniem pliku w katalogu globalnym. */
export async function zapiszOzdobnikWBibliotece(bajty: Uint8Array) {
  const { importujOzdobnik } = await import('../dane/archiwum');
  const { element, zasoby, dane } = importujOzdobnik(bajty);
  const opis = zasoby[0];
  if (opis?.rodzaj === 'obraz') {
    const { przygotujObraz } = await import('./obrazyUI');
    const wynik = await przygotujObraz(dane.get(opis.id)!);
    if (wynik.szerokosc !== opis.szerokosc || wynik.wysokosc !== opis.wysokosc)
      throw new BladDanych(t('globalna.zlyObraz', { id: opis.id }));
  }
  const nazwa = element.nazwa ?? element.id;
  const id = await baza().zapiszWBibliotece('ozdobnik', nazwa, bajty);
  return { id, nazwa };
}

async function pobierz(adres: string): Promise<Uint8Array> {
  const odp = await fetch(adres);
  if (!odp.ok) throw new Error(`${adres}: HTTP ${odp.status}`);
  return new Uint8Array(await odp.arrayBuffer());
}

async function zapiszNowyProjekt(
  projekt: import('../model/projekt').Projekt,
  zasoby: import('../model/projekt').DaneZasobow,
  rejestrujSzablony = false,
): Promise<string> {
  const { dolaczZasobyGlobalne } = await import('./zasobyGlobalne');
  const zGlobalnymi = await dolaczZasobyGlobalne(projekt, zasoby);
  await baza().zapisz(zGlobalnymi.projekt, zGlobalnymi.dane, { rejestrujSzablony });
  return zGlobalnymi.projekt.id;
}

/** Nowy projekt gry (pusta kartka albo gotowy układ) – zapisany w bazie; zwraca id. */
export async function nowyProjektZPakietu(
  pakiet: Pakiet,
  uklad?: string,
  bazaUrl: string = import.meta.env.BASE_URL,
): Promise<string> {
  // Silnik (fontkit) potrzebny do ułożenia gotowego układu – ładowany dopiero tutaj.
  const { nowyProjektGry } = await import('../dane/nowyProjekt');
  const { projekt, zasoby } = await nowyProjektGry(
    pakiet,
    (plik) => pobierz(`${bazaUrl}czcionki/${plik}`),
    pobierz,
    uklad ? { uklad } : {},
  );
  return zapiszNowyProjekt(projekt, zasoby);
}

/** Paczka tyłu (rewersu) z projektu w bazie – do skopiowania do innego projektu. */
export async function paczkaTyluZProjektu(zrodlo: {
  projektId: string;
  rewersId: string;
}): Promise<import('../dane/archiwum').PaczkaRewersu> {
  const { eksportujRewers, importujRewers } = await import('../dane/archiwum');
  const { projekt, zasoby } = await baza().wczytaj(zrodlo.projektId);
  const paczka = importujRewers(eksportujRewers(projekt, zasoby, zrodlo.rewersId), {
    bezLimituPikseli: true,
  });
  // Kopia zna rekord w „Moich szablonach” oryginału (plik eksportu go nie niesie).
  const zMoich = projekt.rewersy?.find((r) => r.id === zrodlo.rewersId)?.zrodlo;
  return zMoich ? { ...paczka, rewers: { ...paczka.rewers, zrodlo: zMoich } } : paczka;
}

/** Dołącza kopię tyłu z paczki do projektu (z rolami czcionek) i przypisuje ją funkcją `przypisz`. */
export function dolaczTyl(
  p: import('../model/projekt').Projekt,
  d: import('../model/projekt').DaneZasobow,
  paczka: import('../dane/archiwum').PaczkaRewersu,
  przypisz: (
    p: import('../model/projekt').Projekt,
    rewersId: string,
  ) => import('../model/projekt').Projekt,
): { projekt: import('../model/projekt').Projekt; zasoby: import('../model/projekt').DaneZasobow } {
  const w = dodajRewersZPaczki(p, d, paczka);
  return {
    projekt: przypisz({ ...w.projekt, role: { ...paczka.role, ...w.projekt.role } }, w.rewersId),
    zasoby: w.dane,
  };
}

/**
 * Dodaje przykładowy szablon (`src/przyklady/`) do „Moich szablonów”. Dane karty przykładu stają się
 * danymi przykładowymi podglądu. Ten sam przykład dodany drugi raz wskazuje istniejący wpis
 * (deduplikacja po skrócie). Zwraca id wpisu.
 */
export async function dodajPrzykladDoMoichSzablonow(
  przyklad: import('../przyklady/typy').Przyklad,
  bazaUrl: string = import.meta.env.BASE_URL,
): Promise<string> {
  const { zapiszMiniatureWpisuSzablonu } = await import('./miniaturaRewersu');
  const szablon = {
    ...przyklad.szablon,
    przyklad: { ...przyklad.dane, ...przyklad.szablon.przyklad },
  };
  const dodany = await baza().dodajSzablonDoBiblioteki(szablon, {
    tytul: 'EB Garamond',
    tresc: 'EB Garamond',
  });
  const wpis = await baza().szablonBiblioteki(dodany.id);
  if (wpis && dodany.nowy) await zapiszMiniatureWpisuSzablonu(wpis, bazaUrl).catch(() => undefined);
  return dodany.id;
}

/** Tworzy jeden samodzielny szablon w „Moich szablonach”. */
export async function utworzSzablonWBibliotece(
  opcje: {
    nazwa: string;
    szer: number;
    wys: number;
    rodzaj: 'awers' | 'rewers';
    /** Układ startowy przodu (domyślnie pusta karta swobodna). */
    uklad?: UkladStartowy;
    /** Układ startowy tyłu (domyślnie pusta karta). */
    ukladTylu?: UkladTylu;
    /** Zaokrąglenie rogów w mm (domyślnie 3; „Rozmiar jak…” kopiuje je z przodu). */
    promien?: number;
  },
  bazaUrl: string = import.meta.env.BASE_URL,
): Promise<{ id: string; rodzaj: 'awers' | 'rewers'; nazwa: string }> {
  const [
    { nowyTyl },
    { DOMYSLNE_TLO_KARTY },
    { szablonZKreatora },
    { zapiszMiniatureWpisuSzablonu },
  ] = await Promise.all([
    import('../dane/rewers'),
    import('../model/szablon'),
    import('./szablon/nowySzablonUI'),
    import('./miniaturaRewersu'),
  ]);
  const role = { tytul: 'EB Garamond', tresc: 'EB Garamond' };
  const { rodzaj, szer, wys } = opcje;
  const nazwa =
    opcje.nazwa.trim() ||
    t(rodzaj === 'awers' ? 'nowySzablon.domyslnaNazwa' : 'nowySzablon.domyslnaNazwaTylu');
  const ustawienia = { nazwa, szer, wys, promien: opcje.promien ?? 3, tlo: DOMYSLNE_TLO_KARTY };
  const dodany =
    rodzaj === 'awers'
      ? await baza().dodajSzablonDoBiblioteki(
          szablonZKreatora({ ...ustawienia, uklad: opcje.uklad ?? 'swobodny' }),
          role,
          { bezDeduplikacji: true },
        )
      : await baza().dodajRewersDoBiblioteki(
          nowyTyl(
            'rewers',
            { ...ustawienia, uklad: opcje.ukladTylu ?? 'pusty' },
            t('kreator.grafikaTylu'),
          ),
          role,
          { bezDeduplikacji: true },
        );
  const wpis = await baza().szablonBiblioteki(dodany.id);
  if (wpis) await zapiszMiniatureWpisuSzablonu(wpis, bazaUrl).catch(() => undefined);
  return { id: dodany.id, rodzaj, nazwa: wpis?.nazwa ?? nazwa };
}

/**
 * Tworzy nowy projekt własnych kart z wybranych szablonów w „Moich szablonach” (Plan S, S3, sekcja 5.3).
 * Każdy wybrany szablon trafia do projektu jako kopia z `zrodlo: { id, hash }`.
 * Można nie wybrać żadnego szablonu (projekt zaczyna pusty). Projekt od razu trafia do bazy
 * (stan „✓ zapisano” w kroku Karty jest prawdziwy, przeładowanie go nie gubi). Zwraca id projektu.
 */
export async function nowyProjektZSzablonowBiblioteki(
  opcje: { nazwa: string; szablonIds: readonly string[]; tylId?: string },
  bazaUrl: string = import.meta.env.BASE_URL,
): Promise<string> {
  const [
    { dodajKopieRewersuDoProjektu, dodajKopieSzablonuDoProjektu },
    { PAKIET_WLASNY, pakietWlasny },
    { projektZPakietu },
  ] = await Promise.all([
    import('../dane/aktualizacjaSzablonu'),
    import('../dane/wlasneKarty'),
    import('../dane/pakiet'),
  ]);
  const nazwa = opcje.nazwa.trim() || t('nowyProjekt.nazwaDomyslna');
  const pustyPakiet = pakietWlasny([]);
  const bazowy = await projektZPakietu(
    pustyPakiet,
    (plik) => pobierz(`${bazaUrl}czcionki/${plik}`),
    pobierz,
  );
  let projekt: import('../model/projekt').Projekt = {
    ...bazowy.projekt,
    nazwa,
    pakiet: PAKIET_WLASNY,
    szablony: [],
    talie: [{ id: 'talia-1', nazwa, karty: [] }],
    arkusze: [
      {
        id: 'arkusz-1',
        nazwa,
        taliaId: 'talia-1',
        ustawienia: structuredClone(pustyPakiet.nowaKartka.ustawienia),
      },
    ],
  };

  for (const id of opcje.szablonIds) {
    const wpis = await baza().szablonBiblioteki(id);
    if (wpis?.rodzaj === 'awers') {
      projekt = dodajKopieSzablonuDoProjektu(projekt, wpis).projekt;
    }
  }

  const tyl = opcje.tylId ? await baza().szablonBiblioteki(opcje.tylId) : undefined;
  if (tyl?.rodzaj === 'rewers') {
    const kopia = dodajKopieRewersuDoProjektu(projekt, tyl);
    projekt = {
      ...kopia.projekt,
      talie: kopia.projekt.talie.map((talia) => ({ ...talia, rewersId: kopia.rewersId })),
    };
  }

  return zapiszNowyProjekt(projekt, bazowy.zasoby);
}
