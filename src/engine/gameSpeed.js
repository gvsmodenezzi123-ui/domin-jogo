/**
 * Versão 1.1 (pacote de gameplay): a velocidade da partida (1x, 1.5x, 2x), guardada no aparelho.
 * Tudo que espera tempo na partida (vez dos bots, compra do dorme, cadeia de talismãs) passa por
 * scaleMs(); o CSS lê a variável --game-speed no <html>. Só a vez de jogar fica mais rápida:
 * nenhuma regra muda, nada entra no save da run e a semente continua a mesma.
 */
export const GAME_SPEEDS = Object.freeze([1, 1.5, 2]);
export const GAME_SPEED_KEY = 'buxaria:speed';

const listeners = new Set();
let current = readSpeed();

function readSpeed() {
  try {
    const v = Number(globalThis.localStorage?.getItem(GAME_SPEED_KEY));
    return GAME_SPEEDS.includes(v) ? v : 1;
  } catch {
    return 1;
  }
}

function applyCss() {
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty('--game-speed', String(current));
}

export const getGameSpeed = () => current;

export function setGameSpeed(value) {
  if (!GAME_SPEEDS.includes(value) || value === current) return current;
  current = value;
  try {
    globalThis.localStorage?.setItem(GAME_SPEED_KEY, String(value));
  } catch {
    /* sem armazenamento: vale só nesta sessão */
  }
  applyCss();
  for (const fn of listeners) fn(value);
  return value;
}

/** 1x → 1.5x → 2x → 1x */
export const cycleGameSpeed = () => setGameSpeed(GAME_SPEEDS[(GAME_SPEEDS.indexOf(current) + 1) % GAME_SPEEDS.length]);

/** Um tempo de espera da partida (ms) na velocidade escolhida. */
export const scaleMs = (ms) => Math.max(0, Math.round(ms / current));

export function onGameSpeed(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

applyCss();
