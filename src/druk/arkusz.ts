import type { Mm } from '../model/jednostki';
import {
  pasujeDoSlotu as wymiarPasujeDoSlotu,
  wymiaryStrony,
  type Arkusz,
  SLOT_DOMYSLNY,
  polozenieKarty,
} from '../model/arkusz';
import {
  wymiaryKarty,
  type Karta,
  type StylTekstu,
  type Szablon,
  type Talia,
} from '../model/szablon';
import { MIN_DPI_DRUKARNI } from '../silnik/karta';
import { polaczGlify, type DefinicjaGlifu, type ElementSceny, type Scena } from '../silnik/scena';
import { odstepMiedzyKartamiDrukarni, rezerwaZnacznika } from './drukarnia';
import type { KontekstArkusza, OstrzezenieArkusza, WynikArkusza } from './arkuszTypy';
import { zbudujMieszane } from './arkuszMieszane';
import { zbudujPojedyncze } from './arkuszPojedyncze';
import { graniceCiecia } from './linieCiecia';
import { napis } from './napisyArkusza';
import { fabrykaScenKart } from './scenyArkusza';
import { planujSiatke, zbudujStronySiatki } from './siatkaArkusza';

/**
 * Arkusz „Druk w domu”: karty talii rozmieszczone na stronach, wspólne linie cięcia,
 * tytuł (poziomy lub pionowy), nagłówki grup z opisem i nożyczki. Wynik: jedna scena na stronę –
 * ta sama trafia do podglądu (SVG) i do PDF.
 *
 * Części: typy (`arkuszTypy.ts`), napisy (`napisyArkusza.ts`), sceny kart i skala szarości
 * (`scenyArkusza.ts`), linie cięcia i nożyczki (`linieCiecia.ts`), układ siatki slotów
 * (`siatkaArkusza.ts`), mieszane rozmiary (`arkuszMieszane.ts`) i pojedyncza karta drukarni
 * (`arkuszPojedyncze.ts`). Ten plik składa je w `zbudujArkusz` i eksportuje publiczne API.
 */

export type {
  KontekstArkusza,
  OstrzezenieArkusza,
  PozycjaKartyNaStronie,
  WynikArkusza,
  WynikMieszane,
} from './arkuszTypy';
export { kolejnoscKart, kolejnoscWidoczna } from './arkuszMieszane';
export { liniaCiecia, odcinkiCiecia } from './linieCiecia';
export {
  SUFIKS_SZARY,
  przesunScene,
  symboleWSzarosci,
  wSkaliSzarosci,
  zSzarymiObrazami,
} from './scenyArkusza';

/**
 * Slot kartki: z ustawień albo z szablonu pierwszej karty (tryb slotów – slot, mm – wymiar
 * karty), a bez kart – domyślny 63×88 mm.
 */
export function slotKartki(
  arkusz: Arkusz,
  talia: Talia | undefined,
  szablony: ReadonlyMap<string, Szablon>,
): { szerokosc: Mm; wysokosc: Mm } {
  if (arkusz.ustawienia.slot) return arkusz.ustawienia.slot;
  const s = (talia?.karty ?? []).map((k) => szablony.get(k.szablonId)).find(Boolean);
  if (!s) return { ...SLOT_DOMYSLNY };
  return s.rozmiar.tryb === 'sloty'
    ? s.rozmiar.slot
    : { szerokosc: s.rozmiar.szerokosc, wysokosc: s.rozmiar.wysokosc };
}

