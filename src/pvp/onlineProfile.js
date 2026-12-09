/**
 * Versão 2.51: o perfil online na tela (uma loja de estado só, para o hub, o saguão, a mesa e o
 * resumo do fim lerem o mesmo perfil) e o rosto de cada um (o retrato de um personagem do jogo).
 * Cada partida rende uma vez só (`claimMatchReward` guarda a chave da partida).
 */
import { useSyncExternalStore } from 'react';
import { applyMatchReward, buyShopItem, calculateMatchReward, frameOf, framesForChallenges, loadOnlineProfile, profilePayload, saveOnlineProfile } from '../engine/onlineProgression.js';
import { openChest } from '../engine/lootChest.js';
import { recordCoins } from '../engine/coinLedger.js';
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
/**
 * Versão 4.1: a aposta retida que ninguém fechou depois disso (o app fechou no meio e a mesa não
 * voltou) já foi perdida: o livro-caixa anota. 12 h passam muito da volta da mesa (30 min).
 */
const ABANDONED_MS = 12 * 60 * 60 * 1000;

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

/**
 * Muda o perfil (grava e avisa quem está olhando). Versão 4.1: `ledger` (a linha do livro-caixa,
 * ex.: 'codigos') anota a diferença das moedas: o que entrou em `in`, o que saiu em `out`. Sem
 * ela (painel DEV, equipar, o personagem), o livro não muda.
 */
export function updateOnlineProfile(patch, ledger = null) {
  const before = get().coins;
  const next = saveOnlineProfile({ ...get(), ...(typeof patch === 'function' ? patch(get()) : patch) });
  current = next;
  const delta = next.coins - before;
  if (ledger && delta !== 0) recordCoins({ dir: delta > 0 ? 'in' : 'out', cat: ledger, amount: Math.abs(delta) });
  for (const fn of listeners) fn();
  return next;
}

/**
 * Versão 4.1: compra um item da loja (paga, guarda e anota o gasto no livro-caixa). Devolve o
 * mesmo de `buyShopItem`.
 */
export function buyItem(id) {
  const res = buyShopItem(get(), id);
  if (res.ok) updateOnlineProfile(res.profile, 'loja');
  return res;
}

/**
 * Versão 4.1: abre um baú (paga, guarda o prêmio e anota no livro-caixa: o preço em BAÚS e, se
 * veio repetido, o troco em TROCO DE REPETIDOS; cada coisa uma vez). Devolve o mesmo de `openChest`.
 */
