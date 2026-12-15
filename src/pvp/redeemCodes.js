/**
 * Versão 3.7: os códigos de resgate (CONFIGURAÇÕES → CÓDIGO DE RESGATE). Cada código vale uma vez
 * por aparelho. No jogo fica só o hash do código (FNV-1a, sem diferenciar maiúsculas, acentos
 * e espaços nas pontas), não a palavra.
 *  - BALNEÁRIO: todas as molduras (nível 50, as da loja e as dos desafios) e tudo da loja (pedras,
 *    molduras e, desde a 4.1, as roupas).
 *  - DELGADO: 5000 moedas na conta.
 *  - (versão 4.1) o da rainha: a Pedra da Rainha, já equipada.
 *  - (versão 1.2) o do desafio de lançamento: a Pedra da Aurora (do primeiro a zerar a campanha), já equipada.
 */
import { CHALLENGE_FRAME_IDS, CHALLENGE_SKIN_IDS, MAX_LEVEL, SHOP_ITEMS } from '../engine/playerProgression.js';
import { fnv1a } from '../components/devCode.js';
import { getOnlineProfile, updateOnlineProfile } from './onlineProfile.js';

export const REDEEM_KEY = 'buxaria:resgates';

const CODES = {
  '38f1aa8a': {
    id: 'balneario',
    message: 'Tudo liberado: nível 50, todas as molduras e tudo da loja.',
    apply: (p) => ({ level: MAX_LEVEL, xp: 0, ownedItems: [...new Set([...p.ownedItems, ...SHOP_ITEMS.map((i) => i.id)])], challengeFrames: [...CHALLENGE_FRAME_IDS], challengeSkins: [...CHALLENGE_SKIN_IDS] }),
  },
  '76e6e0c7': {
    id: 'delgado',
    message: '+5000 moedas na conta.',
    apply: (p) => ({ coins: p.coins + 5000 }),
  },
  ac66acd5: {
    id: 'rainha',
    message: 'A Pedra da Rainha é sua. Já está nas suas mãos.',
    apply: (p) => ({ specialSkins: [...new Set([...(p.specialSkins ?? []), 'rainha'])], equippedTileSkin: 'rainha' }),
  },
  '16215e6f': {
    id: 'aurora',
    message: 'A Pedra da Aurora é sua. Só existe uma, e já está nas suas mãos.',
    apply: (p) => ({ specialSkins: [...new Set([...(p.specialSkins ?? []), 'aurora'])], equippedTileSkin: 'aurora' }),
  },
};

export const normalizeCode = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase();

// sem storage (aba privada), vale até fechar o jogo
let memory = [];

function loadUsed() {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(REDEEM_KEY) ?? 'null');
    return Array.isArray(raw) ? [...new Set([...memory, ...raw.filter((x) => typeof x === 'string')])] : memory;
  } catch {
    return memory;
  }
}

function saveUsed(list) {
  memory = list;
  try {
    globalThis.localStorage?.setItem(REDEEM_KEY, JSON.stringify(list));
  } catch {
    /* sem storage */
  }
}

/** Tenta resgatar: { ok, message } ou { ok: false, reason: 'invalid' | 'used' }. */
export function redeemCode(text) {
  const code = CODES[fnv1a(normalizeCode(text))];
  if (!code) return { ok: false, reason: 'invalid' };
  const used = loadUsed();
  if (used.includes(code.id)) return { ok: false, reason: 'used' };
  // versão 4.1: as moedas do código entram no livro-caixa (CÓDIGOS)
  updateOnlineProfile(code.apply(getOnlineProfile()), 'codigos');
  saveUsed([...used, code.id]);
  return { ok: true, id: code.id, message: code.message };
}
