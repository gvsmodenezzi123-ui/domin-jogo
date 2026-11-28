/**
 * Versão 2.51: o perfil do online (só no aparelho, `localStorage`): as moedas da carteira das
 * mesas apostadas, o nível de 1 a 50 com a experiência, o rosto (o retrato de um personagem do
 * jogo, até chegar o criador de personagem) e a moldura equipada. As moedas daqui não são as da
 * run nem as do duelo (essas vivem só dentro da partida).
 *
 *   - XP para o próximo nível: floor(100 · nível^1,32); no 50 não sobe mais.
 *   - Uma moldura a cada 5 níveis (5 é de madeira, parada; de 10 em diante, animadas).
 *   - As mesas: Amistosa ($0, a vitória dá +10 fixas, para ninguém ficar travado com 0) e as
 *     apostadas ($10, $25, $50, $100): quem vence leva o pote; o XP sobe com o tamanho da aposta.
 *
 * O avatar fica pronto para receber retratos próprios no futuro: `selectedNpcId` é só um id de
 * retrato (o jogo resolve para os rostos da mesa em `npcFace`).
 */
import { readJson, writeJson } from './storage.js';

export const ONLINE_PROFILE_KEY = 'buxaria:online:perfil';
export const MAX_LEVEL = 50;
export const START_COINS = 100;
export const FRIENDLY_PRIZE = 10;

/** O estado inicial (o do pedido, ao pé da letra). */
export const DEFAULT_ONLINE_PROFILE = Object.freeze({ coins: START_COINS, level: 1, xp: 0, selectedNpcId: 'default_npc', equippedFrameLevel: 0, unlockedFrames: Object.freeze([]) });

/** XP para sair de `level` para o próximo (0 no nível máximo). */
export function getXpForNextLevel(level) {
  return level >= MAX_LEVEL ? 0 : Math.floor(100 * Math.pow(level, 1.32));
}

/** As molduras: uma a cada 5 níveis. `dynamic`: animada (CSS acelerado, de 10 em diante). */
export const FRAMES = Object.freeze([
  { level: 5, id: 'madeira', name: 'Madeira de Boteco Entalhada', dynamic: false },
  { level: 10, id: 'latao', name: 'Latão Polido', dynamic: true },
  { level: 15, id: 'copo', name: 'Copo Suado', dynamic: true },
  { level: 20, id: 'ficha', name: 'Ficha Clandestina', dynamic: true },
  { level: 25, id: 'fumaca', name: 'Fumaça de Bar', dynamic: true },
  { level: 30, id: 'chumbo', name: 'Chumbo & Correntes', dynamic: true },
  { level: 35, id: 'bicheiro', name: 'Ouro de Bicheiro', dynamic: true },
  { level: 40, id: 'neon', name: 'Neon da Madrugada', dynamic: true },
  { level: 45, id: 'obsidiana', name: 'Obsidiana Vulcânica', dynamic: true },
  { level: 50, id: 'coroa', name: 'Coroa da Buxaria', dynamic: true },
]);
export const FRAME_LEVELS = Object.freeze(FRAMES.map((f) => f.level));

/** A moldura de um nível (0 = sem moldura). */
export const frameOf = (level) => FRAMES.find((f) => f.level === level) ?? null;

/** As molduras que um nível já liberou. */
export const framesForLevel = (level) => FRAME_LEVELS.filter((l) => l <= level);

/** As mesas, da amistosa à pesada (aposta e multiplicador de XP). */
export const BET_TABLES = Object.freeze([
  { id: 'amistosa', name: 'AMISTOSA', amount: 0, xp: 1.0 },
  { id: 'baixa', name: 'MESA BAIXA', amount: 10, xp: 1.3 },
  { id: 'media', name: 'MESA MÉDIA', amount: 25, xp: 1.6 },
  { id: 'alta', name: 'MESA ALTA', amount: 50, xp: 2.2 },
  { id: 'pesada', name: 'MESA PESADA', amount: 100, xp: 3.0 },
]);
export const BET_AMOUNTS = Object.freeze(BET_TABLES.map((b) => b.amount));

/** A mesa de uma aposta (desconhecida: a amistosa). */
export const betTableOf = (amount) => BET_TABLES.find((b) => b.amount === amount) ?? BET_TABLES[0];

/** Uma aposta que existe (o resto vira a amistosa). */
export const sanitizeBet = (amount) => (BET_AMOUNTS.includes(amount) ? amount : 0);

/** Dá para sentar nessa mesa? A amistosa sempre; as outras, com o saldo da aposta. */
export const canAffordBet = (coins, amount) => amount === 0 || (Number.isFinite(coins) && coins >= amount);

const clampInt = (x, lo, hi, fallback) => (Number.isFinite(x) ? Math.min(hi, Math.max(lo, Math.floor(x))) : fallback);

