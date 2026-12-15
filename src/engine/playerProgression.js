/**
 * Versão 3.0: a progressão da conta inteira (antes era só do online). O nível de 1 a 50, o XP e
 * as MOEDAS DA CONTA (`coins`: começam em 100 e ficam para sempre; não são o dinheiro da run da
 * campanha, que vive só dentro dela e se gasta na loja do Valtinho). Tudo rende XP: a campanha,
 * a partida rápida e o online; moedas da conta vêm da campanha, da partida rápida e, no online,
 * só das mesas apostadas.
 *
 * Versão 2.51: o perfil do online (só no aparelho, `localStorage`): as moedas da carteira das
 * mesas apostadas, o nível de 1 a 50 com a experiência, o rosto (o retrato de um personagem do
 * jogo, até chegar o criador de personagem) e a moldura equipada. As moedas daqui não são as da
 * run nem as do duelo (essas vivem só dentro da partida).
 *
 *   - XP para o próximo nível: versão 4.1, max(50, floor(34 · nível^1,32)) (era 100 · nível^1,32);
 *     no 50 não sobe mais (~125 mil de XP do 1 ao 50).
 *   - Uma moldura a cada 5 níveis (5 é de madeira, parada; de 10 em diante, animadas).
 *   - As mesas: Amistosa ($0, só XP desde a 3.0) e as apostadas ($10 a $1000): quem vence leva o
 *     pote; o XP sobe com o tamanho da aposta.
 *
 * O avatar fica pronto para receber retratos próprios no futuro: `selectedNpcId` é só um id de
 * retrato (o jogo resolve para os rostos da mesa em `npcFace`).
 */
import { readJson, writeJson } from './storage.js';
import { isCharCode } from '../character/charModel.js';

export const ONLINE_PROFILE_KEY = 'buxaria:online:perfil';
export const MAX_LEVEL = 50;
// versão 4.1: 300 (com 100 não dava para comprar nada: o item mais barato custa 300)
export const START_COINS = 300;
/** Versão 3.0: a amistosa online não paga moedas (só XP); antes eram +10. */
export const FRIENDLY_PRIZE = 0;

/** O estado inicial (o do pedido, ao pé da letra). */
export const DEFAULT_ONLINE_PROFILE = Object.freeze({ coins: START_COINS, level: 1, xp: 0, selectedNpcId: 'default_npc', equippedFrameLevel: 0, unlockedFrames: Object.freeze([]), ownedItems: Object.freeze([]), equippedTileSkin: null, challengeFrames: Object.freeze([]), challengeSkins: Object.freeze([]), char: null });

/**
 * XP para sair de `level` para o próximo (0 no nível máximo). Versão 4.1: a curva ficou ~3x mais
 * curta (o 50 saía com ~8 mil vitórias; agora ~2.500). Quem tinha XP acima do novo limite fica a 1
 * ponto de subir (o nível de ninguém cai).
 */
