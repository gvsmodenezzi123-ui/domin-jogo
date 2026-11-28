/**
 * Versão 2.51: o perfil online na tela (uma loja de estado só, para o hub, o saguão, a mesa e o
 * resumo do fim lerem o mesmo perfil) e o rosto de cada um (o retrato de um personagem do jogo).
 * Cada partida rende uma vez só (`claimMatchReward` guarda a chave da partida).
 */
import { useSyncExternalStore } from 'react';
import { applyMatchReward, calculateMatchReward, frameOf, loadOnlineProfile, profilePayload, saveOnlineProfile } from '../engine/onlineProgression.js';
import { readJson, writeJson } from '../engine/storage.js';
import { TABLE_FACES } from '../table/seats.js';

const LEGACY_FACE_KEY = 'buxaria:mesa:face';
const CLAIMED_KEY = 'buxaria:online:pagas';

let current = null;
const listeners = new Set();
const get = () => {
  if (!current) current = loadOnlineProfile();
  return current;
};

export function subscribeOnlineProfile(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const getOnlineProfile = () => get();

/** Muda o perfil (grava e avisa quem está olhando). */
export function updateOnlineProfile(patch) {
  const next = saveOnlineProfile({ ...get(), ...(typeof patch === 'function' ? patch(get()) : patch) });
  current = next;
  for (const fn of listeners) fn();
  return next;
}

export function useOnlineProfile() {
  return useSyncExternalStore(subscribeOnlineProfile, get, get);
}

/** O rosto (retrato da mesa) do id escolhido; o "padrão" é o que a pessoa usava antes. */
export function npcFace(id) {
  if (TABLE_FACES.includes(id)) return id;
  try {
    const legacy = globalThis.localStorage?.getItem(LEGACY_FACE_KEY);
    if (TABLE_FACES.includes(legacy)) return legacy;
  } catch {
    /* sem storage */
  }
  return TABLE_FACES[0];
}

/** O que vai na rede sobre você (com o rosto já resolvido). */
export const myNetProfile = () => ({ ...profilePayload(get()), face: npcFace(get().selectedNpcId) });

/**
 * Paga a partida (uma vez por `key`): soma a recompensa e devolve o resumo para a tela (ou o
 * resumo da primeira vez, se a tela pedir de novo).
 */
export function claimMatchReward(key, { won, mode, playerCount, betAmount, winners = 1 }) {
  const claimed = readJson(CLAIMED_KEY, {});
  if (claimed && claimed[key]) return claimed[key];
  const reward = calculateMatchReward({ won, mode, playerCount, betAmount, winners });
  const res = applyMatchReward(get(), reward);
  current = saveOnlineProfile(res.profile);
  const summary = { won, xp: res.xp, coinsDelta: res.coinsDelta, levelBefore: res.before.level, level: res.profile.level, newFrames: res.newFrames, betAmount };
  const keys = Object.keys(claimed ?? {}).slice(-30);
  writeJson(CLAIMED_KEY, { ...Object.fromEntries(keys.map((k) => [k, claimed[k]])), [key]: summary });
  for (const fn of listeners) fn();
  return summary;
}

/** As classes da moldura ("online-frame frame-lv25"), para pôr num retrato que já existe. */
export function frameClass(frame) {
  const f = frameOf(frame);
  return f ? `online-frame frame-lv${f.level}` : '';
}
