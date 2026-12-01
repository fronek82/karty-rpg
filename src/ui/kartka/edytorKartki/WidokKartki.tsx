import { useEffect, useState } from 'react';
import { rewersKarty } from '../../../dane/rewers';
import { type KartaNaKartce, type Polozenie } from '../../../dane/kartka';
import { nazwaKarty } from '../../../dane/szablon';
import { odbijProstokat, osOdwracania } from '../../../druk/dwustronny';
import { t, tn } from '../../../i18n';
import { type PrzypisanieRewersu, type Rewers, type Szablon } from '../../../model/szablon';
import type { TypKarty } from '../../../pakiety/typy';
import { stylMm, stylProstokata } from '../geometria';
import { MenuRewersu } from '../MenuRewersu';
import { MenuTypu } from '../MenuTypu';
import { nazwaWariantu } from '../../nazwyPakietu';
import { type Gest, type Kartka, type Zaznaczenie } from './wspolne';

/** Jedna kartka: jej strony (SVG z silnika) z warstwą slotów, kart, nagłówków i podglądów. */
export function WidokKartki({
  podgladDruku = false,
  pokazStron = 'oba',
  mausritter = false,
  upuscTypNaSlot,
  tylkoRewers = false,
  bezRewersow = false,
  onWybierzKartke,
  szablony,
  k,
  wiele,
  karty,
  liczbaStron,
  zazn,
  gest,
  menu,
  typy,
  dodatkoweAwersy,
  dodajZInnegoProjektu,
  rewersyLokalne,
  wybierzRewersKarty,
  blokada,
  uwaga,
  przesun,
  dodaj,
  zamknijMenu,
  poczatekGestu,
  duplikuj,
  usun,
  rozmiar,
  dodajStrone,
  usunStrone,
  otworzMenu,
  wybierzKarte,
  wybierzNaglowek,
}: {
  podgladDruku?: boolean;
  pokazStron?: 'przody' | 'tyly' | 'oba';
  mausritter?: boolean;
  upuscTypNaSlot?: (typId: string, cel: Polozenie) => void;
  tylkoRewers?: boolean;
  /** Gra z kartami jednostronnymi – bez warstwy rewersów na kartce. */
  bezRewersow?: boolean;
  onWybierzKartke?: () => void;
  szablony: ReadonlyMap<string, Szablon> | undefined;
  otworzMenu: (p: Polozenie) => void;
  wybierzNaglowek: (id: string) => void;
  wybierzKarte: (id: string, shift: boolean) => void;
  k: Kartka;
  wiele: boolean;
  karty: KartaNaKartce[];
  liczbaStron: number;
  zazn: Zaznaczenie;
  gest: Gest | undefined;
  menu: Polozenie | undefined;
  typy: TypKarty[];
  dodatkoweAwersy: { klucz: string; etykieta: string }[];
  dodajZInnegoProjektu: (klucz: string) => void;
  rewersyLokalne: readonly Rewers[];
  wybierzRewersKarty: (kartaId: string, rewersId: PrzypisanieRewersu | undefined) => void;
  /** Powód, dla którego typu nie można dodać w tym slocie (undefined – można). */
  blokada: (typ: TypKarty) => string | undefined;
  /** Ostrzeżenie przy typie, który nadal można dodać (mieszane: nie zmieści się w tym miejscu). */
  uwaga: (typ: TypKarty) => string | undefined;
  /** Mieszane: przesunięcie zaznaczonych kart o jedno miejsce w kolejności. */
  przesun: (kierunek: -1 | 1) => void;
  dodaj: (typ: TypKarty, wariant: number) => void;
  zamknijMenu: () => void;
  poczatekGestu: (e: React.PointerEvent, k: Kartka, strona: number) => void;
  duplikuj: () => void;
  usun: () => void;
  /** Następny mieszczący się rozmiar zaznaczonej karty (gdy typ ma kilka rozmiarów). */
  rozmiar?: { etykieta: string; zmien: () => void };
  dodajStrone: () => void;
  usunStrone: (s: number) => void;
}) {
  const g = k.geometria;
  const id = k.arkusz.id;
  const mieszane = k.wynik?.mieszane;
  const zaznaczone =
    zazn?.rodzaj === 'karty' && zazn.arkuszId === id ? new Set(zazn.ids) : new Set<string>();
  const gestTu = gest && gest.arkuszId === id ? gest : undefined;
  const [kursor, ustawKursor] = useState<Record<number, string>>({});
  const [menuRewersu, ustawMenuRewersu] = useState<{
    strona: number;
    kartaId: string;
    maNadpisanie: boolean;
    styl: React.CSSProperties;
  }>();
  useEffect(() => {
    if (!menuRewersu) return;
    const zamknij = () => ustawMenuRewersu(undefined);
    window.addEventListener('pointerdown', zamknij);
    return () => window.removeEventListener('pointerdown', zamknij);
  }, [menuRewersu]);
  const pierwsza = karty
    .filter((x) => zaznaczone.has(x.karta.id))
    .sort((a, b) => a.strona - b.strona || a.rzad - b.rzad || a.kolumna - b.kolumna)[0];

  if (k.blad) {
    return (
      <p role="alert" className="uwaga">
        {t('kartka.bladUkladu', { szczegoly: k.blad })}
      </p>
    );
  }
  return (
    <section
      className="kartka"
      data-kartka={k.arkusz.id}
      aria-label={k.arkusz.nazwa}
      onClick={onWybierzKartke}
    >
      {wiele && <h2 className="tytul-kartki">{k.arkusz.nazwa}</h2>}
      {Array.from({ length: Math.max(liczbaStron, k.svg.length) }, (_, s) => {
        const naStronie = karty.filter((x) => x.strona === s);
        const kontynuacje =
          k.wynik?.rozmieszczenie.karty.filter((x) => x.strona === s && x.czesc) ?? [];
        const zajete = new Set<string>();
        for (const c of [...naStronie, ...kontynuacje])
          for (let i = 0; i < c.kolumny; i++)
            for (let j = 0; j < c.rzedy; j++) zajete.add(`${c.kolumna + i},${c.rzad + j}`);
        const pusta = !mieszane && naStronie.length === 0 && kontynuacje.length === 0;
        const kartyMieszane = mieszane?.karty.filter((c) => c.strona === s) ?? [];
        const polePol = mieszane ? mieszane.obszar.szer * mieszane.obszar.wys : 0;
        const zajetePole = kartyMieszane.reduce((suma, c) => suma + c.szer * c.wys, 0);
        // Jeden przystanek Tab na stronę (pierwszy wolny slot albo ostatnio odwiedzony),
        // pozostałe sloty osiągalne strzałkami.
        let przystanek = kursor[s];
        if (!przystanek || zajete.has(przystanek)) {
          przystanek = undefined;
          for (let r = 0; r < (g?.siatka.rzedy ?? 0) && !przystanek; r++)
            for (let c = 0; c < (g?.siatka.kolumny ?? 0) && !przystanek; c++)
              if (!zajete.has(`${c},${r}`)) przystanek = `${c},${r}`;
        }
        const ruchSlotu = (e: React.KeyboardEvent, c: number, r: number) => {
          const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
            e.key
          ];
          if (!d || !g) return;
          e.preventDefault();
          for (let x = c + d[0]!, y = r + d[1]!; ; x += d[0]!, y += d[1]!) {
            if (x < 0 || y < 0 || x >= g.siatka.kolumny || y >= g.siatka.rzedy) return;
            if (zajete.has(`${x},${y}`)) continue;
            ustawKursor((k) => ({ ...k, [s]: `${x},${y}` }));
            (
              e.currentTarget.parentElement?.querySelector(
                `[data-slot="${x},${y}"]`,
              ) as HTMLElement | null
            )?.focus();
            return;
          }
        };
        const maRewersy = !!k.svgRewersow;
        const drukarniaAktywna = !!k.arkusz.ustawienia.drukarnia?.wlaczony;
        const scenaStrony = k.wynik?.strony[s];
        const szerStrony = scenaStrony?.szer ?? g?.szer;
        const wysStrony = scenaStrony?.wys ?? g?.wys;
        const wymiaryStronyCss =
          szerStrony && wysStrony ? { aspectRatio: `${szerStrony} / ${wysStrony}` } : undefined;
        const pozycjeDrukarni = drukarniaAktywna
          ? (k.wynik?.pozycjeKart.filter((p) => p.strona === s) ?? [])
          : [];
        const stronaPrzodu = (
          <div className="strona-kartki" data-arkusz={id} data-strona={s} style={wymiaryStronyCss}>
            <div className="svg-opakowanie" dangerouslySetInnerHTML={{ __html: k.svg[s] ?? '' }} />
            {g && !drukarniaAktywna && (k.arkusz.ustawienia.marginesBezpieczenstwa ?? 0) > 0 && (
              // Strefa przycięcia (np. punkt foto) – tylko w edytorze, nie w druku.
              <div className="strefa-bezpieczenstwa" aria-hidden="true">
                <div
                  style={stylMm(
                    g,
                    k.arkusz.ustawienia.marginesBezpieczenstwa!,
                    k.arkusz.ustawienia.marginesBezpieczenstwa!,
                    Math.max(0, g.szer - 2 * k.arkusz.ustawienia.marginesBezpieczenstwa!),
                    Math.max(0, g.wys - 2 * k.arkusz.ustawienia.marginesBezpieczenstwa!),
                  )}
                />
              </div>
            )}
            {!podgladDruku && drukarniaAktywna && szerStrony && wysStrony && (
              <div className="warstwa">
                {pozycjeDrukarni.map((p) => {
                  const nazwa =
                    nazwaKarty(p.karta.dane, szablony?.get(p.karta.szablonId)) ||
                    t('karta.bezNazwy');
                  return (
                    <button
                      key={`${p.karta.id}#${p.numer}`}
                      type="button"
                      className={`karta-na-kartce${zaznaczone.has(p.karta.id) ? ' zaznaczona' : ''}`}
                      data-karta={p.karta.id}
                      style={{
                        left: `${(p.x / szerStrony) * 100}%`,
                        top: `${(p.y / wysStrony) * 100}%`,
                        width: `${(p.szer / szerStrony) * 100}%`,
                        height: `${(p.wys / wysStrony) * 100}%`,
                      }}
                      aria-pressed={zaznaczone.has(p.karta.id)}
                      onClick={(e) => wybierzKarte(p.karta.id, e.shiftKey)}
                      aria-label={t('mieszane.kartaEtykieta', {
                        nazwa: p.czesc
                          ? `${nazwa} – ${t('kartka.ciagDalszy')} ${p.czesc + 1}`
                          : nazwa,
                        strona: s + 1,
                        szer: Math.round(p.szer),
                        wys: Math.round(p.wys),
                      })}
                    />
                  );
                })}
              </div>
            )}
            {/* Mieszane rozmiary: także w Druku – tam tylko kolejność kart (przeciąganie,
                „Wcześniej” / „Później”), bez wolnych miejsc, duplikowania i usuwania. */}
            {g && !drukarniaAktywna && mieszane && (
              <div className="warstwa" onPointerDown={(e) => poczatekGestu(e, k, s)}>
                {mieszane.wolne.map((w, i) =>
                  podgladDruku || w.strona !== s ? null : (
                    <button
                      key={`wolne-${i}`}
                      type="button"
                      className={`wolne-miejsce${menu && menu.strona === s && menu.kolumna === i ? ' aktywny' : ''}`}
                      data-wolne={i}
                      style={stylMm(g, w.x, w.y, w.szer, w.wys)}
                      aria-label={t('mieszane.wolneEtykieta', {
                        szer: Math.round(w.szer),
                        wys: Math.round(w.wys),
                        strona: s + 1,
                      })}
                      onClick={() => otworzMenu({ strona: s, kolumna: i, rzad: 0 })}
                    >
                      {t('mieszane.wolne', { szer: Math.round(w.szer), wys: Math.round(w.wys) })}
                    </button>
                  ),
                )}
                {kartyMieszane.map((c) => {
                  const podnoszona =
                    gestTu?.rodzaj === 'kolejnosc' && gestTu.ruch && gestTu.ids.includes(c.kartaId);
                  const nazwa =
                    nazwaKarty(c.karta.dane, szablony?.get(c.karta.szablonId)) ||
                    t('karta.bezNazwy');
                  return (
                    <button
                      key={c.klucz}
                      type="button"
                      className={`karta-na-kartce${zaznaczone.has(c.kartaId) ? ' zaznaczona' : ''}${podnoszona ? ' podnoszona' : ''}`}
                      data-karta={c.kartaId}
                      style={stylMm(g, c.x, c.y, c.szer, c.wys)}
                      aria-pressed={zaznaczone.has(c.kartaId)}
                      onClick={(e) => e.detail === 0 && wybierzKarte(c.kartaId, e.shiftKey)}
                      aria-label={t('mieszane.kartaEtykieta', {
                        nazwa: c.czesc
                          ? `${nazwa} – ${t('kartka.ciagDalszy')} ${c.czesc + 1}`
                          : nazwa,
                        strona: s + 1,
                        szer: Math.round(c.szer),
                        wys: Math.round(c.wys),
                      })}
                    />
                  );
                })}
                {gestTu?.rodzaj === 'kolejnosc' &&
                  gestTu.ruch &&
                  gestTu.cel &&
                  gestTu.cel.strona === s && (
                    <div
                      className="wskaznik-wstawienia"
                      data-testid="wskaznik-wstawienia"
                      style={stylMm(g, gestTu.cel.x - 0.75, gestTu.cel.y, 1.5, gestTu.cel.wys)}
                    />
                  )}
                {!gestTu &&
                  (() => {
                    const c = kartyMieszane.find((x) => zaznaczone.has(x.kartaId));
                    if (!c) return null;
                    const p = stylMm(g, c.x, c.y, c.szer, c.wys);
                    return (
                      <div
                        className="pasek-karty"
                        style={{ left: p.left, top: p.top, width: 'auto', height: 'auto' }}
                      >
                        <button type="button" onClick={() => przesun(-1)}>
                          ◀ {t('mieszane.wczesniej')}
                        </button>
                        <button type="button" onClick={() => przesun(1)}>
                          {t('mieszane.pozniej')} ▶
                        </button>
                        {!podgladDruku && (
                          <>
                            <button type="button" onClick={duplikuj}>
                              {t('kartka.duplikuj')}
                            </button>
                            <button type="button" className="niebezpieczny" onClick={usun}>
                              {t('kartka.usun')}
                            </button>
                          </>
                        )}
                      </div>
                    );
                  })()}
                {!podgladDruku &&
                  menu &&
                  menu.strona === s &&
                  (() => {
                    const w = mieszane.wolne[menu.kolumna];
                    if (!w) return null;
                    const poPrawej = w.x + w.szer < g.szer * 0.6;
                    const p = stylMm(g, w.x, w.y, w.szer, w.wys);
                    return (
                      <MenuTypu
                        typy={typy}
                        dodatkowe={dodatkoweAwersy}
                        dodatkoweNaglowek={t('kartka.awersyInneProjekty')}
                        wybierzDodatkowe={dodajZInnegoProjektu}
                        tytul={t('mieszane.dodajTutaj', {
                          szer: Math.round(w.szer),
                          wys: Math.round(w.wys),
                        })}
                        stopka={t('mieszane.menuOpis')}
                        styl={
                          poPrawej
                            ? { left: `${((w.x + w.szer) / g.szer) * 100}%`, top: p.top }
                            : { right: `${100 - (w.x / g.szer) * 100}%`, top: p.top }
                        }
                        blokada={blokada}
                        uwaga={uwaga}
                        wybierz={dodaj}
                        zamknij={zamknijMenu}
                      />
                    );
                  })()}
              </div>
            )}
            {!podgladDruku && g && !drukarniaAktywna && !mieszane && (
              <div className="warstwa" onPointerDown={(e) => poczatekGestu(e, k, s)}>
                {Array.from({ length: g.siatka.rzedy }, (_, r) =>
                  Array.from({ length: g.siatka.kolumny }, (_, c) =>
                    zajete.has(`${c},${r}`) ? null : (
                      <button
                        key={`${c},${r}`}
                        type="button"
                        className={`slot${menu && menu.strona === s && menu.kolumna === c && menu.rzad === r ? ' aktywny' : ''}`}
                        data-slot={`${c},${r}`}
                        tabIndex={przystanek === `${c},${r}` ? 0 : -1}
                        onKeyDown={(e) => ruchSlotu(e, c, r)}
                        onFocus={() =>
                          kursor[s] !== `${c},${r}` &&
                          ustawKursor((k) => ({ ...k, [s]: `${c},${r}` }))
                        }
                        style={stylProstokata(g, s, c, r)}
                        aria-label={t('kartka.pustySlot', {
                          strona: s + 1,
                          kolumna: c + 1,
                          rzad: r + 1,
                        })}
                        onClick={(e) =>
                          e.detail === 0 && otworzMenu({ strona: s, kolumna: c, rzad: r })
                        }
                        onDragOver={
                          upuscTypNaSlot
                            ? (e) => {
                                e.preventDefault();
                                e.dataTransfer.dropEffect = 'copy';
                              }
                            : undefined
                        }
                        onDrop={
                          upuscTypNaSlot
                            ? (e) => {
                                e.preventDefault();
                                const typId = (
                                  e.dataTransfer.getData('application/x-karty-typ') ||
                                  e.dataTransfer.getData('text/plain') ||
                                  ''
                                ).trim();
                                if (typId)
                                  upuscTypNaSlot(typId, { strona: s, kolumna: c, rzad: r });
                              }
                            : undefined
                        }
                      />
                    ),
                  ),
                )}
                {(k.wynik?.naglowki ?? [])
                  .filter((h) => h.strona === s)
                  .map((h) => {
                    const n = k.arkusz.naglowki?.find((x) => x.id === h.id);
                    return (
                      <button
                        key={h.id}
                        type="button"
                        className={`naglowek-grupy${zazn?.rodzaj === 'naglowek' && zazn.id === h.id ? ' zaznaczony' : ''}`}
                        data-naglowek={h.id}
                        aria-pressed={
                          zazn?.rodzaj === 'naglowek' && zazn.arkuszId === id && zazn.id === h.id
                        }
                        onClick={(e) => e.detail === 0 && wybierzNaglowek(h.id)}
                        style={stylMm(g, h.x, h.y, h.szer, h.wys)}
                        aria-label={t('kartka.naglowekEtykieta', { tekst: n?.naglowek ?? '' })}
                      />
                    );
                  })}
                {kontynuacje.map((c) => (
                  <button
                    key={`ciag-${c.karta.id}#${c.numer}`}
                    type="button"
                    className={`karta-na-kartce${zaznaczone.has(c.karta.id) ? ' zaznaczona' : ''}`}
                    data-kontynuacja={c.karta.id}
                    style={stylProstokata(g, s, c.kolumna, c.rzad, c.kolumny, c.rzedy)}
                    aria-pressed={zaznaczone.has(c.karta.id)}
                    aria-label={`${nazwaKarty(c.karta.dane, szablony?.get(c.karta.szablonId)) || t('karta.bezNazwy')} – ${t('kartka.ciagDalszy')} ${(c.czesc ?? 0) + 1}`}
                    onClick={(e) => wybierzKarte(c.karta.id, e.shiftKey)}
                  />
                ))}
                {naStronie.map((c) => {
                  const podnoszona =
                    gestTu?.rodzaj === 'karty' && gestTu.ruch && gestTu.ids.includes(c.karta.id);
                  const sz = szablony?.get(c.karta.szablonId);
                  const nazwa = nazwaKarty(c.karta.dane, sz);
                  const pusteDane = Object.values(c.karta.dane).every((v) => !v.trim());
                  const etykietaTypu = (() => {
                    if (!mausritter || nazwa || !pusteDane) return undefined;
                    for (const typ of typy) {
                      const w = typ.warianty.find((x) => x.szablonId === c.karta.szablonId);
                      if (w) return nazwaWariantu(w);
                    }
                    return sz?.nazwa;
                  })();
                  return (
                    <button
                      key={c.karta.id}
                      type="button"
                      className={`karta-na-kartce${zaznaczone.has(c.karta.id) ? ' zaznaczona' : ''}${podnoszona ? ' podnoszona' : ''}`}
                      data-karta={c.karta.id}
                      style={stylProstokata(g, s, c.kolumna, c.rzad, c.kolumny, c.rzedy)}
                      aria-pressed={zaznaczone.has(c.karta.id)}
                      onClick={(e) => e.detail === 0 && wybierzKarte(c.karta.id, e.shiftKey)}
                      aria-label={t('kartka.kartaEtykieta', {
                        nazwa: nazwa || t('karta.bezNazwy'),
                        strona: s + 1,
                        kolumna: c.kolumna + 1,
                        rzad: c.rzad + 1,
                      })}
                    >
                      {etykietaTypu && (
                        <span className="mausritter-karta-typ-pusta" aria-hidden="true">
                          {etykietaTypu}
                        </span>
                      )}
                    </button>
                  );
                })}
                {gestTu?.rodzaj === 'karty' &&
                  gestTu.ruch &&
                  gestTu.o &&
                  karty
                    .filter(
                      (c) => gestTu.ids.includes(c.karta.id) && c.strona + gestTu.o!.strona === s,
                    )
                    .map((c) => (
                      <div
                        key={`p-${c.karta.id}`}
                        className={`podglad-celu${gestTu.blad ? ' zly' : ''}`}
                        style={stylProstokata(
                          g,
                          s,
                          c.kolumna + gestTu.o!.kolumna,
                          c.rzad + gestTu.o!.rzad,
                          c.kolumny,
                          c.rzedy,
                        )}
                      />
                    ))}
                {gestTu?.rodzaj === 'obszar' &&
                  gestTu.ruch &&
                  gestTu.strona === s &&
                  gestTu.start &&
                  gestTu.koniec && (
                    <div
                      className="obszar-zaznaczenia"
                      style={stylProstokata(
                        g,
                        s,
                        Math.min(gestTu.start.kolumna, gestTu.koniec.kolumna),
                        Math.min(gestTu.start.rzad, gestTu.koniec.rzad),
                        Math.abs(gestTu.start.kolumna - gestTu.koniec.kolumna) + 1,
                        Math.abs(gestTu.start.rzad - gestTu.koniec.rzad) + 1,
                      )}
                    />
                  )}
                {!mausritter && pierwsza && pierwsza.strona === s && !gestTu && (
                  <div
                    className="pasek-karty"
                    style={{
                      ...stylProstokata(g, s, pierwsza.kolumna, pierwsza.rzad),
                      width: 'auto',
                      height: 'auto',
                    }}
                  >
                    <button type="button" onClick={duplikuj}>
                      {t('kartka.duplikuj')}
                    </button>
                    {rozmiar && (
                      <button type="button" onClick={rozmiar.zmien}>
                        {rozmiar.etykieta}
                      </button>
                    )}
                    <button type="button" className="niebezpieczny" onClick={usun}>
                      {t('kartka.usun')}
                    </button>
                  </div>
                )}
                {menu && menu.strona === s && (
                  <MenuTypu
                    typy={typy}
                    dodatkowe={dodatkoweAwersy}
                    dodatkoweNaglowek={t('kartka.awersyInneProjekty')}
                    wybierzDodatkowe={dodajZInnegoProjektu}
                    styl={(() => {
                      const p = stylProstokata(g, s, menu.kolumna + 1, menu.rzad);
                      return menu.kolumna > g.siatka.kolumny - 4
                        ? {
                            right: `${100 - parseFloat(stylProstokata(g, s, menu.kolumna, menu.rzad).left)}%`,
                            top: p.top,
                          }
                        : { left: p.left, top: p.top };
                    })()}
                    blokada={blokada}
                    wybierz={dodaj}
                    zamknij={zamknijMenu}
                  />
                )}
              </div>
            )}
          </div>
        );
        const warstwaRewersu = (() => {
          if (bezRewersow || podgladDruku || drukarniaAktywna || !szerStrony || !wysStrony)
            return null;
          const krawedz = k.arkusz.ustawienia.dwustronny?.krawedz ?? 'dluga';
          const stronaWym = { szer: szerStrony, wys: wysStrony };
          const os = osOdwracania(stronaWym, krawedz);
          const rewersyMapa = new Map(rewersyLokalne.map((r) => [r.id, r]));
          const pozycjeStrony = (k.wynik?.pozycjeKart ?? []).filter((p) => p.strona === s);
          return (
            <div className="warstwa-rewersu">
              {pozycjeStrony.map((p, idx) => {
                const ob = odbijProstokat(p, stronaWym, os);
                const sz = szablony?.get(p.karta.szablonId);
                const maRewers = sz ? !!rewersKarty(rewersyMapa, p.karta, sz, k.talia) : false;
                const leftPct = (ob.x / szerStrony) * 100;
                const topPct = (ob.y / wysStrony) * 100;
                const widthPct = (ob.szer / szerStrony) * 100;
                const heightPct = (ob.wys / wysStrony) * 100;
                return (
                  <button
                    key={`${p.karta.id}-${idx}`}
                    type="button"
                    className={maRewers ? 'slot-rewersu' : 'slot-rewersu pusty'}
                    data-karta-rewers={p.karta.id}
                    aria-label={
                      maRewers ? t('kartka.wybierzRewersKarty') : t('kartka.dodajRewersKarty')
                    }
                    title={maRewers ? t('kartka.wybierzRewersKarty') : t('kartka.dodajRewersKarty')}
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      width: `${widthPct}%`,
                      height: `${heightPct}%`,
                    }}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      const poPrawej = leftPct + widthPct < 60;
                      ustawMenuRewersu({
                        strona: s,
                        kartaId: p.karta.id,
                        maNadpisanie: p.karta.rewersId !== undefined,
                        styl: poPrawej
                          ? {
                              position: 'absolute',
                              left: `${leftPct + widthPct}%`,
                              top: `${topPct}%`,
                            }
                          : { position: 'absolute', right: `${100 - leftPct}%`, top: `${topPct}%` },
                      });
                    }}
                  />
                );
              })}
              {menuRewersu && menuRewersu.strona === s && (
                <MenuRewersu
                  key={menuRewersu.kartaId}
                  rewersyLokalne={rewersyLokalne}
                  maNadpisanie={menuRewersu.maNadpisanie}
                  styl={menuRewersu.styl}
                  wybierzLokalny={(rid) => {
                    wybierzRewersKarty(menuRewersu.kartaId, rid);
                    ustawMenuRewersu(undefined);
                  }}
                  zamknij={() => ustawMenuRewersu(undefined)}
                />
              )}
            </div>
          );
        })();
        return (
          <div key={s} className="strona-opakowanie">
            {!(mausritter && !podgladDruku && liczbaStron === 1) && (
              <div className="etykieta-strony">
                {mieszane && !drukarniaAktywna
                  ? tn('mieszane.zajete', kartyMieszane.length, {
                      numer: s + 1,
                      liczba: liczbaStron,
                      procent: polePol > 0 ? Math.round((zajetePole / polePol) * 100) : 0,
                    })
                  : t('kartka.strona', { numer: s + 1, liczba: liczbaStron })}
                {!podgladDruku && !drukarniaAktywna && pusta && liczbaStron > 1 && (
                  <button type="button" className="usun-strone" onClick={() => usunStrone(s)}>
                    {t('kartka.usunStrone')}
                  </button>
                )}
              </div>
            )}
            {(tylkoRewers || pokazStron === 'tyly') && maRewersy ? (
              <div
                className="strona-kartki strona-rewersu"
                data-arkusz={id}
                data-strona-rewersu={s}
                role={podgladDruku ? 'img' : 'region'}
                aria-label={t('dwustronny.podgladTylu', { numer: s + 1, liczba: liczbaStron })}
                style={wymiaryStronyCss}
              >
                <div
                  className="svg-opakowanie"
                  dangerouslySetInnerHTML={{ __html: k.svgRewersow?.[s] ?? '' }}
                />
                {warstwaRewersu}
              </div>
            ) : maRewersy && pokazStron === 'oba' ? (
              <div className="para-stron">
                <div className="strona-pary">
                  <div className="etykieta-pary">{t('dwustronny.przod')}</div>
                  {stronaPrzodu}
                </div>
                <div className="strona-pary">
                  <div className="etykieta-pary">
                    {k.pusteRewersy?.[s] ? t('dwustronny.tylPusty') : t('dwustronny.tyl')}
                  </div>
                  <div
                    className="strona-kartki strona-rewersu"
                    data-arkusz={id}
                    data-strona-rewersu={s}
                    role={podgladDruku ? 'img' : 'region'}
                    aria-label={t('dwustronny.podgladTylu', { numer: s + 1, liczba: liczbaStron })}
                    style={wymiaryStronyCss}
                  >
                    <div
                      className="svg-opakowanie"
                      dangerouslySetInnerHTML={{ __html: k.svgRewersow?.[s] ?? '' }}
                    />
                    {warstwaRewersu}
                  </div>
                </div>
              </div>
            ) : (
              stronaPrzodu
            )}
          </div>
        );
      })}
      {!podgladDruku && !mieszane && !k.arkusz.ustawienia.drukarnia?.wlaczony && (
        <button type="button" className="dodaj-strone" onClick={dodajStrone}>
          ＋ {t('kartka.dodajStrone')}
        </button>
      )}
    </section>
  );
}
