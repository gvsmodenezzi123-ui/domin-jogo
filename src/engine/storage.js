/**
 * Acesso ao localStorage com reserva em memória (aba privada, Safari bloqueando,
 * testes no Node): o que não couber no aparelho vale até fechar o app. Usado pelas
 * conquistas (engine/achievements.js) e pela meta-progressão (engine/meta.js).
 *
 * `announce(detail)` dispara o evento global `buxaria-achievement`, que o App
 * transforma no aviso do alto da tela (AchievementToast.jsx).
 */

export const ACHIEVEMENT_EVENT = 'buxaria-achievement';

const memory = new Map();

export function readRaw(key) {
  try {
    const value = globalThis.localStorage?.getItem(key);
    if (value !== null && value !== undefined) return value;
  } catch {
    /* sem storage */
  }
  return memory.has(key) ? memory.get(key) : null;
}

export function writeRaw(key, value) {
  if (value === null) memory.delete(key);
  else memory.set(key, value);
  try {
    if (value === null) globalThis.localStorage?.removeItem(key);
    else globalThis.localStorage?.setItem(key, value);
  } catch {
    /* sem storage: vale só nesta sessão */
  }
}

/**
 * Versão 4.1: o que sai do save tem o mesmo tipo do valor padrão. Um save mexido à mão, cortado
 * no meio ou de uma versão antiga (um número onde era lista, `null` onde era objeto) devolve o
 * padrão, em vez de travar o jogo num `.filter`/`.includes` de algo que não é lista.
 */
function sameShape(value, fallback) {
  if (fallback === null || fallback === undefined) return value !== undefined;
  if (Array.isArray(fallback)) return Array.isArray(value);
  if (typeof fallback === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (typeof fallback === 'object') return value !== null && typeof value === 'object' && !Array.isArray(value);
  return typeof value === typeof fallback;
}

export function readJson(key, fallback) {
  try {
    const raw = readRaw(key);
    if (!raw) return fallback;
    const value = JSON.parse(raw);
    return sameShape(value, fallback) ? value : fallback;
  } catch {
    return fallback;
  }
}

export const writeJson = (key, value) => writeRaw(key, value === null ? null : JSON.stringify(value));

/** Avisa o App (aviso no alto da tela). Devolve o próprio `detail`. */
export function announce(detail) {
  if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent(ACHIEVEMENT_EVENT, { detail }));
  }
  return detail;
}
