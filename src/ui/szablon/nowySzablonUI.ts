import { nowySzablon, type NazwyStartowe, type UkladStartowy } from '../../dane/szablon';
import { t } from '../../i18n';
import type { Mm } from '../../model/jednostki';
import type { Szablon } from '../../model/szablon';

/** Ustawienia nowego szablonu przodu (okno „Nowy szablon”). */
export interface UstawieniaNowegoSzablonu {
  nazwa: string;
  szer: Mm;
  wys: Mm;
  promien: Mm;
  tlo: string;
  uklad: UkladStartowy;
}

/** Nazwy elementów neutralnych układów startowych (z i18n). */
export const nazwyStartowe = (): NazwyStartowe => ({
  karta: t('wezel.karta'),
  tytul: t('start.uklad.tytul'),
  opis: t('start.uklad.opis'),
  siatka: t('start.uklad.siatka'),
  wiersz: t('wezel.wiersz'),
  pole: (n) => t('start.uklad.pole', { n }),
  stopka: t('start.uklad.stopka'),
  stopkaLewa: t('start.uklad.stopkaLewa'),
  stopkaPrawa: t('start.uklad.stopkaPrawa'),
});

/** Szablon z ustawień okna „Nowy szablon” (id unikalne nadaje dodawanie szablonu do biblioteki). */
export function szablonZKreatora(u: UstawieniaNowegoSzablonu): Szablon {
  return nowySzablon('szablon', u, nazwyStartowe());
}
