/**
 * Versão 1.1 (pacote de gameplay, frente DEV): os modos contínuos do LABORATÓRIO 1.1 do painel
 * DEV. Ficam só na memória desta aba (nunca no save nem no localStorage) e só valem na partida
 * offline: no online o reducer recusa a ação, e no APK sem painel (VITE_DEV_PANEL=off) ninguém
 * liga os modos, então o hook não faz nada.
 *
 *  - five: a cada vez sua, garante pelo menos uma pedra na mão que fecha múltiplo de 5
 *    (troca com o dorme), até desligar;
 *  - rivalDraw: armado pelo "RIVAL COMPRA 3": na vez do rival, a mão dele fica sem encaixe e o
 *    dorme entrega duas que não servem e a terceira que serve; desarma quando ele joga.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { hasFiveMove, labBlock, rivalDrawNeeded } from '../engine/devLab.js';

let lab = Object.freeze({ five: false, rivalDraw: false });
const subs = new Set();

export const getDevLab = () => lab;

export function setDevLab(patch) {
  lab = Object.freeze({ ...lab, ...patch });
  subs.forEach((fn) => fn());
}

function subscribe(fn) {
  subs.add(fn);
  return () => subs.delete(fn);
}

export const useDevLabModes = () => useSyncExternalStore(subscribe, getDevLab, getDevLab);

/** Liga o laboratório ao estado da partida (App). `enabled`: o painel DEV existe nesta build. */
export function useDevLab(state, dispatch, enabled = true) {
  const modes = useDevLabModes();
  const drawn = useRef({ seq: null, k: 0 });
  const active = enabled && (modes.five || modes.rivalDraw);

  useEffect(() => {
    if (!active) {
      drawn.current = { seq: null, k: 0 };
      return;
    }
    const top = state.seq ?? 0;
    // compras do rival desde que o modo foi armado; ele jogou (ou a rodada acabou): desarma
    if (modes.rivalDraw) {
      const seen = drawn.current;
      if (seen.seq === null || top < seen.seq) {
        drawn.current = { seq: top, k: 0 };
      } else {
        for (const ev of state.events ?? []) {
          if (ev.seq <= seen.seq) continue;
          if (ev.type === 'drawTile' && ev.by === 'tioZe') seen.k += 1;
          if ((ev.type === 'tilePlaced' && ev.by === 'tioZe') || ev.type === 'roundEnd') {
            setDevLab({ rivalDraw: false });
            drawn.current = { seq: null, k: 0 };
            return;
          }
        }
        seen.seq = top;
      }
    }
    if (labBlock(state)) return;
    if (modes.five && state.turn === 'player' && !hasFiveMove(state)) {
      dispatch({ type: 'DEV', op: 'lab', scenario: 'ensureFive' });
      return;
    }
    if (modes.rivalDraw && state.turn === 'tioZe' && rivalDrawNeeded(state, drawn.current.k)) {
      dispatch({ type: 'DEV', op: 'lab', scenario: 'rivalDraw', k: drawn.current.k });
    }
  }, [state, dispatch, active, modes.five, modes.rivalDraw]);
}
