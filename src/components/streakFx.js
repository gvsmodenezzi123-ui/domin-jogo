/**
 * Versão 1.1 (pacote de gameplay, frente SEQUÊNCIA): os golpes de tela da sequência de
 * múltiplos de 5 no instante em que a pedra bate na mesa. Tudo imperativo, curto e barato: só
 * transform/opacity, elementos pequenos criados na hora e removidos no fim (nada de filtro).
 */
import { prefersReducedMotion } from './motion.js';
import { FLIGHT_PLAYER, landTime } from './tileFlight.js';

/** O pouso da sua pedra, contado do começo do voo (quando a pedra da mesa some). */
const LAND_MS = landTime(FLIGHT_PLAYER);

const tileEl = (tileId) => (tileId ? document.querySelector(`.board-tile[data-tile-id="${CSS.escape(String(tileId))}"]`) : null);
const tableEl = () => document.querySelector('.felt-table');

/**
 * Espera a pedra pousar: a cópia que voa esconde a pedra de verdade (visibility: hidden) do
 * começo do voo até assentar. Chama `fn` no pouso (o começo do voo + o tempo do pouso, ou
 * quando ela reaparece, o que vier antes; se nunca sumir nem aparecer, depois de `maxMs`).
 * Devolve o cancelamento.
 */
export function onTileLanded(tileId, fn, { maxMs = 1400 } = {}) {
  let raf = 0;
  let done = false;
  let hiddenAt = 0;
  let found = null;
  const t0 = performance.now();
  const tick = (now) => {
    raf = 0;
    if (done) return;
    // versão 1.1.1: achou a pedra, guarda (não procura na mesa toda a cada quadro)
    const el = found?.isConnected ? found : (found = tileEl(tileId));
    const hidden = !el || el.style.visibility === 'hidden';
    if (el && hidden && !hiddenAt) hiddenAt = now;
    const elapsed = now - t0;
    // sem voo (movimento reduzido, mesa de cima), a pedra já nasce visível: espera um tiquinho
    const landed = hiddenAt ? !hidden || now - hiddenAt >= LAND_MS : !hidden && elapsed >= 180;
    if (landed || elapsed >= maxMs) {
      done = true;
      fn(el);
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => {
    done = true;
    if (raf) cancelAnimationFrame(raf);
  };
}

/** Uma caixinha fixa na tela, removida sozinha depois de `ms`. */
function spawn(layer, className, style, ms) {
  if (!layer) return null;
  const el = document.createElement('div');
  el.className = className;
  Object.assign(el.style, style);
  layer.appendChild(el);
  setTimeout(() => el.remove(), ms);
  return el;
}

/** 4x+: o micro-pulso da mesa (1.015) no pouso. */
export function pulseTable(scale = 1.015) {
  const el = tableEl();
  if (!el?.animate || prefersReducedMotion()) return;
  el.animate([{ transform: 'scale(1)' }, { transform: `scale(${scale})` }, { transform: 'scale(1)' }], { duration: 170, easing: 'ease-out' });
}

/** 7x+: o tremor pesado da mesa. */
export function shakeTable(strength = 7, duration = 420) {
  const el = tableEl();
  if (!el?.animate || prefersReducedMotion()) return;
  const s = strength;
  el.animate(
    [
      { transform: 'translate(0, 0)' },
      { transform: `translate(${-s}px, ${s / 2}px)` },
      { transform: `translate(${s}px, ${-s / 2}px)` },
      { transform: `translate(${-s * 0.75}px, ${-s / 3}px)` },
      { transform: `translate(${s * 0.6}px, ${s / 3}px)` },
      { transform: `translate(${-s / 3}px, 0)` },
      { transform: 'translate(0, 0)' },
    ],
    { duration, easing: 'steps(7, end)' },
  );
}

/**
 * 5x+: a aberração cromática (RGB split) de 140 ms. Duas cópias coloridas da pedra (vermelha e
 * ciano, mistura "screen") deslocadas para os lados e duas faixas nas bordas da tela.
 */
export function chromaticSplit(layer, landed) {
  if (!layer || prefersReducedMotion()) return;
  const r = landed?.getBoundingClientRect();
  if (r && r.width) {
    const box = { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` };
    spawn(layer, 'fs-rgb is-r', { ...box, transform: 'translateX(-4px)' }, 160);
    spawn(layer, 'fs-rgb is-c', { ...box, transform: 'translateX(4px)' }, 160);
  }
  spawn(layer, 'fs-rgb-edge', {}, 160);
}

/** 6x+: o flash dourado curto. */
export function goldFlash(layer) {
  if (!layer) return;
  spawn(layer, 'fs-gold-flash', {}, 260);
}

/** 7x+: a onda de choque saindo da pedra e varrendo a mesa. */
export function shockwave(layer, landed) {
  if (!layer || prefersReducedMotion()) return;
  const r = landed?.getBoundingClientRect() ?? tableEl()?.getBoundingClientRect();
  if (!r) return;
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  spawn(layer, 'fs-shock', { left: `${x}px`, top: `${y}px` }, 720);
  spawn(layer, 'fs-shock is-inner', { left: `${x}px`, top: `${y}px` }, 720);
}
