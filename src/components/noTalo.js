/**
 * Versão 1.1 (pacote de gameplay, frente impacto): a COMPRA MILAGROSA, o "NO TALO!". Você não tinha
 * jogada, cavou no dorme e a pedra que veio encaixa na hora: ela pisca dourada no leque, toca o som
 * de "achado" e sobe o aviso NO TALO! em pixel por cima dela (se a jogada com ela fecha múltiplo de
 * 5, o aviso sai dourado com faíscas). Nada trava: o turno segue, é só imagem e som.
 *
 * Só o jogador local (o hook mora no PlayerRack: solo, duelo e roda). A detecção compara a mão de
 * antes com a de agora (a compra aumentou `drawsThisTurn` e trouxe pedra nova) e usa o motor
 * (dominoLogic) para ver as pontas.
 */
import { useEffect, useRef } from 'react';
import { endsSum, getOpenEnds, getValidSides, placeTile } from '../engine/dominoLogic.js';
import { sound } from '../engine/audioSynth.js';
import { haptic } from '../engine/progress.js';
import { playNoTalo } from '../engine/sfx/impacto.js';
import { sparkBurst } from './juice.js';
import { prefersReducedMotion } from './motion.js';
import { juice } from '../engine/juiceBus.js';

/** Se a pedra ainda está voando do dorme até o leque, espera no máximo isto (ms). */
const ENTER_WAIT_MS = 1600;
/** O aviso e o brilho saem no fim da animação do CSS; se ela não acabar, saem depois disto (ms). */
const CALLOUT_MS = 2600;
const FLASH_MS = 2000;

/**
 * Quanto a pedra faz nas pontas, no melhor encaixe (só se for múltiplo de 5), ou 0. As regras de
 * talismã (curinga etc.) não entram: aqui só importa o brilho, nunca a jogada.
 */
export function bestFive(tile, board) {
  if (!board?.root || !tile) return 0;
  let best = 0;
  for (const side of getValidSides(tile, board)) {
    try {
      const sum = endsSum(placeTile(board, tile, side));
      if (sum > 0 && sum % 5 === 0) best = Math.max(best, sum);
    } catch {
      // não encaixa nesta ponta
    }
  }
  return best;
}

/**
 * A compra foi NO TALO? `before`: { ids: Set, draws, turn, playable } da renderização anterior.
 * Devolve { tile, five } (five = soma múltipla de 5 que a jogada faria, ou 0) ou null.
 */
export function noTaloPick(before, { hand, board, playableIds, isTurn, drawsThisTurn }) {
  if (!before?.ids || !isTurn || !before.turn) return null;
  if (!(drawsThisTurn > before.draws)) return null;
  // precisou cavar: antes da compra não tinha jogada
  if (before.playable > 0) return null;
  if (!getOpenEnds(board ?? {})) return null;
  const fresh = hand.filter((t) => !before.ids.has(t.id));
  // a última comprada que encaixa (com várias, vale a que salvou a vez)
  const fits = fresh.filter((t) => playableIds?.has?.(t.id));
  if (!fits.length) return null;
  let pick = fits[fits.length - 1];
  let five = bestFive(pick, board);
  for (const t of fits) {
    const f = bestFive(t, board);
    if (f > five) {
      pick = t;
      five = f;
    }
  }
  return { tile: pick, five };
}

/** O brilho, o aviso e o som em cima da pedra `id` do leque. */
function celebrate(hit, timers) {
  if (typeof document === 'undefined') return;
  const later = (fn, ms) => {
    const id = setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
  };
  const show = () => {
    const slot = document.querySelector(`[data-hand-tile="${hit.tile.id}"]`);
    const host = slot?.querySelector('.hand-enter') ?? slot;
    playNoTalo(sound, { five: hit.five > 0 });
    haptic(hit.five ? [18, 40, 26] : 18);
    if (!host) return;
    // o brilho dourado em cima da pedra (filho a mais no fim: o React não mexe nele)
    const flash = document.createElement('span');
    flash.className = `no-talo-flash${hit.five ? ' is-five' : ''}`;
    flash.setAttribute('aria-hidden', 'true');
    host.appendChild(flash);
    flash.addEventListener('animationend', () => flash.remove(), { once: true });
    later(() => flash.remove(), FLASH_MS);
    // o aviso, por cima de tudo, acima da vaga da pedra no leque (a vaga não voa: fica no lugar)
    const r = (slot ?? host).getBoundingClientRect();
    const callout = document.createElement('span');
    callout.className = `no-talo-callout font-pixel${hit.five ? ' is-five' : ''}`;
    callout.setAttribute('role', 'status');
    callout.textContent = 'NO TALO!';
    if (hit.five) {
      const sub = document.createElement('small');
      sub.textContent = `+${hit.five}`;
      callout.appendChild(sub);
    }
    callout.style.left = `${Math.round(r.left + r.width / 2)}px`;
    callout.style.top = `${Math.round(r.top - 6)}px`;
    document.body.appendChild(callout);
    callout.addEventListener('animationend', () => callout.remove(), { once: true });
    later(() => callout.remove(), CALLOUT_MS);
    if (hit.five && !prefersReducedMotion()) sparkBurst({ x: r.left + r.width / 2, y: r.top + r.height * 0.3 }, { count: 8, spread: 46 });
  };
  // a pedra comprada voa do dorme até o leque: o achado sai quando ela assenta
  const enter = document.querySelector(`[data-hand-tile="${hit.tile.id}"] .hand-enter`);
  if (!enter?.classList.contains('from-dorme')) {
    later(show, 0);
    return;
  }
  let done = false;
  const go = () => {
    if (done) return;
    done = true;
    show();
  };
  // espera a animação de entrada acabar de verdade (no aparelho lento ela atrasa)
  const flying = typeof enter.getAnimations === 'function' ? enter.getAnimations() : [];
  if (flying.length) Promise.all(flying.map((anim) => anim.finished)).then(go, go);
  else enter.addEventListener('animationend', (e) => e.target === enter && go(), { once: true });
  later(go, ENTER_WAIT_MS);
}

/** Versão 1.1: liga o NO TALO! na mão do jogador local (PlayerRack). */
export function useNoTalo({ hand, board, playableIds, isTurn, drawsThisTurn }) {
  const before = useRef(null);
  const timers = useRef(new Set());
  useEffect(() => {
    const now = { hand, board, playableIds, isTurn, drawsThisTurn };
    const hit = noTaloPick(before.current, now);
    before.current = { ids: new Set(hand.map((t) => t.id)), draws: drawsThisTurn ?? 0, turn: Boolean(isTurn), playable: playableIds?.size ?? 0 };
    if (hit) celebrate(hit, timers.current);
  }, [hand, board, playableIds, isTurn, drawsThisTurn]);
  // versão 1.1: o NO TALO DE TESTE do LABORATÓRIO do painel DEV (juice 'no-talo')
  useEffect(
    () =>
      juice.on('no-talo', (p) => {
        const tile = hand.find((t) => t.id === p.tileId);
        if (tile) celebrate({ tile, five: p.five ?? 0 }, timers.current);
      }),
    [hand],
  );
  useEffect(() => {
    const list = timers.current;
    return () => {
      list.forEach((id) => clearTimeout(id));
      list.clear();
      document.querySelectorAll('.no-talo-callout').forEach((el) => el.remove());
    };
  }, []);
}
