/**
 * Versão 4.1: os BAÚS da loja (a roleta). Cada baú tem o seu monte de prêmios com o peso de cada
 * um (as chances aparecem na loja, por raridade): a pedra e a moldura lendárias dele e as roupas e
 * acessórios do personagem (as do tema do baú e as comuns de sempre). Prêmio repetido vira
 * moedas (o troco, pela raridade). O sorteio usa crypto quando tem (não mexe no Math.random das
 * partidas: as sementes da campanha continuam as mesmas).
 */
import { LEGEND_FRAMES, LEGEND_SKINS, RARITY_LABEL, WEARABLES, sanitizeOnlineProfile } from './playerProgression.js';

/** O troco de um prêmio repetido, em moedas (versão 4.1: metade, junto com o baú pela metade). */
export const DUP_REFUND = Object.freeze({ comum: 40, rara: 75, epica: 150, lendaria: 350 });
/** Versão 4.1: o preço de cada baú (era 1000, ~5 campanhas inteiras). */
export const CHEST_PRICE = 500;
/** Versão 4.1: a garantia: o 20º baú seguido sem lendária traz uma lendária que você ainda não tem. */
// versão 4.1: a cada 12 (com 20, a pior série custava ~8.600 moedas por lendária, umas 50 campanhas)
export const PITY_EVERY = 12;

/**
 * O peso de cada raridade num baú (soma 100): as lendárias 5 (a pedra 2, a moldura 3), a épica
 * 16, as raras 36 e as comuns 43, repartidos entre as peças de cada raridade.
 */
const RARITY_TOTAL = { comum: 43, rara: 36, epica: 16 };
/** As comuns que vêm em todos os baús (o recheio). */
const COMMONS = ['veste:roupa:hawaii', 'veste:chapeu:bucket', 'veste:fumo:toothpick'];

function makeChest(id, name, note, wearIds) {
  const skin = LEGEND_SKINS.find((t) => t.id === id);
  const frame = LEGEND_FRAMES.find((f) => f.id === (id === 'carnaval' ? 'baile' : id));
  const wears = wearIds.map((w) => WEARABLES.find((x) => x.id === w));
  const count = {};
  for (const w of wears) count[w.rarity] = (count[w.rarity] ?? 0) + 1;
  return Object.freeze({
    id,
    name,
    price: CHEST_PRICE,
    note,
    pool: Object.freeze([
      { id: `pedra:${skin.id}`, kind: 'pedra', skin: skin.id, name: skin.name, rarity: 'lendaria', weight: 2 },
      { id: `moldura:${frame.level}`, kind: 'moldura', frame: frame.level, name: frame.name, rarity: 'lendaria', weight: 3 },
      ...wears.map((w) => ({ id: w.id, kind: 'veste', field: w.field, value: w.value, name: w.name, rarity: w.rarity, weight: RARITY_TOTAL[w.rarity] / count[w.rarity] })),
    ]),
  });
}

/** Versão 4.1: os cinco baús, um para cada par de lendárias (a pedra e a moldura), 500 moedas cada. */
export const CHESTS = Object.freeze([
  makeChest('fenix', 'BAÚ DA FÊNIX', 'A Pedra e a Moldura da Fênix, lendárias, e as roupas do boteco.', WEARABLES.filter((w) => !w.chest).map((w) => w.id)),
  makeChest('galaxia', 'BAÚ DA VIA LÁCTEA', 'A Pedra e a Moldura da Via Láctea, lendárias, os óculos de estrela, a camisa estrelada e o colar de lua.', [...WEARABLES.filter((w) => w.chest === 'galaxia').map((w) => w.id), ...COMMONS]),
  makeChest('raio', 'BAÚ DA TEMPESTADE', 'A Pedra e a Moldura da Tempestade, lendárias, a capa e o chapéu de chuva e o brinco de raio.', [...WEARABLES.filter((w) => w.chest === 'raio').map((w) => w.id), ...COMMONS]),
  makeChest('carnaval', 'BAÚ DO BAILE', 'A Pedra e a Moldura do Baile, lendárias, a cartola, o blazer de lantejoula e a máscara.', [...WEARABLES.filter((w) => w.chest === 'baile').map((w) => w.id), ...COMMONS]),
  makeChest('abismo', 'BAÚ DO ABISMO', 'A Pedra e a Moldura do Abismo, lendárias, o chapéu de pirata, a jaqueta de escamas e o dente de tubarão.', [...WEARABLES.filter((w) => w.chest === 'abismo').map((w) => w.id), ...COMMONS]),
]);

