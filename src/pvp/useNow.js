import { useSyncExternalStore } from 'react';

// Um relógio só para todas as contagens da mesa online (cronômetro de 30 s, os 60 s do W.O.):
// atualiza 4 vezes por segundo enquanto alguém estiver olhando.
let now = 0;
let timer = null;
const subscribers = new Set();

function subscribe(fn) {
  subscribers.add(fn);
  if (!timer) {
    now = Date.now();
    timer = setInterval(() => {
      now = Date.now();
      for (const cb of subscribers) cb();
    }, 250);
  }
  return () => {
    subscribers.delete(fn);
    if (!subscribers.size) {
      clearInterval(timer);
      timer = null;
    }
  };
}

// (relógio parado: a hora de agora, não a do último tique de quando ele andava)
const read = () => (timer ? now : Date.now());

/** Agora (ms), atualizado a cada 250 ms. */
export function useNow() {
  return useSyncExternalStore(subscribe, read, () => 0);
}

const still = () => () => {};

/**
 * Versão 4.1: o relógio só quando precisa (`active`); parado, a tela não redesenha. Para as
 * contagens que só existem às vezes (alguém caiu na mesa).
 */
const zero = () => 0;
export function useNowWhile(active) {
  return useSyncExternalStore(active ? subscribe : still, active ? read : zero, zero);
}

/** O agora do relógio compartilhado (sem assinar: para uma leitura só). */
export const readNow = () => read();

/**
 * Segundos que faltam até `deadline` (null sem prazo). Versão 4.1: a tela redesenha só quando o
 * número muda (1x por segundo), não a cada 250 ms do relógio.
 */
export function useSecondsLeft(deadline) {
  const snap = () => (deadline == null ? null : Math.max(0, Math.ceil((deadline - read()) / 1000)));
  return useSyncExternalStore(deadline == null ? still : subscribe, snap, () => null);
}