export function zbudujArkusz(arkusz: Arkusz, talia: Talia, ctx: KontekstArkusza): WynikArkusza {
  const u = arkusz.ustawienia;
  const strona = wymiaryStrony(u);
  const ostrzezenia: OstrzezenieArkusza[] = [];
  const szablon = (k: Karta) => ctx.szablony.get(k.szablonId);

  const slot = slotKartki(arkusz, talia, ctx.szablony);
  const dop = u.dopasowanie;
  const drukarnia = u.drukarnia?.wlaczony ? u.drukarnia : undefined;
  const pojedyncza = drukarnia?.uklad === 'pojedyncza';
  // Mieszane rozmiary i pojedyncza karta drukarni: każda karta ma swój wymiar, własny układ wyłączony.
  const mieszane = u.rozmiary === 'mieszane';
  const karty = talia.karty.filter((k) => {
    const s = szablon(k);
    if (!s) ostrzezenia.push({ kartaId: k.id, komunikat: 'brak-szablonu' });
    else if (mieszane || pojedyncza) return true;
    // Karta w mm zajmuje jeden slot (kartka ma slot = wymiar karty), karta w slotach – całe sloty
    // kartki; inny wymiar karty / slotu – ostrzeżenie.
    else if (!wymiarPasujeDoSlotu(s.rozmiar.tryb === 'mm' ? s.rozmiar : s.rozmiar.slot, slot, dop))
      ostrzezenia.push({ kartaId: k.id, komunikat: 'karta-inny-rozmiar' });
    return s !== undefined;
  });

  const opcjeKarty = drukarnia ? { spad: drukarnia.spad, minDpi: MIN_DPI_DRUKARNI } : undefined;
  const scenyKart = fabrykaScenKart(ctx, szablon, ostrzezenia, opcjeKarty);
  if (drukarnia && pojedyncza) {
    return zbudujPojedyncze({
      arkusz,
      karty,
      slot,
      ostrzezenia,
      scenyKart,
      drukarnia,
    });
  }

  // Tytuł.
  // Pusty tytuł („bez tytułu” w edytorze) – bez paska tytułu.
  // Własny układ: stała siatka od zadanego miejsca – bez tytułu, nagłówków grup i nożyczek.
  // Tryb drukarni: ignoruje własny układ (arkusze perforowane), przypięcia slotów i nożyczki.
  const uklad = mieszane || drukarnia ? undefined : u.uklad;
  const recznaSiatka = !drukarnia && !u.poczatekSiatki && (arkusz.przypiete?.length ?? 0) > 0;
  const granice = graniceCiecia(strona, ctx.kalibracja);
  const rezerwa = drukarnia ? rezerwaZnacznika(drukarnia.spad, drukarnia.znacznikiCiecia) : 0;
  const odstepDrukarni = drukarnia
    ? odstepMiedzyKartamiDrukarni(drukarnia.spad, drukarnia.znacznikiCiecia)
    : 0;
  let tytul =
    !uklad && u.tytul && u.tytul.tekst.trim()
      ? napis(u.tytul.tekst, u.tytul.styl, undefined, ctx.czcionki)
      : undefined;
  const margLewo = Math.max(u.marginesy.lewo, rezerwa);
  const margPrawo = Math.max(u.marginesy.prawo, rezerwa);
  const margGora = Math.max(u.marginesy.gora, rezerwa);
  const margDol = Math.max(u.marginesy.dol, rezerwa);
  const odstepTytulu = u.tytul ? Math.max(u.tytul.odstep, rezerwa) : 0;
  const obszar = {
    x: margLewo,
    y: margGora,
    szer: strona.szer - margLewo - margPrawo,
    wys: strona.wys - margGora - margDol,
  };
  if (u.tytul && tytul) {
    const pasTytulu = tytul.wys + odstepTytulu;
    if (u.tytul.polozenie === 'gora') {
      obszar.y = u.marginesy.gora + pasTytulu;
      obszar.wys = strona.wys - obszar.y - margDol;
    } else {
      obszar.x = u.marginesy.lewo + pasTytulu;
      obszar.szer = strona.szer - obszar.x - margPrawo;
    }
  }

  if (mieszane) {
    return zbudujMieszane({
      arkusz,
      talia,
      ctx,
      karty,
      szablon,
      slot,
      obszar,
      tytul,
      odstepTytulu,
      ostrzezenia,
      scenyKart,
      drukarnia,
      odstepDrukarni,
    });
  }

  const wejscie = {
    arkusz,
    talia,
    ctx,
    karty,
    szablon,
    slot,
    obszar,
    tytul,
    odstepTytulu,
    uklad,
    drukarnia,
    rezerwa,
    odstepDrukarni,
    margPrawo,
    margDol,
    strona,
    granice,
    recznaSiatka,
    ostrzezenia,
    scenyKart,
  };
  const plan = planujSiatke(wejscie);
  const { odstepKolumny, odstepRzedu, odstep, poczatek, rozmieszczenie, siatka, grupy } = plan;
  const { rzedySiatki, rozmiarTytulu } = plan;
  tytul = plan.tytul;
  const { strony, pozycjeKart, odcinkiStron, geometriaNaglowkow } = zbudujStronySiatki(
    wejscie,
    plan,
  );
  return {
    strony,
    pozycjeKart,
    rozmieszczenie,
    poczatekSiatki: poczatek,
    slot,
    odstepKolumny,
    odstepRzedu,
    odstep,
    naglowki: geometriaNaglowkow,
    siatka: {
      kolumny: Math.max(0, Math.floor(siatka.szer / slot.szerokosc + 1e-6)),
      rzedy: rzedySiatki,
      grupy: !!(grupy && u.grupy),
    },
    ...(tytul && u.tytul ? { tytul: { rozmiar: rozmiarTytulu, dlugosc: tytul.szer } } : {}),
    ostrzezenia,
    ...(drukarnia ? {} : { odcinkiCiecia: odcinkiStron }),
  };
}

