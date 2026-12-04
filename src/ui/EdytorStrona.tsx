import { useEffect } from 'react';
import { dekodujCzescTrasy } from './useTrasa';
import { czyProjektWlasny } from '../dane/wlasneKarty';
import { t } from '../i18n';
import { EdytorKartki } from './kartka/EdytorKartki';
import { EkranKart } from './karty/EkranKart';
import { EdytorKarty } from './szablon/EdytorKarty';
import { useProjekt } from './useProjekt';

/**
 * Strona projektu: edytor kart (domyślnie), widok kart UI2 (`karty`), widok drukowania (`drukuj`),
 * edytor własnego szablonu kartki Mausrittera (`szablon/<id>`) albo jej tyłu (`rewers/<id>`). Projekt wczytany raz – przejścia nie przeładowują.
 */
export function EdytorStrona({ id, podtrasa = '' }: { id: string; podtrasa?: string }) {
  const czyEdytorKart =
    !podtrasa ||
    podtrasa === 'start' ||
    podtrasa === 'karty' ||
    podtrasa === 'karty/problemy' ||
    podtrasa === 'drukuj' ||
    podtrasa.startsWith('drukuj/') ||
    podtrasa.startsWith('kartka/');
  // Zapis ręczny (przycisk „Zapisz”, Ctrl+S) w Edytorze kart oraz Edytorze szablonu i rewersu.
  const zapisReczny =
    czyEdytorKart || podtrasa.startsWith('szablon/') || podtrasa.startsWith('rewers/');
  const stan = useProjekt(id, { autozapis: !zapisReczny });
  if (stan.stan === 'wczytywanie') return <p className="tresc">{t('projekty.wczytywanie')}</p>;
  if (stan.stan === 'blad')
    return (
      <section className="tresc">
        <h1>{t('projekt.bladTytul')}</h1>
        <p role="alert" className="uwaga">
          {stan.komunikat}
        </p>
        <a href="#/">{t('projekt.wrocDoListy')}</a>
      </section>
    );
  const sciezka = `#/projekt/${encodeURIComponent(id)}`;
  const zGry = !czyProjektWlasny(stan.projekt);

  const zawartosc = (() => {
    // A3: edytory szablonu i tyłu w projekcie zostały tylko dla projektów gry (Mausritter: własna kartka
    // `Arkusz.wlasnySzablonId` i jej tył). Dawny projekt samego tyłu edytuje tył w „Moich szablonach”
    // (link „Edytuj tył” w kroku Karty). Pozostałe adresy prowadzą do kroku Karty.
    const rewersDop = /^rewers\/(.+)$/.exec(podtrasa)?.[1];
    if (rewersDop && zGry) {
      const rewersId = dekodujCzescTrasy(rewersDop);
      return <EdytorKarty key={`tyl:${rewersId}`} edycja={stan} strona="tyl" id={rewersId} />;
    }
    const identyfikator = /^szablon\/(.+)$/.exec(podtrasa)?.[1];
    const szablon = identyfikator && dekodujCzescTrasy(identyfikator);
    if (szablon && zGry) {
      if (stan.projekt.arkusze.some((a) => a.wlasnySzablonId === szablon))
        return <EdytorKarty key={`przod:${szablon}`} edycja={stan} strona="przod" id={szablon} />;
      // Projekt gry (np. Mausritter): szablony z pakietu nie są edytowane w edytorze od zera.
      return (
        <section className="tresc">
          <p role="alert" className="uwaga">
            {t('szablon.tylkoWlasne')}
          </p>
          <a href={sciezka}>{t('szablon.wrocDoKartek')}</a>
        </section>
      );
    }
    if (rewersDop || szablon || podtrasa === 'nowy-szablon')
      return <Przekierowanie adres={zGry ? sciezka : `${sciezka}/karty`} />;
    if (podtrasa === 'karty') return <EkranKart edycja={stan} />;
    if (podtrasa === 'karty/problemy')
      return zGry ? (
        <Przekierowanie adres={sciezka} />
      ) : (
        <EkranKart edycja={stan} tylkoProblemyNaStart />
      );
    if (podtrasa === 'drukuj') return <EdytorKartki edycja={stan} tryb="drukuj" />;
    const drukujKartka = /^drukuj\/(.+)$/.exec(podtrasa)?.[1];
    if (drukujKartka)
      return (
        <EdytorKartki edycja={stan} tryb="drukuj" pokazKartke={dekodujCzescTrasy(drukujKartka)} />
      );
    // A3: dawny Edytor kart (kartka ze slotami) tylko dla projektów gry (Mausritter).
    if (!zGry) return <Przekierowanie adres={`${sciezka}/karty`} />;
    const kartka = /^kartka\/(.+)$/.exec(podtrasa)?.[1];
    return (
      <EdytorKartki
        edycja={stan}
        tryb="edycja"
        {...(podtrasa === 'start' ? { pokazWyborStartu: true } : {})}
        {...(kartka ? { pokazKartke: dekodujCzescTrasy(kartka) } : {})}
      />
    );
  })();

  return zawartosc;
}

/** Przekierowanie (bez wpisu w historii) z adresu usuniętego ekranu. */
function Przekierowanie({ adres }: { adres: string }) {
  useEffect(() => {
    window.location.replace(adres);
  }, [adres]);
  return null;
}
