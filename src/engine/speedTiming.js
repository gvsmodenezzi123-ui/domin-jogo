import { GAME_SPEEDS, getGameSpeed, scaleMs } from './gameSpeed.js';

/**
 * Versão 1.1: o que a velocidade da partida precisa além da base (gameSpeed.js): o rótulo do
 * botão e o voo da pedra na velocidade escolhida. Só tempo de tela: nada aqui toca regra, RNG,
 * save ou rede. O relógio da vez e os prazos do online NUNCA passam por aqui.
 */

/** O rótulo do botão: 1 → "1x", 1.5 → "1.5x", 2 → "2x". */
export const speedLabel = (v = getGameSpeed()) => `${GAME_SPEEDS.includes(v) ? v : 1}x`;

/** A velocidade seguinte do ciclo (1x → 1.5x → 2x → 1x), sem mudar nada. */
export const nextSpeed = (v = getGameSpeed()) => GAME_SPEEDS[(Math.max(0, GAME_SPEEDS.indexOf(v)) + 1) % GAME_SPEEDS.length];

/**
 * Os tempos do voo da pedra (tileFlight.js: lift, glide, drop, settle) na velocidade escolhida.
 * `scale` é trocável para teste; por padrão é o scaleMs da partida.
 */
export function scaleFlight(timing, scale = scaleMs) {
  const out = {};
  for (const [k, v] of Object.entries(timing)) out[k] = scale(v);
  return Object.freeze(out);
}
