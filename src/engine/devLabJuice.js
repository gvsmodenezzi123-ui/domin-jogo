/**
 * Versão 1.1 (pacote de gameplay, frente DEV): os gatilhos diretos do LABORATÓRIO 1.1. Disparam
 * os efeitos novos com eventos sintéticos do canal (src/engine/juiceBus.js), sem mexer na partida:
 * nem no estado, nem no RNG, nem no save.
 *
 * A sequência de múltiplos de 5 mora na frente SEQUÊNCIA (o detector de src/engine/juiceDetector.js).
 * Para o "COMEÇAR SEQUÊNCIA EM Nx" valer de verdade (a próxima jogada sua com múltiplo de 5 sobe
 * para N+1), o detector registra aqui quem muda a sequência dele: registerStreakSetter(fn), onde
 * fn(n) muda a sequência e emite 'streak' { n, prev } (e 'rival-panic' quando cruza o 6x). Sem
 * ninguém registrado, devSetStreak emite os eventos sozinho (o efeito aparece, mas a próxima
 * jogada de verdade continua da sequência que o detector tinha).
 */
import { juice } from './juiceBus.js';

/** A partir daqui o rival entra em pânico (o mesmo STREAK_PANIC da frente sequência). */
export const LAB_PANIC_AT = 6;

let streakSetter = null;
let shownStreak = 0;
let shownPanic = false;

/** A frente sequência liga aqui o setter da sequência do jogador. Devolve a função que desliga. */
export function registerStreakSetter(fn) {
  streakSetter = typeof fn === 'function' ? fn : null;
  return () => {
    if (streakSetter === fn) streakSetter = null;
  };
}

export const hasStreakSetter = () => Boolean(streakSetter);

/** Muda a sequência do jogador para `n` (0 apaga). */
export function devSetStreak(n) {
  const next = Math.max(0, Math.floor(Number(n) || 0));
  if (streakSetter) {
    streakSetter(next);
    shownStreak = next;
    shownPanic = next >= LAB_PANIC_AT;
    return next;
  }
  const prev = shownStreak;
  shownStreak = next;
  juice.emit('streak', { n: next, prev, reason: 'dev' });
  const panic = next >= LAB_PANIC_AT;
  if (panic !== shownPanic) {
    shownPanic = panic;
    juice.emit('rival-panic', { on: panic });
  }
  return next;
}

/**
 * Uma jogada sua de mentira que fecha `points` (múltiplo de 5) com a sequência `streak`: o que o
 * detector emitiria numa jogada de verdade (contrato do 'play').
 */
export function devFakePlay({ points = 15, streak = shownStreak, isDouble = false, finish = null } = {}) {
  const payload = {
    actor: 'player',
    mine: true,
    tileId: isDouble ? '5-5' : '4-6',
    isDouble,
    side: 'right',
    points,
    mult5: points > 0 && points % 5 === 0,
    finish,
    streak,
    mode: 'buxaria',
    dev: true,
  };
  juice.emit('play', payload);
  return payload;
}

/** A sequência subindo até `n` do jeito que a mesa veria: a jogada e o contador. */
export function devStreakStep(n) {
  const target = Math.max(0, Math.floor(Number(n) || 0));
  if (target > 0) devFakePlay({ points: 10, streak: target });
  return devSetStreak(target);
}

export const devHitstop = (ms = 90) => juice.emit('hitstop', { ms });

export function devRivalPanic(on) {
  shownPanic = Boolean(on);
  juice.emit('rival-panic', { on: shownPanic });
}

/** O tilt do rival pelas compras: 3 compras seguidas dele, num evento só. */
export const devRivalTilt = () => juice.emit('draw', { actor: 'rival', mine: false, count: 3, turnTotal: 3, dev: true });

/**
 * NO TALO de teste. O NO TALO da frente impacto nasce da mão (o hook useNoTalo do PlayerRack);
 * para o gatilho direto ela precisa escutar este evento (ver NOTAS.md): { tileId, five }.
 */
export const devNoTalo = (tileId, five = 10) => juice.emit('no-talo', { tileId, five, dev: true });

/** Só para testes. */
export function resetDevLabJuice() {
  streakSetter = null;
  shownStreak = 0;
  shownPanic = false;
}
