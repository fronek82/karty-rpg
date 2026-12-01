import type { Mm } from '../model/jednostki';
import { type Arkusz, type UstawieniaDrukarni } from '../model/arkusz';
import { type Karta } from '../model/szablon';
import { type Scena, symboleSceny } from '../silnik/scena';
import { rozmiarStronyPojedynczejKarty, zbudujStronePojedynczejKarty } from './drukarnia';
import { egzemplarze } from './rozmieszczanie';
import type { OstrzezenieArkusza, PozycjaKartyNaStronie, WynikArkusza } from './arkuszTypy';
import { symboleWSzarosci, wSkaliSzarosci, type ScenyKart } from './scenyArkusza';

/**
 * Tryb drukarni – jedna karta na stronę. Rozmiar każdej strony wynika dokładnie z formatu netto
 * karty powiększonego o spad i (gdy włączone) miejsce na znaczniki cięcia.
 */
export function zbudujPojedyncze(w: {
  arkusz: Arkusz;
  karty: Karta[];
  slot: { szerokosc: Mm; wysokosc: Mm };
  ostrzezenia: OstrzezenieArkusza[];
  scenyKart: ScenyKart;
  drukarnia: UstawieniaDrukarni;
}): WynikArkusza {
  const { arkusz, karty, slot, ostrzezenia, scenyKart, drukarnia } = w;
  const u = arkusz.ustawienia;
  const lista = egzemplarze(karty, () => ({ kolumny: 1, rzedy: 1 }), scenyKart.liczba);
  const strony: Scena[] = [];
  const pozycjeKart: PozycjaKartyNaStronie[] = [];
  if (lista.length === 0) {
    const pusta = rozmiarStronyPojedynczejKarty(
      { szer: slot.szerokosc, wys: slot.wysokosc },
      drukarnia.spad,
      drukarnia.znacznikiCiecia,
    );
    strony.push({ szer: pusta.szer, wys: pusta.wys, elementy: [], glify: {} });
  } else {
    lista.forEach((e, n) => {
      const s = scenyKart.scena(e.karta, e.numer);
      const cel = rozmiarStronyPojedynczejKarty(
        { szer: s.szer, wys: s.wys },
        drukarnia.spad,
        drukarnia.znacznikiCiecia,
      );
      const gotowa = zbudujStronePojedynczejKarty(s, {
        spad: drukarnia.spad,
        znacznikiCiecia: drukarnia.znacznikiCiecia,
      });
      pozycjeKart.push({
        strona: n,
        karta: e.karta,
        numer: e.numer,
        ...(e.czesc !== undefined ? { czesc: e.czesc } : {}),
        x: cel.x,
        y: cel.y,
        szer: s.szer,
        wys: s.wys,
        obrot: 0,
      });
      strony.push({
        szer: gotowa.szer,
        wys: gotowa.wys,
        elementy: u.czarnoBialy ? wSkaliSzarosci(gotowa.elementy) : gotowa.elementy,
        glify: gotowa.glify,
        ...symboleSceny(u.czarnoBialy ? symboleWSzarosci(gotowa.symbole) : gotowa.symbole),
      });
    });
  }
  const pierwszy = rozmiarStronyPojedynczejKarty(
    { szer: slot.szerokosc, wys: slot.wysokosc },
    drukarnia.spad,
    drukarnia.znacznikiCiecia,
  );
  return {
    strony,
    pozycjeKart,
    rozmieszczenie: { karty: [], regiony: [], liczbaStron: strony.length, ostrzezenia: [] },
    poczatekSiatki: { x: pierwszy.x, y: pierwszy.y },
    slot,
    siatka: { kolumny: 1, rzedy: 1, grupy: false },
    odstepKolumny: () => 0,
    odstepRzedu: () => 0,
    odstep: { x: 0, y: 0 },
    naglowki: [],
    ostrzezenia,
  };
}