export function getXpForNextLevel(level) {
  return level >= MAX_LEVEL ? 0 : Math.max(50, Math.floor(34 * Math.pow(level, 1.32)));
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

/**
 * Versão 2.52: as molduras da vendinha (compradas com as moedas das mesas apostadas). O número
 * (101 a 105) faz o papel do nível nas de nível: é o que vai na rede e no perfil.
 */
export const SHOP_FRAMES = Object.freeze([
  { level: 101, id: 'tampinhas', name: 'Tampinhas de Boteco', dynamic: true, price: 500 },
  { level: 102, id: 'azulejo', name: 'Azulejo Português', dynamic: true, price: 650 },
  { level: 103, id: 'saojoao', name: 'Bandeirinhas de São João', dynamic: true, price: 750 },
  { level: 104, id: 'carnaval', name: 'Confete de Carnaval', dynamic: true, price: 900 },
  { level: 105, id: 'diamante', name: 'Diamante do Bicheiro', dynamic: true, price: 1000 },
  // versão 3.4: mais cinco
  { level: 106, id: 'sinuca', name: 'Mesa de Sinuca', dynamic: true, price: 550 },
  { level: 107, id: 'calcadao', name: 'Calçadão de Copacabana', dynamic: true, price: 650 },
  { level: 108, id: 'cordel', name: 'Xilogravura de Cordel', dynamic: true, price: 750 },
  { level: 109, id: 'piscapisca', name: 'Pisca-Pisca de Natal', dynamic: true, price: 850 },
  { level: 110, id: 'vitral', name: 'Vitral de Capela', dynamic: true, price: 1000 },
]);
const SHOP_FRAME_IDS = Object.freeze(SHOP_FRAMES.map((f) => f.level));

/**
 * Versão 3.1: as molduras dos desafios (201 a 203), uma para cada desafio concluído (o id do
 * desafio em `challenge`, data/meta.js). Não se compram nem vêm com o nível: só vencendo.
 */
export const CHALLENGE_FRAMES = Object.freeze([
  { level: 201, id: 'osso', name: 'Moldura de Osso', challenge: 'soNoOsso', dynamic: true },
  { level: 202, id: 'bebada', name: 'Moldura Bêbada', challenge: 'mesaBebada', dynamic: true },
  { level: 203, id: 'sangue', name: 'Moldura de Sangue', challenge: 'tudoOuNada', dynamic: true },
  // versão 4.0
  { level: 204, id: 'leilao', name: 'Moldura do Leilão', challenge: 'leilao', dynamic: true },
  { level: 205, id: 'luar', name: 'Moldura da Lua', challenge: 'madrugada', dynamic: true },
]);
export const CHALLENGE_FRAME_IDS = Object.freeze(CHALLENGE_FRAMES.map((f) => f.level));
/** As molduras que os desafios concluídos dão (ids dos desafios → números das molduras). */
/**
 * Versão 4.0: as pedras dos desafios (animadas). Não se compram: só vencendo o desafio. Ficam na
 * conta em `challengeSkins` e aparecem no PERFIL → PEDRAS.
 */
export const CHALLENGE_SKINS = Object.freeze([
  { id: 'brasa', name: 'Pedra de Brasa', challenge: 'semDorme', note: 'Carvão com as pintas em brasa' },
  { id: 'lua', name: 'Pedra de Lua', challenge: 'luaCheia', note: 'Pérola azulada com o luar passando' },
  { id: 'rio', name: 'Pedra de Rio', challenge: 'mareAlta', note: 'Verde-água com o rio correndo dentro' },
]);
export const CHALLENGE_SKIN_IDS = Object.freeze(CHALLENGE_SKINS.map((t) => t.id));
export const skinsForChallenges = (done) => CHALLENGE_SKINS.filter((t) => (done ?? []).includes(t.challenge)).map((t) => t.id);
export const framesForChallenges = (done) => CHALLENGE_FRAMES.filter((f) => (done ?? []).includes(f.challenge)).map((f) => f.level);
/**
 * Versão 4.1: a moldura do criador do jogo (dourada, com fogo, a coroa flutuando e as asas que
 * abrem). Não se compra nem se ganha: só pelo painel dev. Fica na conta em `specialFrames`.
 */
export const CREATOR_FRAMES = Object.freeze([{ level: 301, id: 'criador', name: 'Moldura do Criador', dynamic: true }]);
export const CREATOR_FRAME_IDS = Object.freeze(CREATOR_FRAMES.map((f) => f.level));

/** Versão 4.0: as pedras do criador (como a moldura dele: só pelo painel dev, em `specialSkins`). */
export const CREATOR_SKINS = Object.freeze([
  { id: 'criador', name: 'Pedra do Criador', note: 'Laca preta com veios de ouro, faíscas e a coroa' },
  // versão 4.1: a da rainha (exclusiva, pelo código de resgate dela: pvp/redeemCodes.js)
  { id: 'rainha', name: 'Pedra da Rainha', note: 'Laca rosa com veios de ouro e pétalas caindo', queen: true },
  // versão 1.2: a da Aurora (exclusiva: o prêmio do primeiro a zerar a campanha, pelo código de resgate)
  { id: 'aurora', name: 'Pedra da Aurora', note: 'A aurora dançando na noite e a primeira luz do dia', first: true },
]);
export const CREATOR_SKIN_IDS = Object.freeze(CREATOR_SKINS.map((t) => t.id));

/**
 * Versão 4.1: as cinco molduras e as cinco pedras LENDÁRIAS (no nível das do criador). Não se
 * compram: saem dos baús da loja (engine/lootChest.js). Ficam na conta em `ownedItems`
 * (`moldura:311`, `pedra:fenix`), como as compradas.
 */
export const LEGEND_FRAMES = Object.freeze([
  { level: 311, id: 'fenix', name: 'Moldura da Fênix', dynamic: true, note: 'Penas de fogo, as asas batendo e as brasas subindo' },
  { level: 312, id: 'galaxia', name: 'Moldura da Via Láctea', dynamic: true, note: 'O céu de anil, as estrelas e o planeta em órbita' },
  { level: 313, id: 'raio', name: 'Moldura da Tempestade', dynamic: true, note: 'A nuvem de chumbo, a chuva e o raio estourando' },
  { level: 314, id: 'baile', name: 'Moldura do Baile', dynamic: true, note: 'Veludo e lantejoula, a máscara e o confete' },
  { level: 315, id: 'abismo', name: 'Moldura do Abismo', dynamic: true, note: 'Escamas de breu, o veneno aceso e o olho que pisca' },
]);
export const LEGEND_FRAME_IDS = Object.freeze(LEGEND_FRAMES.map((f) => f.level));
export const LEGEND_SKINS = Object.freeze([
  { id: 'fenix', name: 'Pedra da Fênix', note: 'As labaredas subindo e as fagulhas de ouro' },
  { id: 'galaxia', name: 'Pedra da Via Láctea', note: 'O céu estrelado, a nebulosa e a estrela cadente' },
  { id: 'raio', name: 'Pedra da Tempestade', note: 'A chuva fina e o relâmpago que estoura' },
  { id: 'carnaval', name: 'Pedra do Baile', note: 'As lantejoulas trocando de cor e o confete' },
  { id: 'abismo', name: 'Pedra do Abismo', note: 'As ondas de veneno e o olho no fundo' },
]);
export const LEGEND_SKIN_IDS = Object.freeze(LEGEND_SKINS.map((t) => t.id));

/**
 * Versão 4.1: as roupas e os acessórios do personagem que se compram na loja (ou saem do baú). O
 * id é o mesmo do provador (character/charModel.js, PAID): `veste:<campo>:<opção>`.
 */
export const WEARABLES = Object.freeze([
  { id: 'veste:roupa:leather', field: 'roupa', value: 'leather', name: 'Jaqueta de Couro', note: 'Couro de verniz, zíper e costura', price: 900, rarity: 'rara' },
  { id: 'veste:roupa:track', field: 'roupa', value: 'track', name: 'Agasalho de Time', note: 'As duas listras descendo pelas mangas', price: 800, rarity: 'rara' },
  { id: 'veste:roupa:hawaii', field: 'roupa', value: 'hawaii', name: 'Camisa Florida', note: 'Flores da cor que você quiser', price: 600, rarity: 'comum' },
  { id: 'veste:chapeu:cowboy', field: 'chapeu', value: 'cowboy', name: 'Chapéu de Vaqueiro', note: 'A copa alta e as abas viradas', price: 1200, rarity: 'epica' },
  { id: 'veste:chapeu:bucket', field: 'chapeu', value: 'bucket', name: 'Chapéu de Pescador', note: 'A aba caída, para o sol da praia', price: 500, rarity: 'comum' },
  { id: 'veste:oculos:shades', field: 'oculos', value: 'shades', name: 'Óculos Escuros', note: 'Ninguém vê o seu blefe', price: 700, rarity: 'rara' },
  { id: 'veste:pescoco:cordao', field: 'pescoco', value: 'cordao', name: 'Cordão de Ouro', note: 'Grosso, com a placa do cifrão', price: 1300, rarity: 'epica' },
  { id: 'veste:fumo:toothpick', field: 'fumo', value: 'toothpick', name: 'Palito de Dente', note: 'O charme de quem já almoçou', price: 300, rarity: 'comum' },
  // a Via Láctea
  { id: 'veste:oculos:star', field: 'oculos', value: 'star', name: 'Óculos de Estrela', note: 'As lentes em estrela de cinco pontas', price: 1300, rarity: 'epica', chest: 'galaxia' },
  { id: 'veste:roupa:cosmic', field: 'roupa', value: 'cosmic', name: 'Camisa Estrelada', note: 'O céu inteiro estampado', price: 850, rarity: 'rara', chest: 'galaxia' },
  { id: 'veste:pescoco:moon', field: 'pescoco', value: 'moon', name: 'Colar de Lua', note: 'A lua crescente de ouro', price: 800, rarity: 'rara', chest: 'galaxia' },
  // a Tempestade
  { id: 'veste:roupa:raincoat', field: 'roupa', value: 'raincoat', name: 'Capa de Chuva', note: 'O oleado brilhando de molhado', price: 1250, rarity: 'epica', chest: 'raio' },
  { id: 'veste:chapeu:rainhat', field: 'chapeu', value: 'rainhat', name: 'Chapéu de Chuva', note: 'A aba caída, mais longa atrás', price: 750, rarity: 'rara', chest: 'raio' },
  { id: 'veste:brincos:bolt', field: 'brincos', value: 'bolt', name: 'Brinco de Raio', note: 'O zigue-zague de ouro na orelha', price: 700, rarity: 'rara', chest: 'raio' },
  // o Baile
  { id: 'veste:chapeu:tophat', field: 'chapeu', value: 'tophat', name: 'Cartola', note: 'O cano alto e a fita da cor que quiser', price: 1350, rarity: 'epica', chest: 'baile' },
  { id: 'veste:roupa:sequin', field: 'roupa', value: 'sequin', name: 'Blazer de Lantejoula', note: 'O paletó que brilha no salão', price: 900, rarity: 'rara', chest: 'baile' },
  { id: 'veste:oculos:mask', field: 'oculos', value: 'mask', name: 'Máscara de Baile', note: 'Ninguém sabe quem joga', price: 850, rarity: 'rara', chest: 'baile' },
  // o Abismo
  { id: 'veste:chapeu:pirate', field: 'chapeu', value: 'pirate', name: 'Chapéu de Pirata', note: 'O tricórnio com a caveira', price: 1400, rarity: 'epica', chest: 'abismo' },
  { id: 'veste:roupa:scales', field: 'roupa', value: 'scales', name: 'Jaqueta de Escamas', note: 'As escamas de peixe do fundo', price: 900, rarity: 'rara', chest: 'abismo' },
  { id: 'veste:pescoco:tooth', field: 'pescoco', value: 'tooth', name: 'Dente de Tubarão', note: 'No cordão de couro', price: 750, rarity: 'rara', chest: 'abismo' },
]);
export const WEARABLE_IDS = Object.freeze(WEARABLES.map((w) => w.id));
export const wearableOf = (id) => WEARABLES.find((w) => w.id === id) ?? null;

/**
 * Versão 4.1: a raridade de cada coisa (pedras, molduras e roupas): COMUM, RARA, ÉPICA, LENDÁRIA e
 * ÚNICA (as do criador). As da loja vão pelo preço; as dos desafios são épicas.
 */
export const RARITIES = Object.freeze(['comum', 'rara', 'epica', 'lendaria', 'unica']);
export const RARITY_LABEL = Object.freeze({ comum: 'COMUM', rara: 'RARA', epica: 'ÉPICA', lendaria: 'LENDÁRIA', unica: 'ÚNICA' });
const byPrice = (price) => (price <= 600 ? 'comum' : price <= 850 ? 'rara' : 'epica');
const LEVEL_RARITY = { 5: 'comum', 10: 'comum', 15: 'comum', 20: 'rara', 25: 'rara', 30: 'rara', 35: 'epica', 40: 'epica', 45: 'epica', 50: 'epica' };
/** A raridade de uma moldura (pelo número). */
export function frameRarity(level) {
  if (LEGEND_FRAME_IDS.includes(level)) return 'lendaria';
  if (CREATOR_FRAME_IDS.includes(level)) return 'unica';
  if (CHALLENGE_FRAME_IDS.includes(level)) return 'epica';
  const shop = SHOP_FRAMES.find((f) => f.level === level);
  if (shop) return byPrice(shop.price);
  return LEVEL_RARITY[level] ?? 'comum';
}

const ALL_FRAMES = Object.freeze([...FRAMES, ...SHOP_FRAMES, ...CHALLENGE_FRAMES, ...CREATOR_FRAMES, ...LEGEND_FRAMES]);
/** A moldura de um nível (ou da vendinha, 101 a 105); 0 = sem moldura. */
export const frameOf = (level) => ALL_FRAMES.find((f) => f.level === level) ?? null;

/**
 * Versão 2.52: as pedras da vendinha (só a aparência: as pedras que você vê nas mesas online,
 * no duelo e na roda). `id` é o material da pintura em art/tilePixels.js.
 */
export const TILE_SKINS = Object.freeze([
  { id: 'cobre', name: 'Cobre Batido', price: 500, note: 'Cobre martelado, pintas de piche' },
  { id: 'mogno', name: 'Mogno de Sinuca', price: 600, note: 'Madeira de taco, pintas de marfim' },
  { id: 'jade', name: 'Jade do Oriente', price: 750, note: 'Pedra verde, pintas de ouro' },
  { id: 'madreperola', name: 'Madrepérola', price: 850, note: 'Concha furta-cor, pintas de nanquim' },
  { id: 'neon', name: 'Neon da Lapa', price: 1000, note: 'Breu de madrugada, pintas acesas' },
  // versão 3.4: mais cinco
  { id: 'marmore', name: 'Mármore de Balcão', price: 550, note: 'Pedra fria de balcão, pintas de grafite' },
  { id: 'terracota', name: 'Terracota', price: 600, note: 'Barro de moringa, pintas de cal' },
  { id: 'vinho', name: 'Vinho do Porto', price: 700, note: 'Tinto escuro, pintas de rolha' },
  { id: 'lapis', name: 'Lápis-Lazúli', price: 850, note: 'Azul de pedra rara, pintas de ouro' },
  { id: 'gelo', name: 'Gelo de Isopor', price: 950, note: 'Cubo de gelo, pintas de anil' },
]);
export const TILE_SKIN_IDS = Object.freeze(TILE_SKINS.map((t) => t.id));
/** Versão 4.1: a raridade de uma pedra (pelo id da pele; null = as de marfim). */
export function skinRarity(id) {
  if (!id || id === 'bone') return 'comum';
  if (LEGEND_SKIN_IDS.includes(id)) return 'lendaria';
  if (CREATOR_SKIN_IDS.includes(id)) return 'unica';
  if (CHALLENGE_SKIN_IDS.includes(id) || id === 'silver') return 'epica';
  if (id === 'onyx') return 'rara';
  const shop = TILE_SKINS.find((t) => t.id === id);
  return shop ? byPrice(shop.price) : 'comum';
}
/** Versão 3.4: as pedras da campanha (Pretas ao zerar, Prateadas ao zerar no difícil). */
export const BASE_SKINS = Object.freeze(['onyx', 'silver']);

/** Tudo o que a vendinha vende (pedras e molduras), com o preço em moedas. */
export const SHOP_ITEMS = Object.freeze([
  ...TILE_SKINS.map((t) => Object.freeze({ id: `pedra:${t.id}`, kind: 'pedra', skin: t.id, name: t.name, note: t.note, price: t.price })),
  ...SHOP_FRAMES.map((f) => Object.freeze({ id: `moldura:${f.level}`, kind: 'moldura', frame: f.level, name: f.name, dynamic: f.dynamic, price: f.price })),
  // versão 4.1: as roupas e os acessórios do personagem
  ...WEARABLES.map((w) => Object.freeze({ id: w.id, kind: 'veste', field: w.field, value: w.value, name: w.name, note: w.note, price: w.price })),
]);
/** Tudo o que pode estar na conta em `ownedItems`: o que a loja vende e o que sai dos baús. */
const SHOP_IDS = new Set([...SHOP_ITEMS.map((i) => i.id), ...LEGEND_FRAME_IDS.map((l) => `moldura:${l}`), ...LEGEND_SKIN_IDS.map((t) => `pedra:${t}`)]);
export const shopItemOf = (id) => SHOP_ITEMS.find((i) => i.id === id) ?? null;

/** As molduras que um nível já liberou. */
export const framesForLevel = (level) => FRAME_LEVELS.filter((l) => l <= level);

/** As mesas, da amistosa à pesada (aposta e multiplicador de XP). */
export const BET_TABLES = Object.freeze([
  { id: 'amistosa', name: 'AMISTOSA', amount: 0, xp: 1.0 },
  { id: 'baixa', name: 'MESA BAIXA', amount: 10, xp: 1.3 },
  { id: 'media', name: 'MESA MÉDIA', amount: 25, xp: 1.6 },
  { id: 'alta', name: 'MESA ALTA', amount: 50, xp: 2.2 },
  { id: 'pesada', name: 'MESA PESADA', amount: 100, xp: 3.0 },
  // versão 3.2: as duas mesas grandes
  { id: 'ouro', name: 'MESA OURO', amount: 500, xp: 4.0 },
  { id: 'bicheiro', name: 'MESA BICHEIRO', amount: 1000, xp: 5.0 },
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
  // versão 2.52: o que foi comprado na vendinha (só ids que existem, sem repetir)
  const ownedItems = Array.isArray(p.ownedItems) ? [...new Set(p.ownedItems.filter((id) => SHOP_IDS.has(id)))] : [];
  // versão 3.1: as dos desafios vencidos
  const challengeFrames = Array.isArray(p.challengeFrames) ? CHALLENGE_FRAME_IDS.filter((f) => p.challengeFrames.includes(f)) : [];
  // versão 4.1: a do criador (só pelo painel dev)
  const specialFrames = Array.isArray(p.specialFrames) ? CREATOR_FRAME_IDS.filter((f) => p.specialFrames.includes(f)) : [];
  const ownsFrame = (f) => unlockedFrames.includes(f) || challengeFrames.includes(f) || specialFrames.includes(f) || ((SHOP_FRAME_IDS.includes(f) || LEGEND_FRAME_IDS.includes(f)) && ownedItems.includes(`moldura:${f}`));
  const equipped = ownsFrame(p.equippedFrameLevel) ? p.equippedFrameLevel : 0;
  // versão 3.4: as Peças Pretas e Prateadas também se equipam aqui (quem confere se já abriram é
  // o pvp/OnlineSkin.jsx, que lê a campanha)
  // versão 4.0: as pedras dos desafios vencidos
  const challengeSkins = Array.isArray(p.challengeSkins) ? CHALLENGE_SKIN_IDS.filter((t) => p.challengeSkins.includes(t)) : [];
  const specialSkins = Array.isArray(p.specialSkins) ? CREATOR_SKIN_IDS.filter((t) => p.specialSkins.includes(t)) : [];
  const skin =
    BASE_SKINS.includes(p.equippedTileSkin) || ((TILE_SKIN_IDS.includes(p.equippedTileSkin) || LEGEND_SKIN_IDS.includes(p.equippedTileSkin)) && ownedItems.includes(`pedra:${p.equippedTileSkin}`)) || challengeSkins.includes(p.equippedTileSkin) || specialSkins.includes(p.equippedTileSkin) ? p.equippedTileSkin : null;
  const npc = typeof p.selectedNpcId === 'string' && p.selectedNpcId.length <= 32 ? p.selectedNpcId : DEFAULT_ONLINE_PROFILE.selectedNpcId;
  // versão 4.0: o personagem do criador (o código curto; sem ele, o jogo pede para criar)
  const char = isCharCode(p.char) ? p.char : null;
  // versão 4.1: quantos baús de cada tipo já abriu sem sair lendária (a garantia a cada 12)
  const chestPity = Object.fromEntries(Object.entries(p.chestPity && typeof p.chestPity === 'object' ? p.chestPity : {}).filter(([k, v]) => /^[a-z]{1,16}$/.test(k) && Number.isInteger(v) && v >= 0 && v < 1000));
  return { coins: clampInt(p.coins, 0, 1e9, START_COINS), level, xp, selectedNpcId: npc, equippedFrameLevel: equipped, unlockedFrames, ownedItems, equippedTileSkin: skin, challengeFrames, challengeSkins, specialFrames, specialSkins, char, chestPity };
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
 * O que a partida online rende (a conta do pedido):
 *   derrota: 15 de XP e perde a aposta (na amistosa, nada);
 *   vitória: base 60 no 1×1, 45 + 10 por jogador na roda; vezes o multiplicador da mesa; leva o
 *   pote (a aposta de cada um dos outros). Versão 3.0: na amistosa, só o XP (0 moedas).
 * `winners` (duplas): quantos dividem o pote (o pote dos perdedores é repartido entre eles).
 * `played` (versão 4.1): falso quando a vitória veio por W.O. antes de uma rodada inteira.
 */
export function calculateMatchReward({ won, mode, playerCount, betAmount, winners = 1, played = true }) {
  const bet = sanitizeBet(betAmount);
  const n = clampInt(playerCount, 2, 5, 2);
  if (!won) return { xp: 15, coinsDelta: bet === 0 ? 0 : -bet };
  const baseXp = mode === '1v1' ? 60 : 45 + n * 10;
  // versão 4.1: a vitória por W.O. sem nenhuma rodada jogada (o outro saiu antes) leva o pote, mas
  // o XP de uma derrota: sem isso, dois amigos trocavam W.O. na Mesa Bicheiro a 300 XP cada
  const xp = played ? Math.round(baseXp * betTableOf(bet).xp) : 15;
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

/**
 * Versão 3.0: o que cada partida da CAMPANHA rende na conta: vitória comum +45 XP e +8 moedas;
 * contra chefe +110 XP e +20 moedas; derrota +15 XP; zerar a campanha dá +40 moedas a mais.
 * Versão 3.1: as Peças Pretas (difícil) pagam ×1,5 e as Prateadas (inferno) ×2, no XP e nas
 * moedas (a derrota também).
 */
export const CAMPAIGN_REWARD = Object.freeze({ win: { xp: 45, coins: 8 }, boss: { xp: 110, coins: 20 }, loss: { xp: 15, coins: 0 }, clear: 40 });
export const MODE_REWARD_MULT = Object.freeze({ normal: 1, hard: 1.5, inferno: 2 });
export function campaignReward({ won, boss = false, runWon = false, mode = 'normal' }) {
  const k = MODE_REWARD_MULT[mode] ?? 1;
  if (!won) return { xp: Math.round(CAMPAIGN_REWARD.loss.xp * k), coinsDelta: 0 };
  const base = boss || runWon ? CAMPAIGN_REWARD.boss : CAMPAIGN_REWARD.win;
  return { xp: Math.round(base.xp * k), coinsDelta: Math.round((base.coins + (runWon ? CAMPAIGN_REWARD.clear : 0)) * k) };
}

/**
 * Versão 3.0: a PARTIDA RÁPIDA (o dominó clássico contra bots, fora da internet): vitória dá
 * 30 + 8 por jogador de XP e 6 + 2 por jogador de moedas; derrota, 10 de XP.
 */
export const QUICK_UNLOCK_LEVEL = 5;
export function quickMatchReward({ won, playerCount }) {
  const n = clampInt(playerCount, 2, 5, 2);
  if (!won) return { xp: 10, coinsDelta: 0 };
  return { xp: 30 + n * 8, coinsDelta: 6 + n * 2 };
}

/**
 * Versão 2.52: compra um item da vendinha. Devolve `{ ok, profile, reason }`: 'owned' (já é
 * seu), 'coins' (o saldo não cobre) ou 'unknown' (não existe). Comprou, já fica equipado.
 */
export function buyShopItem(profile, id) {
  const p = sanitizeOnlineProfile(profile);
  const item = shopItemOf(id);
  if (!item) return { ok: false, profile: p, reason: 'unknown' };
  if (p.ownedItems.includes(id)) return { ok: false, profile: p, reason: 'owned' };
  if (p.coins < item.price) return { ok: false, profile: p, reason: 'coins' };
  const next = { ...p, coins: p.coins - item.price, ownedItems: [...p.ownedItems, id] };
  if (item.kind === 'pedra') next.equippedTileSkin = item.skin;
  else if (item.kind === 'moldura') next.equippedFrameLevel = item.frame;
  return { ok: true, profile: sanitizeOnlineProfile(next), reason: null };
}

/** O que vai na rede sobre cada jogador (o retrato, o nível, a moldura e o saldo para a aposta). */
export function profilePayload(profile) {
  const p = sanitizeOnlineProfile(profile);
  return { level: p.level, npc: p.selectedNpcId, frame: p.equippedFrameLevel, coins: p.coins, ...(p.char ? { char: p.char } : {}) };
}

/** O que chegou da rede sobre um jogador (nível e moldura que façam sentido juntos). */
export function sanitizePeerProfile(raw) {
  const level = clampInt(raw?.level, 1, MAX_LEVEL, 1);
  // (as da vendinha valem em qualquer nível: foram compradas)
  const frame = (FRAME_LEVELS.includes(raw?.frame) && raw.frame <= level) || SHOP_FRAME_IDS.includes(raw?.frame) || CHALLENGE_FRAME_IDS.includes(raw?.frame) || CREATOR_FRAME_IDS.includes(raw?.frame) || LEGEND_FRAME_IDS.includes(raw?.frame) ? raw.frame : 0;
  const coins = clampInt(raw?.coins, 0, 1e9, 0);
  // versão 4.0: o personagem de cada um (o código; o que não vale fica de fora)
  const char = isCharCode(raw?.char) ? raw.char : null;
  return { level, frame, coins, char };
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
