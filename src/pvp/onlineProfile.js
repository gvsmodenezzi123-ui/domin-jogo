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
import { setOwnChar } from '../character/charRender.js';

const LEGACY_FACE_KEY = 'buxaria:mesa:face';
const CLAIMED_KEY = 'buxaria:online:pagas';
/** Versão 4.1: as apostas retidas (a aposta sai da carteira quando a partida começa). */
const ESCROW_KEY = 'buxaria:online:pote';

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

/**
 * O seu rosto: versão 4.0, o seu personagem do criador (a chave dele no elenco); sem ele (quem
 * ainda não passou pelo criador), o personagem do elenco que você usava.
 */
export function myFace() {
  const char = get().char;
  const key = char ? setOwnChar(char) : null;
  return key ?? npcFace(get().selectedNpcId);
}
/** O rosto do elenco que vai na rede junto com o personagem (para as versões antigas). */
export const netFace = () => npcFace(get().selectedNpcId);
/** O seu código de personagem (ou null). */
export const myChar = () => get().char ?? null;
/** O rosto na mesa online: o seu personagem (versão 4.0: todo mundo com o seu, nada de sorteio). */
export const tableFace = () => myFace();

/**
 * O que vai na rede sobre você. Versão 3.8: e a foto (a cópia de 96), quando você escolheu usar a
 * foto. Versão 4.0: e o personagem (`char`); o `face` segue sendo um do elenco, para quem ainda
 * está numa versão antiga ver alguém na cadeira.
 */
export function myNetProfile() {
  const photo = getNetPhoto();
  return { ...profilePayload(get()), face: npcFace(get().selectedNpcId), ...(photo ? { photo } : {}) };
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

function loadEscrow() {
  const e = readJson(ESCROW_KEY, {});
  return e && typeof e === 'object' && !Array.isArray(e) ? e : {};
}

/**
 * Versão 4.1: a aposta fica retida no começo da partida (sai da carteira na hora). Quem fecha o
 * app no meio já pagou; quem ganha recebe a própria aposta de volta mais o prêmio. Uma vez por
 * `key` (voltar à mesa não cobra de novo). Devolve quanto ficou retido.
 */
export function holdStake(key, bet) {
  const amount = Math.max(0, Math.floor(Number(bet) || 0));
  if (!key || amount <= 0) return 0;
  const escrow = loadEscrow();
  if (escrow[key]) return escrow[key].amount;
  const held = Math.min(amount, get().coins);
  if (held <= 0) return 0;
  updateOnlineProfile({ coins: get().coins - held });
  // as últimas 20 apostas bastam (as antigas já foram pagas ou perdidas)
  const keep = Object.entries(escrow)
    .sort((a, b) => (a[1].at ?? 0) - (b[1].at ?? 0))
    .slice(-19);
  writeJson(ESCROW_KEY, { ...Object.fromEntries(keep), [key]: { amount: held, at: Date.now(), settled: false } });
  return held;
}

/** A aposta retida e ainda não paga (0 se não há). */
export function heldStake(key) {
  const e = loadEscrow()[key];
  return e && !e.settled ? e.amount : 0;
}

function settleStake(key) {
  const escrow = loadEscrow();
  if (!escrow[key]) return;
  writeJson(ESCROW_KEY, { ...escrow, [key]: { ...escrow[key], settled: true } });
}

/** A partida não valeu (ninguém ganhou o W.O.): a aposta retida volta inteira. */
export function refundStake(key) {
  const held = heldStake(key);
  if (held <= 0) return 0;
  settleStake(key);
  updateOnlineProfile({ coins: get().coins + held });
  return held;
}

/**
 * Paga a partida online (a conta das apostas) uma vez por `key`. Versão 4.1: com `escrowKey` (a
 * aposta já saiu da carteira no começo), quem ganha recebe a aposta de volta mais o prêmio e quem
 * perde não paga de novo; sem retenção (partida de antes da 4.1), a conta antiga.
 */
export function claimMatchReward(key, { won, mode, playerCount, betAmount, winners = 1, escrowKey = null }) {
  const reward = calculateMatchReward({ won, mode, playerCount, betAmount, winners });
  const held = escrowKey ? heldStake(escrowKey) : 0;
  if (held > 0) {
    const claimed = readJson(CLAIMED_KEY, {});
    if (!claimed[key]) settleStake(escrowKey);
    return claimReward(key, { ...reward, coinsDelta: won ? held + Math.max(0, reward.coinsDelta) : 0 }, { won, betAmount });
  }
  return claimReward(key, reward, { won, betAmount });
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