/**
 * Wydruk testowy kartki: ta sama siatka co na kartce (z odstępami własnego układu), ale zamiast
 * kart same obrysy slotów z numerami i krzyżykami na środkach – do sprawdzenia, czy wydruk trafia
 * w perforację (z kalibracją przesunięcia jak zwykły PDF). Jedna strona.
 */
export function stronaTestowa(arkusz: Arkusz, talia: Talia, ctx: KontekstArkusza): Scena {
  // Prawdziwa talia: ten sam slot (z szablonu kart) i ten sam pas nagłówków co na kartce.
  const w = zbudujArkusz({ ...arkusz, liczbaStron: 1 }, talia, ctx);
  const { szer, wys } = w.strony[0]
    ? { szer: w.strony[0].szer, wys: w.strony[0].wys }
    : wymiaryStrony(arkusz.ustawienia);
  const elementy: ElementSceny[] = [];
  const glify: Record<string, DefinicjaGlifu>[] = [];
  const obrys = { kolor: '#000000', grubosc: 0.2 };
  const krzyzyk = { kolor: '#000000', grubosc: 0.15 };
  const styl: StylTekstu = { czcionka: 'tytul', rozmiar: 4, kolor: '#000000' };
  const s = w.slot;
  const pojedyncza =
    arkusz.ustawienia.drukarnia?.wlaczony && arkusz.ustawienia.drukarnia.uklad === 'pojedyncza';
  // Pola: cała siatka; przy grupach talii (kolumny przesunięte regionami) – miejsca kart strony 1.
  const pola = pojedyncza
    ? w.pozycjeKart
        .filter((c) => c.strona === 0)
        .map((c) => ({ x: c.x, y: c.y, szer: c.szer, wys: c.wys }))
    : w.mieszane
      ? // Mieszane rozmiary: obrysy kart pierwszej strony (karta zajmuje dokładnie swój wymiar).
        w.mieszane.karty
          .filter((c) => c.strona === 0)
          .map((c) => ({ x: c.x, y: c.y, szer: c.szer, wys: c.wys }))
      : w.siatka.grupy
        ? w.rozmieszczenie.karty
            .filter((c) => c.strona === 0)
            .map((c) => ({
              x:
                w.poczatekSiatki.x +
                c.xRegionu +
                w.odstepKolumny(0, c.kolumna) +
                c.kolumna * s.szerokosc,
              y: w.poczatekSiatki.y + c.rzad * s.wysokosc + w.odstepRzedu(c.rzad),
              szer: c.kolumny * s.szerokosc,
              wys: c.rzedy * s.wysokosc,
            }))
        : Array.from({ length: w.siatka.rzedy * w.siatka.kolumny }, (_, i) => {
            const k = i % w.siatka.kolumny;
            const r = Math.floor(i / w.siatka.kolumny);
            return {
              x: w.poczatekSiatki.x + w.odstepKolumny(0, k) + k * s.szerokosc,
              y: w.poczatekSiatki.y + r * s.wysokosc + w.odstepRzedu(r),
              szer: s.szerokosc,
              wys: s.wysokosc,
            };
          });
  // Obrysy wokół karty (nie slotu): rozmiar karty z pierwszego szablonu talii w trybie mm.
  const dop = arkusz.ustawienia.dopasowanie;
  const wzor = talia.karty
    .map((k) => ctx.szablony.get(k.szablonId))
    .find((x) => x?.rozmiar.tryb === 'mm');
  const rozmiarKarty =
    !w.mieszane && dop?.linie === 'karta' && wzor ? wymiaryKarty(wzor) : undefined;
  pola.forEach((slotPola, i) => {
    const p =
      rozmiarKarty &&
      slotPola.szer >= rozmiarKarty.szer - 1e-6 &&
      slotPola.wys >= rozmiarKarty.wys - 1e-6
        ? { ...polozenieKarty(slotPola, rozmiarKarty, dop), ...rozmiarKarty }
        : slotPola;
    elementy.push({ typ: 'prostokat', ...p, obrys });
    const cx = p.x + p.szer / 2;
    const cy = p.y + p.wys / 2;
    const d = Math.min(5, p.szer / 6, p.wys / 6);
    elementy.push({ typ: 'linia', x1: cx - d, y1: cy, x2: cx + d, y2: cy, obrys: krzyzyk });
    elementy.push({ typ: 'linia', x1: cx, y1: cy - d, x2: cx, y2: cy + d, obrys: krzyzyk });
    const nr = napis(String(i + 1), styl, undefined, ctx.czcionki);
    glify.push(nr.glify);
    elementy.push({ typ: 'grupa', x: p.x + 1.5, y: p.y + 1, elementy: nr.elementy });
  });
  return { szer, wys, elementy, glify: polaczGlify(...glify) };
}
