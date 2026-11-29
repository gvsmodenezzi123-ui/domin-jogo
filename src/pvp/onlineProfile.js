/**
 * Versão 2.51: o perfil online na tela (uma loja de estado só, para o hub, o saguão, a mesa e o
 * resumo do fim lerem o mesmo perfil) e o rosto de cada um (o retrato de um personagem do jogo).
 * Cada partida rende uma vez só (`claimMatchReward` guarda a chave da partida).
 */
import { useSyncExternalStore } from 'react';
import { applyMatchReward, calculateMatchReward, frameOf, framesForChallenges, loadOnlineProfile, profilePayload, saveOnlineProfile } from '../engine/onlineProgression.js';
import { skinsForChallenges } from '../engine/playerProgression.js';
import { loadChallenges, subscribeMeta } from '../engine/meta.js';
import { readJson, writeJson } from '../engine/storage.js';
import { TABLE_FACES } from '../table/seats.js';
import { getNetPhoto } from './profilePhoto.js';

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

/**
 * Versão 3.1: passa para a conta as molduras dos desafios já concluídos (data/meta.js) e fica
 * ouvindo: venceu um desafio, a moldura dele aparece no perfil na hora. Devolve as novas.
 */
export function syncChallengeFrames() {
  const { done } = loadChallenges();
  const have = get().challengeFrames;
  const fresh = framesForChallenges(done).filter((f) => !have.includes(f));
  // versão 4.0: e as pedras dos desafios
  const haveSkins = get().challengeSkins ?? [];
  const freshSkins = skinsForChallenges(done).filter((t) => !haveSkins.includes(t));
  if (fresh.length || freshSkins.length) updateOnlineProfile({ challengeFrames: [...have, ...fresh], challengeSkins: [...haveSkins, ...freshSkins] });
  return fresh;
}
let watching = false;
export function watchChallengeFrames() {
  if (watching) return;
  watching = true;
  syncChallengeFrames();
  subscribeMeta(() => syncChallengeFrames());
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

/** O rosto na mesa online: o personagem escolhido (versão 3.8: sem sorteio, com ou sem foto). */
export const tableFace = () => npcFace(get().selectedNpcId);

/**
 * O que vai na rede sobre você (com o rosto já resolvido). Versão 3.8: e a foto (a cópia de 96),
 * quando você escolheu usar a foto.
 */
export function myNetProfile() {
  const photo = getNetPhoto();
  return { ...profilePayload(get()), face: tableFace(), ...(photo ? { photo } : {}) };
}

/**
 * Paga uma recompensa já calculada (uma vez por `key`): soma no perfil e devolve o resumo para a
 * tela (ou o resumo da primeira vez, se a tela pedir de novo). Versão 3.0: a campanha e a
 * partida rápida pagam por aqui também; cada pagamento novo avisa o aviso de recompensa.
 */
export function claimReward(key, reward, extra = {}) {
  const claimed = readJson(CLAIMED_KEY, {});
  if (claimed && claimed[key]) return claimed[key];
  const res = applyMatchReward(get(), reward);
  current = saveOnlineProfile(res.profile);
  const summary = { won: Boolean(extra.won), xp: res.xp, coinsDelta: res.coinsDelta, levelBefore: res.before.level, level: res.profile.level, newFrames: res.newFrames, betAmount: extra.betAmount ?? 0 };
  const keys = Object.keys(claimed ?? {}).slice(-30);
  writeJson(CLAIMED_KEY, { ...Object.fromEntries(keys.map((k) => [k, claimed[k]])), [key]: summary });
  for (const fn of listeners) fn();
  lastToast = { key, summary, at: Date.now() };
  for (const fn of toastListeners) fn();
  return summary;
}

/** Paga a partida online (a conta das apostas) uma vez por `key`. */
export function claimMatchReward(key, { won, mode, playerCount, betAmount, winners = 1 }) {
  return claimReward(key, calculateMatchReward({ won, mode, playerCount, betAmount, winners }), { won, betAmount });
}

/** Versão 3.0: a última recompensa paga (o aviso que aparece por cima da partida). */
let lastToast = null;
const toastListeners = new Set();
const getToast = () => lastToast;
const subscribeToast = (fn) => {
  toastListeners.add(fn);
  return () => toastListeners.delete(fn);
};
export const useRewardToast = () => useSyncExternalStore(subscribeToast, getToast, getToast);

/** As classes da moldura ("online-frame frame-lv25"), para pôr num retrato que já existe. */
export function frameClass(frame) {
  const f = frameOf(frame);
  return f ? `online-frame frame-lv${f.level}` : '';
}
