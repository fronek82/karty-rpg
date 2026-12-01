import { przesunWezel, rodzicWezla } from '../../../dane/szablon';
import { czyKontener, type Szablon, type Wezel } from '../../../model/szablon';
import { useGestSwobodny } from '../useGestSwobodny';
import { useKlawiszeEdytora, wPolu } from './hooki';
import type { DymekStanu } from './typy';
import type { ProjektWEdycji } from '../../useProjekt';

/** Skróty klawiszowe edytora (zob. `useKlawiszeEdytora` w `hooki.ts`). */
export function useSkrotyEdytora(w: {
  edycja: ProjektWEdycji;
  szablon: Szablon | undefined;
  jeden: Wezel | undefined;
  wezlyPoId: Map<string, Wezel>;
  gest: ReturnType<typeof useGestSwobodny>;
  drzewo: React.RefObject<HTMLDivElement | null>;
  kartaRef: React.RefObject<HTMLDivElement | null>;
  aktywnyDymekStanu: DymekStanu | undefined;
  ustawAktywnyDymekStanu: React.Dispatch<React.SetStateAction<DymekStanu | undefined>>;
  menuSzablonOtwarte: boolean;
  ustawMenuSzablonOtwarte: (v: boolean) => void;
  menuStrukturaOtwarte: boolean;
  ustawMenuStrukturaOtwarte: (v: boolean) => void;
  ustawWidoczneLinie: React.Dispatch<React.SetStateAction<boolean>>;
  ustawZazn: React.Dispatch<React.SetStateAction<string[]>>;
  wybierz: (x: string, dodajDo: boolean) => void;
  duplikuj: () => void;
  usun: () => void;
  ruch: (f: (s: Szablon, x: string) => Szablon) => void;
}) {
  const {
    edycja,
    szablon,
    jeden,
    wezlyPoId,
    gest,
    drzewo,
    kartaRef,
    aktywnyDymekStanu,
    ustawAktywnyDymekStanu,
    menuSzablonOtwarte,
    ustawMenuSzablonOtwarte,
    menuStrukturaOtwarte,
    ustawMenuStrukturaOtwarte,
    ustawWidoczneLinie,
    ustawZazn,
    wybierz,
    duplikuj,
    usun,
    ruch,
  } = w;
  useKlawiszeEdytora((e: KeyboardEvent) => {
    if (e.key === 'Escape' && (aktywnyDymekStanu || menuSzablonOtwarte || menuStrukturaOtwarte)) {
      e.preventDefault();
      ustawAktywnyDymekStanu(undefined);
      ustawMenuSzablonOtwarte(false);
      ustawMenuStrukturaOtwarte(false);
      return;
    }
    if (wPolu(document.activeElement)) return;
    // W trakcie gestu myszą działa tylko Escape (bez Cofnij, Delete, Ctrl+D i strzałek).
    if (gest.aktywny()) {
      if (e.key === 'Escape') gest.anuluj();
      if (!['Shift', 'Alt', 'Control', 'Meta'].includes(e.key)) e.preventDefault();
      return;
    }
    const ctrl = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    const wDrzewie = !!drzewo.current?.contains(document.activeElement);
    if (!ctrl && !e.altKey && e.key === '?') {
      e.preventDefault();
      ustawAktywnyDymekStanu((d) => (d === 'skroty' ? undefined : 'skroty'));
    } else if (ctrl && k === 'z') {
      e.preventDefault();
      if (e.shiftKey) edycja.ponow();
      else edycja.cofnij();
    } else if (ctrl && k === 'y') {
      e.preventDefault();
      edycja.ponow();
    } else if (ctrl && k === 'd') {
      e.preventDefault();
      duplikuj();
    } else if (ctrl && e.key === ';') {
      e.preventDefault();
      ustawWidoczneLinie((v) => !v);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      usun();
    } else if (e.key === 'Escape') {
      // Escape przerywa trwający gest; poza gestem zdejmuje zaznaczenie.
      if (!gest.anuluj()) ustawZazn([]);
    } else if (
      !e.altKey &&
      !ctrl &&
      kartaRef.current?.contains(document.activeElement) &&
      gest.strzalki(e)
    ) {
      // Strzałki w podglądzie przesuwają zaznaczone pola swobodne (0,5 mm, Shift – 5 mm).
      e.preventDefault();
    } else if (
      wDrzewie &&
      ['ArrowUp', 'ArrowDown', 'Home', 'End', 'ArrowLeft', 'ArrowRight'].includes(e.key)
    ) {
      e.preventDefault();
      const elementy = [...drzewo.current!.querySelectorAll<HTMLElement>('[data-wezel]')];
      const biezacy = document.activeElement as HTMLElement;
      const i = elementy.indexOf(biezacy);
      const idWezla = biezacy.dataset.wezel;
      if (e.altKey && jeden && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        ruch((s, x) => przesunWezel(s, x, e.key === 'ArrowUp' ? -1 : 1));
        return;
      }
      let nast: HTMLElement | undefined;
      if (e.key === 'ArrowUp') nast = elementy[Math.max(0, i - 1)];
      else if (e.key === 'ArrowDown') nast = elementy[Math.min(elementy.length - 1, i + 1)];
      else if (e.key === 'Home') nast = elementy[0];
      else if (e.key === 'End') nast = elementy.at(-1);
      else if (e.key === 'ArrowLeft' && szablon && idWezla) {
        const r = rodzicWezla(szablon, idWezla);
        nast = r ? elementy.find((x) => x.dataset.wezel === r.rodzic.id) : undefined;
      } else if (e.key === 'ArrowRight' && szablon && idWezla) {
        const w = wezlyPoId.get(idWezla);
        const pierwsze = w && czyKontener(w) ? w.dzieci[0] : undefined;
        nast = pierwsze ? elementy.find((x) => x.dataset.wezel === pierwsze.id) : undefined;
      }
      if (nast?.dataset.wezel) {
        const nid = nast.dataset.wezel;
        if (e.shiftKey) ustawZazn((z) => (z.includes(nid) ? z : [...z, nid]));
        else ustawZazn([nid]);
        nast.focus();
      }
    } else if (wDrzewie && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault();
      const idWezla = (document.activeElement as HTMLElement).dataset.wezel;
      if (idWezla) wybierz(idWezla, ctrl);
    }
  });
}