export const chestOf = (id) => CHESTS.find((c) => c.id === id) ?? null;

/** As chances de cada raridade num baú, em % (arredondadas a 0,1). */
export function chestOdds(chest) {
  const total = chest.pool.reduce((a, p) => a + p.weight, 0);
  const by = {};
  for (const p of chest.pool) by[p.rarity] = (by[p.rarity] ?? 0) + p.weight;
  return Object.entries(by)
    .map(([rarity, w]) => ({ rarity, label: RARITY_LABEL[rarity], pct: Math.round((w / total) * 1000) / 10 }))
    .sort((a, b) => a.pct - b.pct);
}

function cryptoRandom() {
  try {
    const a = new Uint32Array(1);
    globalThis.crypto.getRandomValues(a);
    return a[0] / 4294967296;
  } catch {
    return Math.random();
  }
}

/** Sorteia um prêmio do monte (`r` de 0 a 1). */
export function drawFrom(pool, r) {
  const total = pool.reduce((a, p) => a + p.weight, 0);
  let x = r * total;
  for (const p of pool) {
    x -= p.weight;
    if (x < 0) return p;
  }
  return pool[pool.length - 1];
}

/**
 * Abre o baú `id` (paga o preço): { ok, profile, prize, duplicate, refund, reason }. reason:
 * 'unknown' ou 'coins'. O prêmio novo entra em `ownedItems`; o repetido vira o troco em moedas.
 */
/** Quantos baús faltam para a garantia de lendária (no baú `id`). */
export function pityLeft(profile, id) {
  return PITY_EVERY - (sanitizeOnlineProfile(profile).chestPity?.[id] ?? 0);
}

export function openChest(profile, id, rand = cryptoRandom) {
  const p = sanitizeOnlineProfile(profile);
  const chest = chestOf(id);
  if (!chest) return { ok: false, profile: p, prize: null, duplicate: false, refund: 0, price: 0, reason: 'unknown' };
  if (p.coins < chest.price) return { ok: false, profile: p, prize: null, duplicate: false, refund: 0, price: 0, reason: 'coins' };
  // versão 4.1: a garantia (a 20ª abertura seguida sem lendária NOVA traz uma que falta)
  const dry = (p.chestPity?.[id] ?? 0) + 1;
  const missing = chest.pool.filter((x) => x.rarity === 'lendaria' && !p.ownedItems.includes(x.id));
  const pity = dry >= PITY_EVERY && missing.length > 0;
  const prize = pity ? drawFrom(missing, rand()) : drawFrom(chest.pool, rand());
  const duplicate = p.ownedItems.includes(prize.id);
  const refund = duplicate ? (DUP_REFUND[prize.rarity] ?? 0) : 0;
  // versão 4.1: a lendária REPETIDA (vira troco) não zera a contagem: o que a placa promete é uma
  // lendária que você ainda não tem (com uma das duas já na mão, a repetida vinha em ~44% das
  // séries de 19 baús e empurrava a garantia para mais longe)
  // (com as lendárias do baú todas na mão, a contagem para em 0: não há mais o que garantir)
  const stillMissing = missing.some((x) => x.id !== prize.id);
  const chestPity = { ...p.chestPity, [id]: !stillMissing || (prize.rarity === 'lendaria' && !duplicate) ? 0 : dry };
  const next = { ...p, coins: p.coins - chest.price + refund, ownedItems: duplicate ? p.ownedItems : [...p.ownedItems, prize.id], chestPity };
  return { ok: true, profile: sanitizeOnlineProfile(next), prize, duplicate, refund, price: chest.price, reason: null, pity, untilPity: pity ? PITY_EVERY : PITY_EVERY - (chestPity[id] ?? 0) };
}