export function openChestNow(id, rand) {
  const res = rand ? openChest(get(), id, rand) : openChest(get(), id);
  if (!res.ok) return res;
  current = saveOnlineProfile(res.profile);
  recordCoins([
    { dir: 'out', cat: 'baus', amount: res.price },
    { dir: 'in', cat: 'troco', amount: res.refund },
  ]);
  for (const fn of listeners) fn();
  return res;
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

/** Versão 4.1: a linha do livro-caixa de cada recompensa, pelo começo da chave. */
const LEDGER_BY_PREFIX = { campanha: 'campanha', rapida: 'rapida', duelo: 'apostas', roda: 'apostas' };

/**
 * Paga uma recompensa já calculada (uma vez por `key`): soma no perfil e devolve o resumo para a
 * tela (ou o resumo da primeira vez, se a tela pedir de novo). Versão 3.0: a campanha e a
 * partida rápida pagam por aqui também; cada pagamento novo avisa o aviso de recompensa.
 * Versão 4.1: anota no livro-caixa (`extra.ledger`, ou pelo começo da chave) o que de fato mudou
 * na carteira; `extra.held` é a aposta retida no começo (a parte que volta não é ganho, e a que
 * não volta é a perda).
 */
export function claimReward(key, reward, extra = {}) {
  const claimed = readJson(CLAIMED_KEY, {});
  if (claimed && claimed[key]) return claimed[key];
  const res = applyMatchReward(get(), reward);
  current = saveOnlineProfile(res.profile);
  const summary = { won: Boolean(extra.won), xp: res.xp, coinsDelta: res.coinsDelta, levelBefore: res.before.level, level: res.profile.level, newFrames: res.newFrames, betAmount: extra.betAmount ?? 0 };
  const keys = Object.keys(claimed ?? {}).slice(-30);
  writeJson(CLAIMED_KEY, { ...Object.fromEntries(keys.map((k) => [k, claimed[k]])), [key]: summary });
  const cat = extra.ledger ?? LEDGER_BY_PREFIX[String(key).split(':')[0]] ?? null;
  const net = res.coinsDelta - Math.max(0, Math.floor(extra.held ?? 0));
  if (cat && net !== 0) recordCoins({ dir: net > 0 ? 'in' : 'out', cat, amount: Math.abs(net) });
  for (const fn of listeners) fn();
  lastToast = { key, summary, at: Date.now() };
  for (const fn of toastListeners) fn();
  return summary;
}

function loadEscrow() {
  const e = readJson(ESCROW_KEY, {});
  return e && typeof e === 'object' && !Array.isArray(e) ? e : {};
}

/** O valor retido de uma entrada do pote (o que vier torto vale 0). */
const stakeOf = (e) => (e && Number.isFinite(e.amount) && e.amount > 0 ? Math.floor(e.amount) : 0);

/**
 * Versão 4.1: a aposta fica retida no começo da partida (sai da carteira na hora). Quem fecha o
 * app no meio já pagou; quem ganha recebe a própria aposta de volta mais o prêmio. Uma vez por
 * `key` (voltar à mesa não cobra de novo). Devolve quanto ficou retido. (O livro-caixa só anota
 * quando a partida acaba: a retida não é gasto nem ganho ainda.)
 */
export function holdStake(key, bet) {
  const amount = Math.max(0, Math.floor(Number(bet) || 0));
  if (!key || amount <= 0) return 0;
  const escrow = loadEscrow();
  if (escrow[key]) return stakeOf(escrow[key]);
  const held = Math.min(amount, get().coins);
  if (held <= 0) return 0;
  updateOnlineProfile({ coins: get().coins - held });
  // as últimas 20 apostas bastam (as antigas já foram pagas ou perdidas); a que sai da lista sem
  // ter fechado foi abandonada: entra no livro como perdida
  const all = Object.entries(escrow).sort((a, b) => (a[1]?.at ?? 0) - (b[1]?.at ?? 0));
  const keep = all.slice(-19);
  const dropped = all.slice(0, Math.max(0, all.length - 19)).filter(([, e]) => e && !e.settled);
  if (dropped.length) recordCoins(dropped.map(([, e]) => ({ dir: 'out', cat: 'apostas', amount: stakeOf(e) })));
  writeJson(ESCROW_KEY, { ...Object.fromEntries(keep), [key]: { amount: held, at: Date.now(), settled: false } });
  return held;
}

/** A aposta retida e ainda não paga (0 se não há). */
export function heldStake(key) {
  const e = loadEscrow()[key];
  return e && !e.settled ? stakeOf(e) : 0;
}

/** Versão 4.1: quanto está retido agora em mesas que ainda não acabaram (o NA MESA do livro). */
export function heldStakeTotal() {
  return Object.values(loadEscrow()).reduce((a, e) => a + (e && !e.settled ? stakeOf(e) : 0), 0);
}

function settleStake(key, patch = {}) {
  const escrow = loadEscrow();
  if (!escrow[key]) return;
  writeJson(ESCROW_KEY, { ...escrow, [key]: { ...escrow[key], ...patch, settled: true } });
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
 * Versão 4.1: as apostas retidas há mais de 12 h que nunca fecharam (o app fechou no meio e a
 * mesa não voltou) já estavam perdidas: fecham agora e entram no livro-caixa como perdidas. O
 * jogo chama ao abrir. Devolve quanto foi anotado.
 */
export function settleAbandonedStakes(now = Date.now()) {
  const escrow = loadEscrow();
  const stale = Object.entries(escrow).filter(([, e]) => e && !e.settled && Number.isFinite(e.at) && now - e.at > ABANDONED_MS);
  if (!stale.length) return 0;
  const next = { ...escrow };
  for (const [k, e] of stale) next[k] = { ...e, settled: true, lost: true };
  writeJson(ESCROW_KEY, next);
  const total = stale.reduce((a, [, e]) => a + stakeOf(e), 0);
  recordCoins(stale.map(([, e]) => ({ dir: 'out', cat: 'apostas', amount: stakeOf(e) })));
  return total;
}

/**
 * Paga a partida online (a conta das apostas) uma vez por `key`. Versão 4.1: com `escrowKey` (a
 * aposta já saiu da carteira no começo), quem ganha recebe a aposta de volta mais o prêmio e quem
 * perde não paga de novo; sem retenção (partida de antes da 4.1), a conta antiga.
 * Versão 4.1 (economia): com `escrowKey` e nada retido (a aposta já fechou, voltou ou nem chegou a
 * sair), a carteira não muda: nada de cobrar a aposta uma segunda vez nem de prêmio sem aposta.
 * Com só uma parte retida (o saldo não cobria tudo), o prêmio é proporcional ao que arriscou.
 */
export function claimMatchReward(key, { won, mode, playerCount, betAmount, winners = 1, escrowKey = null, played = true }) {
  const reward = calculateMatchReward({ won, mode, playerCount, betAmount, winners, played });
  const claimed = readJson(CLAIMED_KEY, {});
  if (claimed && claimed[key]) return claimed[key];
  if (!escrowKey) return claimReward(key, reward, { won, betAmount, ledger: 'apostas' });
  const held = heldStake(escrowKey);
  const bet = Math.max(0, Math.floor(Number(betAmount) || 0));
  const prize = held > 0 && bet > 0 ? Math.floor((Math.max(0, reward.coinsDelta) * Math.min(held, bet)) / bet) : 0;
  if (held > 0) settleStake(escrowKey);
  return claimReward(key, { ...reward, coinsDelta: won && held > 0 ? held + prize : 0 }, { won, betAmount, ledger: 'apostas', held });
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