/** O perfil que veio do aparelho (ou da rede), só com valores possíveis. */
export function sanitizeOnlineProfile(raw) {
  const p = raw && typeof raw === 'object' ? raw : {};
  const level = clampInt(p.level, 1, MAX_LEVEL, 1);
  const need = getXpForNextLevel(level);
  const xp = level >= MAX_LEVEL ? 0 : clampInt(p.xp, 0, Math.max(0, need - 1), 0);
  // as molduras: as que o nível libera (as gravadas nunca passam disso)
  const unlockedFrames = framesForLevel(level);
  const equipped = unlockedFrames.includes(p.equippedFrameLevel) ? p.equippedFrameLevel : 0;
  const npc = typeof p.selectedNpcId === 'string' && p.selectedNpcId.length <= 32 ? p.selectedNpcId : DEFAULT_ONLINE_PROFILE.selectedNpcId;
  return { coins: clampInt(p.coins, 0, 1e9, START_COINS), level, xp, selectedNpcId: npc, equippedFrameLevel: equipped, unlockedFrames };
}

export function loadOnlineProfile() {
  return sanitizeOnlineProfile(readJson(ONLINE_PROFILE_KEY, DEFAULT_ONLINE_PROFILE));
}

export function saveOnlineProfile(profile) {
  const clean = sanitizeOnlineProfile(profile);
  writeJson(ONLINE_PROFILE_KEY, clean);
  return clean;
}

/**
 * O que a partida rende (a conta do pedido):
 *   derrota: 15 de XP e perde a aposta (na amistosa, nada);
 *   vitória: base 60 no 1×1, 45 + 10 por jogador na roda; vezes o multiplicador da mesa; leva o
 *   pote (a aposta de cada um dos outros) ou, na amistosa, +10 fixas.
 * `winners` (duplas): quantos dividem o pote (o pote dos perdedores é repartido entre eles).
 */
export function calculateMatchReward({ won, mode, playerCount, betAmount, winners = 1 }) {
  const bet = sanitizeBet(betAmount);
  const n = clampInt(playerCount, 2, 5, 2);
  if (!won) return { xp: 15, coinsDelta: bet === 0 ? 0 : -bet };
  const baseXp = mode === '1v1' ? 60 : 45 + n * 10;
  const xp = Math.round(baseXp * betTableOf(bet).xp);
  const w = clampInt(winners, 1, n - 1, 1);
  const coinsDelta = bet === 0 ? FRIENDLY_PRIZE : Math.floor((bet * (n - w)) / w);
  return { xp, coinsDelta };
}

/**
 * Soma a recompensa no perfil: o XP (pode subir mais de um nível de uma vez; no 50 para), as
 * moedas (nunca abaixo de 0) e as molduras novas. Devolve o perfil novo e o que mudou, para o
 * resumo do fim da partida.
 */
export function applyMatchReward(profile, reward) {
  const before = sanitizeOnlineProfile(profile);
  let { level, xp } = before;
  xp += Math.max(0, Math.floor(reward?.xp ?? 0));
  while (level < MAX_LEVEL && xp >= getXpForNextLevel(level)) {
    xp -= getXpForNextLevel(level);
    level += 1;
  }
  if (level >= MAX_LEVEL) xp = 0;
  const coins = Math.max(0, before.coins + Math.floor(reward?.coinsDelta ?? 0));
  const unlockedFrames = framesForLevel(level);
  const newFrames = unlockedFrames.filter((l) => !before.unlockedFrames.includes(l));
  const after = sanitizeOnlineProfile({ ...before, level, xp, coins, unlockedFrames });
  return { profile: after, levelsGained: after.level - before.level, newFrames, xp: Math.max(0, Math.floor(reward?.xp ?? 0)), coinsDelta: after.coins - before.coins, before };
}

/** O que vai na rede sobre cada jogador (o retrato, o nível, a moldura e o saldo para a aposta). */
export function profilePayload(profile) {
  const p = sanitizeOnlineProfile(profile);
  return { level: p.level, npc: p.selectedNpcId, frame: p.equippedFrameLevel, coins: p.coins };
}

/** O que chegou da rede sobre um jogador (nível e moldura que façam sentido juntos). */
export function sanitizePeerProfile(raw) {
  const level = clampInt(raw?.level, 1, MAX_LEVEL, 1);
  const frame = FRAME_LEVELS.includes(raw?.frame) && raw.frame <= level ? raw.frame : 0;
  const coins = clampInt(raw?.coins, 0, 1e9, 0);
  return { level, frame, coins };
}

/** Nível e moldura de um bot (fixos pelo nome: o mesmo bot tem sempre o mesmo). */
export function botProfile(name) {
  let h = 7;
  for (const ch of String(name ?? '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const level = 3 + (h % 38);
  const frames = framesForLevel(level);
  return { level, frame: frames.length ? frames[(h >>> 5) % frames.length] : 0 };
}

/** A fração da barra de XP (0–1; cheia no nível máximo). */
export function xpProgress(profile) {
  const p = sanitizeOnlineProfile(profile);
  const need = getXpForNextLevel(p.level);
  return need === 0 ? 1 : p.xp / need;
}
