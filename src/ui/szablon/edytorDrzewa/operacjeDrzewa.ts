import {
  dostosujDoSwobodnego,
  duplikujWezel,
  nowyWezel,
  opakuj,
  rodzicWezla,
  usunWezly,
  wstawWezel,
  znajdzWezel,
  type RodzajNowego,
} from '../../../dane/szablon';
import { t } from '../../../i18n';
import { zaokraglij } from '../../../model/geometria';
import { czyKontener, wymiaryKarty, type Szablon, type Wezel } from '../../../model/szablon';
import type { ZakladkaPrawa, ZmianaSzablonu } from './typy';

/** Operacje na drzewie (bez własnego stanu) z paska, menu i skrótów: dodaj, usuń, duplikuj, przesuń, opakuj. */
export function useOperacjeDrzewa(w: {
  szablon: Szablon | undefined;
  jeden: Wezel | undefined;
  aktywne: string[];
  zmienSz: ZmianaSzablonu;
  bezDanych: boolean;
  zajeteKlucze: () => Iterable<string>;
  ustawZazn: React.Dispatch<React.SetStateAction<string[]>>;
  ustawPrawaZakladka: (z: ZakladkaPrawa) => void;
  fokusWDrzewie: (x: string) => void;
}) {
  const {
    szablon,
    jeden,
    aktywne,
    zmienSz,
    bezDanych,
    zajeteKlucze,
    ustawZazn,
    ustawPrawaZakladka,
    fokusWDrzewie,
  } = w;
  const cel = jeden ?? szablon?.korzen;
  const dodaj = (r: RodzajNowego, pozycjaMm?: { x: number; y: number }) => {
    if (!cel) return;
    let noweId = '';
    zmienSz((s) => {
      const wybrany = znajdzWezel(s, cel.id) ?? s.korzen;
      // Przy upuszczeniu bezpośrednio na kartę w układzie swobodnym wstawiamy do korzenia (chyba że zaznaczony jest kontener swobodny).
      const c =
        pozycjaMm &&
        s.korzen.typ === 'swobodny' &&
        !(czyKontener(wybrany) && wybrany.typ === 'swobodny')
          ? s.korzen
          : wybrany;
      const rodzic = czyKontener(c) ? c : rodzicWezla(s, c.id)?.rodzic;
      const w = nowyWezel(s, r, t(`wezel.${r}`), {
        wWierszu: rodzic?.typ === 'wiersz',
        ...(bezDanych ? { bezKlucza: true } : { zajete: zajeteKlucze() }),
      });
      // W kontenerze swobodnym element dostaje położenie i rozmiar w mm (z pozycją upuszczenia, jeśli podano).
      let nowy = rodzic?.typ === 'swobodny' ? dostosujDoSwobodnego(w) : w;
      if (pozycjaMm && rodzic?.typ === 'swobodny') {
        const { szer: kSzer, wys: kWys } = wymiaryKarty(s);
        const szerElem =
          nowy.szerokosc && typeof nowy.szerokosc === 'object' && 'mm' in nowy.szerokosc
            ? nowy.szerokosc.mm
            : 20;
        const wysElem =
          nowy.wysokosc && typeof nowy.wysokosc === 'object' && 'mm' in nowy.wysokosc
            ? nowy.wysokosc.mm
            : 10;
        const nx = zaokraglij(
          Math.max(0, Math.min(kSzer - szerElem, pozycjaMm.x - szerElem / 2)),
          1,
        );
        const ny = zaokraglij(Math.max(0, Math.min(kWys - wysElem, pozycjaMm.y - wysElem / 2)), 1);
        nowy = { ...nowy, pozycja: { ...(nowy.pozycja ?? {}), x: nx, y: ny } };
      }
      noweId = nowy.id;
      return wstawWezel(s, c.id, nowy);
    });
    if (noweId) {
      ustawZazn([noweId]);
      ustawPrawaZakladka('element');
    }
  };
  const usun = () => {
    if (!szablon) return;
    const ids = aktywne.filter((x) => x !== szablon.korzen.id);
    if (ids.length === 0) return;
    // Fokus po usunięciu: sąsiad albo rodzic pierwszego usuwanego.
    const r = rodzicWezla(szablon, ids[0]!);
    const nastepny =
      r?.rodzic.dzieci.find((d, i) => i > r.indeks && !ids.includes(d.id)) ??
      [...(r?.rodzic.dzieci ?? [])]
        .reverse()
        .find((d, i, arr) => arr.length - 1 - i < r!.indeks && !ids.includes(d.id)) ??
      r?.rodzic;
    zmienSz((s) => usunWezly(s, ids));
    ustawZazn(nastepny ? [nastepny.id] : []);
    if (nastepny) fokusWDrzewie(nastepny.id);
  };
  const duplikuj = () => {
    if (!szablon || !jeden || jeden.id === szablon.korzen.id) return;
    let noweId = '';
    zmienSz((s) => {
      const d = duplikujWezel(s, jeden.id, t('szablon.kopia'), zajeteKlucze());
      noweId = d.id;
      return d.szablon;
    });
    if (noweId) ustawZazn([noweId]);
  };
  const ruch = (f: (s: Szablon, x: string) => Szablon) => {
    if (!jeden) return;
    zmienSz((s) => f(s, jeden.id));
    fokusWDrzewie(jeden.id);
  };
  const opakujW = (typ: 'wiersz' | 'kolumna' | 'warstwy') => {
    if (aktywne.length === 0) return;
    let noweId = '';
    zmienSz((s) => {
      const o = opakuj(s, aktywne, typ, t(`wezel.${typ}`));
      noweId = o.id;
      return o.szablon;
    });
    if (noweId) ustawZazn([noweId]);
  };
  return { dodaj, usun, duplikuj, ruch, opakujW };
}
