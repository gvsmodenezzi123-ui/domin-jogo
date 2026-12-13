/**
 * Versão 1.1 (pacote de gameplay, frente DEV): o LABORATÓRIO 1.1 do painel DEV. Arruma a partida
 * offline em andamento (solo e campanha) para testar de propósito as mecânicas novas: mão com
 * múltiplos de 5, talismãs que disparam juntos, compra no talo, rival comprando 3, batidas de
 * bucha e cruzada, vida crítica e última pedra.
 *
 * Só remexe as pedras que já estão na partida (a sua mão, a do rival, o dorme e a mesa): nada é
 * criado nem some, a contagem de pedras continua a mesma, o RNG da partida não é chamado e nada
 * disso entra no save além do que o painel DEV já fazia (os talismãs). Fora da partida, no online
 * (state.pvp) ou no treino do Vô Juca, toda ação devolve o mesmo estado. Quem não abre o painel
 * joga exatamente igual: o reducer só chega aqui pela ação { type: 'DEV', op: 'lab' }.
 */
import { SIDES, boardTilesInOrder, createEmptyBoard, getOpenEnds, getValidSides, isMultipleOfFive, makeTile, placeTile } from './dominoLogic.js';
import { dressTile, requiredOpeningFor, rulesFor } from './powers.js';
import { emit, patchFx, proc } from './effects.js';
import { relicSlotsFor } from './loadout.js';
import { RELIC_IDS, getRelic } from '../data/relics.js';

/**
 * Os talismãs da cadeia: todos disparam na mesma jogada da bucha [5|5] numa mesa com as duas
 * pontas 5 (pontas iguais: Anel e Taco; bucha numa ponta: Pano de Chão e Chapa de Fogão), e a
 * jogada ainda fecha 10 (múltiplo de 5). Nenhum depende de o rival ter dinheiro.
 */
export const CHAIN_RELICS = Object.freeze(['anel', 'taco', 'panoChao', 'chapaFogao']);
export const CHAIN_TILE = Object.freeze({ a: 5, b: 5 });

/** Os cenários (o `scenario` da ação) e se precisam da sua vez. */
export const LAB_SCENARIOS = Object.freeze({
  five: { myTurn: true },
  ensureFive: { myTurn: true },
  chain: { myTurn: true },
  talo: { myTurn: true },
  rivalDraw: { rivalTurn: true },
  bucha: { myTurn: true },
  cruzada: { myTurn: true },
  critical: {},
  lastTile: { myTurn: true },
  fakeChain: {},
});

/**
 * Por que o laboratório não pode mexer agora (ou null). Os rótulos vão direto para o painel.
 */
export function labBlock(state) {
  if (!state || state.phase !== 'playing') return 'SÓ DURANTE UMA PARTIDA';
  if (state.pvp) return 'NÃO FUNCIONA NO ONLINE';
  if (state.tutorial) return 'NÃO FUNCIONA NO TREINO';
  if (state.pending) return 'TERMINE A ESCOLHA DA MESA';
  return null;
}

// ---------------------------------------------------------------------------
// As pedras da partida, separadas por lugar (mão, mão do rival, dorme, mesa desmontada)
// ---------------------------------------------------------------------------

const ZONES = ['player', 'tioZe', 'boneyard', 'loose'];
/** Pedra voltando para o dorme: comum (as cópias do painel DEV ficam como estão). */
const plain = (t) => (t.id.includes('#') ? { id: t.id, a: t.a, b: t.b } : makeTile(t.a, t.b));

function zonesOf(state) {
  return { player: [...state.hands.player], tioZe: [...state.hands.tioZe], boneyard: [...state.boneyard], loose: [] };
}

function locate(z, id) {
  for (const zone of ZONES) {
    const i = z[zone].findIndex((t) => t.id === id);
    if (i >= 0) return { zone, i };
  }
  return null;
}

/** A pedra como ela fica no lugar novo (na mão: com o aprimoramento do baralho de quem tem). */
const dressFor = (state, zone, t) => (zone === 'player' || zone === 'tioZe' ? dressTile(state, zone, t) : plain(t));

/** Troca duas pedras de lugar (cada uma vai para a posição exata da outra). */
function swap(state, z, idA, idB) {
  const pa = locate(z, idA);
  const pb = locate(z, idB);
  if (!pa || !pb || idA === idB) return;
  const ta = z[pa.zone][pa.i];
  const tb = z[pb.zone][pb.i];
  z[pa.zone][pa.i] = dressFor(state, pa.zone, tb);
  z[pb.zone][pb.i] = dressFor(state, pb.zone, ta);
}

/** Tira a pedra de onde estiver (devolve a pedra crua ou null). */
function take(z, id) {
  const p = locate(z, id);
  if (!p) return null;
  return z[p.zone].splice(p.i, 1)[0];
}

/** Desmonta a mesa: as pedras dela vão para `loose` (no fim, para o fundo do dorme). */
function unmountBoard(state, z) {
  z.loose.push(...boardTilesInOrder(state.board).map((t) => plain(t)));
}

/** As pedras disponíveis para montar alguma coisa, na ordem de preferência. */
function pool(z, from, reserved) {
  return from.flatMap((zone) => z[zone].filter((t) => !reserved.has(t.id)));
}

// ---------------------------------------------------------------------------
// Encaixes
// ---------------------------------------------------------------------------

/** As somas que a pedra faz em cada ponta em que encaixa: [{ side, sum, five }]. */
export function playsOf(tile, board, rules) {
  const out = [];
  for (const side of getValidSides(tile, board, rules)) {
    try {
      const after = placeTile(board, tile, side, rules);
      const ends = getOpenEnds(after);
      out.push({ side, sum: ends.left + ends.right, five: isMultipleOfFive(after) });
    } catch {
      // não encaixa nesta ponta
    }
  }
  return out;
}

const fits = (tile, board, rules) => getValidSides(tile, board, rules).length > 0;
const closesFive = (tile, board, rules) => playsOf(tile, board, rules).some((p) => p.five);

/** Você tem agora pelo menos uma jogada que fecha múltiplo de 5? */
export function hasFiveMove(state) {
  const rules = rulesFor(state, 'player');
  const required = requiredOpeningFor(state, 'player');
  return state.hands.player.some((t) => (!required || t.id === required) && closesFive(t, state.board, rules));
}

// ---------------------------------------------------------------------------
// Montar uma mesa pequena com as pontas pedidas
// ---------------------------------------------------------------------------

/**
 * Um caminho de pedras de `from` até `to` (de minLen a maxLen pedras), só com as pedras de `list`.
 * Devolve [{ tile, value }] (value = o número que fica aberto depois dela) ou null.
 */
function findPath(list, from, to, minLen, maxLen) {
  const used = new Set();
  const path = [];
  let budget = 20000;
  const walk = (v) => {
    if (path.length >= minLen && v === to) return true;
    if (path.length >= maxLen || budget-- <= 0) return false;
    for (const t of list) {
      if (used.has(t.id)) continue;
      const next = t.a === v ? t.b : t.b === v ? t.a : null;
      if (next === null) continue;
      used.add(t.id);
      path.push({ tile: t, value: next });
      if (walk(next)) return true;
      path.pop();
      used.delete(t.id);
    }
    return false;
  };
  return walk(from) ? path.slice() : null;
}

/**
 * Monta a mesa com as pontas {L, R} (sem ordem) usando pedras do dorme e da mesa desmontada
 * (e, se faltar, da mão do rival, que é reposta com o dorme). Devolve a mesa ou null.
 */
function buildBoard(state, z, L, R, reserved, maxLen = 4) {
  for (const from of [['boneyard', 'loose'], ['boneyard', 'loose', 'tioZe']]) {
    const list = pool(z, from, reserved);
    // bucha na raiz serve para pontas iguais; senão, o caminho mais curto que existir
    let path = null;
    for (let len = 1; len <= maxLen && !path; len += 1) path = findPath(list, L, R, len, len);
    if (!path) continue;
    const rivalSize = z.tioZe.length;
    const tiles = path.map((p) => take(z, p.tile.id));
    // a mão do rival não encolhe: repõe com o dorme
    while (z.tioZe.length < rivalSize) {
      const refill = z.boneyard.findIndex((t) => !reserved.has(t.id));
      if (refill < 0) break;
      z.tioZe.push(dressTile(state, 'tioZe', z.boneyard.splice(refill, 1)[0]));
    }
    // a 1ª pedra vira a raiz como está; o resto do caminho cresce do lado que tem o número `L`
    const [root, ...rest] = tiles.map(plain);
    let board = placeTile(createEmptyBoard(), root, SIDES.ROOT, undefined, { by: 'tioZe' });
    // o caminho saiu de L: se a raiz deixou L à esquerda, o resto vai para a direita, e vice-versa
    const side = board.root.left === L ? SIDES.RIGHT : SIDES.LEFT;
    rest.forEach((t, i) => {
      board = placeTile(board, t, side, undefined, { by: i % 2 ? 'tioZe' : 'player' });
    });
    return board;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Fechar: as pedras voltam para o estado
// ---------------------------------------------------------------------------

function commit(state, z, scenario, { board = null } = {}) {
  let next = {
    ...state,
    hands: { player: z.player, tioZe: z.tioZe },
    // a mesa desmontada vai para o fundo do dorme
    boneyard: [...z.boneyard, ...z.loose],
  };
  if (board) {
    next = { ...next, board, openingTileId: null, consecutivePasses: 0 };
    next = patchFx(next, { frozen: { player: [], tioZe: [] }, wild: null, undo: null });
  }
  // a mão do rival mudou: o "antes" guardado pelo Relógio Quebrado não vale mais
  if (z.tioZe.some((t, i) => t !== state.hands.tioZe[i]) || z.tioZe.length !== state.hands.tioZe.length) next = patchFx(next, { undo: null });
  const all = [...next.hands.player, ...next.hands.tioZe];
  if (next.openingTileId && !all.some((t) => t.id === next.openingTileId)) next = { ...next, openingTileId: null };
  return emit(next, { type: 'dev', op: 'lab', scenario });
}

/** Põe a pedra `id` na sua mão, no lugar de `out` (que vai para onde a outra estava). */
function bringToHand(state, z, id, outId) {
  const p = locate(z, id);
  if (!p || p.zone === 'player') return;
  if (outId) {
    swap(state, z, id, outId);
    return;
  }
  const t = take(z, id);
  z.player.push(dressTile(state, 'player', t));
}

/** A pedra da sua mão que menos faz falta (a que não encaixa, senão a última). */
function spareOf(hand, board, rules, keep) {
  const free = hand.filter((t) => !keep.has(t.id));
  return free.find((t) => !fits(t, board, rules)) ?? free[free.length - 1] ?? null;
}

// ---------------------------------------------------------------------------
// Os cenários
// ---------------------------------------------------------------------------

/** Garante até `want` pedras na mão que fecham múltiplo de 5 agora (troca com o dorme ou o rival). */
function ensureFive(state, want, scenario) {
  if (requiredOpeningFor(state, 'player')) return state;
  const rules = rulesFor(state, 'player');
  const { board } = state;
  const z = zonesOf(state);
  const good = new Set(z.player.filter((t) => closesFive(t, board, rules)).map((t) => t.id));
  if (good.size >= want) return state;
  // as somas que a mão já faz não contam de novo: cada pedra nova traz um encaixe diferente
  const sums = new Set(z.player.flatMap((t) => playsOf(t, board, rules).filter((p) => p.five).map((p) => `${p.side}:${p.sum}`)));
  let changed = false;
  for (const zone of ['boneyard', 'tioZe']) {
    for (const cand of [...z[zone]]) {
      if (good.size >= want) break;
      const dressed = dressTile(state, 'player', cand);
      const plays = playsOf(dressed, board, rules).filter((p) => p.five);
      if (!plays.length) continue;
      const fresh = plays.some((p) => !sums.has(`${p.side}:${p.sum}`));
      if (!fresh && good.size > 0) continue;
      const out = spareOf(z.player, board, rules, good);
      if (!out) return state;
      swap(state, z, cand.id, out.id);
      good.add(cand.id);
      plays.forEach((p) => sums.add(`${p.side}:${p.sum}`));
      changed = true;
    }
  }
  return changed ? commit(state, z, scenario) : state;
}

/** Talismãs de cadeia: os 4 (ou quantos couberem) e a mesa 5/5 com a [5|5] na mão. */
function chainScenario(state) {
  const slots = relicSlotsFor(state);
  const relics = CHAIN_RELICS.filter((id) => getRelic(id)).slice(0, slots);
  const z = zonesOf(state);
  unmountBoard(state, z);
  const all = [...z.player, ...z.tioZe, ...z.boneyard, ...z.loose];
  const key = all.find((t) => t.a === CHAIN_TILE.a && t.b === CHAIN_TILE.b && !t.id.includes('#')) ?? all.find((t) => t.a === CHAIN_TILE.a && t.b === CHAIN_TILE.b);
  if (!key) return state;
  const reserved = new Set([key.id]);
  const board = buildBoard(state, z, CHAIN_TILE.a, CHAIN_TILE.a, reserved);
  if (!board) return state;
  const keyAt = locate(z, key.id);
  if (keyAt.zone !== 'player') {
    const out = spareOf(z.player, board, rulesFor({ ...state, board }, 'player'), reserved);
    bringToHand(state, z, key.id, out?.id ?? null);
  }
  // a Chapa de Fogão vale 1x por rodada: o laboratório libera de novo
  const used = { ...state.fx.used, player: state.fx.used.player.filter((id) => !relics.includes(id)) };
  let next = commit({ ...state, relics: { ...state.relics, player: relics } }, z, 'chain', { board });
  next = patchFx(next, { used, noDoubles: { ...(next.fx.noDoubles ?? {}), player: false } });
  return next;
}

/** Compra no talo: nada encaixa na sua mão e a 1ª do dorme encaixa (e fecha múltiplo de 5). */
function taloScenario(state) {
  const tryWith = (z, board, needFive) => {
    const rules = rulesFor({ ...state, board }, 'player');
    // a pedra do topo: a que encaixa e fecha múltiplo de 5 (sem ela, na última tentativa, a que só encaixa)
    const candidates = pool(z, ['boneyard', 'loose', 'tioZe'], new Set());
    const top = candidates.find((t) => closesFive(dressTile(state, 'player', t), board, rules)) ?? (needFive ? null : candidates.find((t) => fits(dressTile(state, 'player', t), board, rules)));
    if (!top) return false;
    // a sua mão sem nenhum encaixe: troca o que encaixa por pedras do dorme que não encaixam
    for (const t of [...z.player]) {
      if (!fits(t, board, rules)) continue;
      const repl = pool(z, ['boneyard', 'loose'], new Set([top.id])).find((c) => !fits(dressTile(state, 'player', c), board, rules));
      if (!repl) return false;
      swap(state, z, t.id, repl.id);
    }
    // a pedra boa vai para o topo do dorme (se estava com o rival, ele fica com uma do dorme no lugar)
    if (locate(z, top.id).zone === 'tioZe') {
      const repl = pool(z, ['boneyard', 'loose'], new Set([top.id]))[0];
      if (!repl) return false;
      swap(state, z, top.id, repl.id);
    }
    z.boneyard.unshift(plain(take(z, top.id)));
    return true;
  };
  // primeiro com a mesa de agora; se não der, uma mesa pequena nova
  for (const needFive of [true, false]) {
    if (state.board.root) {
      const z = zonesOf(state);
      if (tryWith(z, state.board, needFive)) return commit(state, z, 'talo');
    }
    for (const [L, R] of TALO_ENDS) {
      const z = zonesOf(state);
      unmountBoard(state, z);
      const board = buildBoard(state, z, L, R, new Set());
      if (board && tryWith(z, board, needFive)) return commit(state, z, 'talo', { board });
    }
  }
  return state;
}

/** As pontas das mesas pequenas do NO TALO (cada uma tem várias pedras que fecham múltiplo de 5). */
const TALO_ENDS = [[6, 4], [3, 2], [1, 4], [6, 6], [0, 5], [2, 2], [5, 3]];

/**
 * Rival compra 3 (passo a passo, na vez dele): a mão dele sem encaixe e o topo do dorme sem
 * encaixe até ele ter comprado 2; a partir da 3ª, a do topo encaixa. `k` = quantas ele já comprou.
 */
function rivalDrawScenario(state, k = 0) {
  const rules = rulesFor(state, 'tioZe');
  const { board } = state;
  if (!board.root) return state;
  const z = zonesOf(state);
  const fitsRival = (t) => fits(dressTile(state, 'tioZe', t), board, rules);
  const wantFit = k >= 2;
  let changed = false;
  // a 1ª do dorme: encaixa só quando for a 3ª compra
  const topOk = z.boneyard.length > 0 && fitsRival(z.boneyard[0]) === wantFit;
  let topId = z.boneyard[0]?.id ?? null;
  if (z.boneyard.length && !topOk) {
    const pick = z.boneyard.find((t, i) => i > 0 && fitsRival(t) === wantFit);
    if (pick) {
      const i = z.boneyard.findIndex((t) => t.id === pick.id);
      const [t] = z.boneyard.splice(i, 1);
      z.boneyard.unshift(t);
      topId = t.id;
      changed = true;
    }
    // (nenhuma do dorme serve para o topo: fica como está)
  }
  // a mão dele sem encaixe
  for (const t of [...z.tioZe]) {
    if (!fitsRival(t)) continue;
    const repl = z.boneyard.find((c) => c.id !== topId && !fitsRival(c));
    if (!repl) break;
    swap(state, z, t.id, repl.id);
    changed = true;
  }
  return changed ? commit(state, z, 'rivalDraw') : state;
}

/** O rival ainda tem encaixe ou o topo do dorme está errado para a compra `k`? */
export function rivalDrawNeeded(state, k = 0) {
  if (!state.board.root || !state.boneyard.length) return false;
  const rules = rulesFor(state, 'tioZe');
  const fitsRival = (t) => fits(dressTile(state, 'tioZe', t), state.board, rules);
  if (state.hands.tioZe.some(fitsRival)) return true;
  return fitsRival(state.boneyard[0]) !== k >= 2;
}

/** Batida de bucha / cruzada: a sua mão fica com uma pedra só, que bate do jeito pedido. */
function batidaScenario(state, kind) {
  // bucha [v|v] com pontas v e w (w ≠ v); cruzada [x|y] com pontas x e y (x ≠ y)
  const options = kind === 'bucha' ? [[5, 5, 0], [6, 6, 2], [4, 4, 1], [3, 3, 6], [2, 2, 5], [1, 1, 3], [0, 0, 4]].map(([a, b, w]) => ({ a, b, ends: [a, w] })) : [[3, 5], [2, 6], [1, 4], [0, 6], [4, 5], [1, 2]].map(([a, b]) => ({ a, b, ends: [a, b] }));
  for (const opt of options) {
    const z = zonesOf(state);
    unmountBoard(state, z);
    const all = [...z.player, ...z.tioZe, ...z.boneyard, ...z.loose];
    const key = all.find((t) => t.a === opt.a && t.b === opt.b && !t.id.includes('#'));
    if (!key) continue;
    const board = buildBoard(state, z, opt.ends[0], opt.ends[1], new Set([key.id]), kind === 'cruzada' ? 3 : 2);
    if (!board) continue;
    const ends = getOpenEnds(board);
    const endsOk = [ends.left, ends.right].sort().join() === [...opt.ends].sort().join();
    if (!endsOk) continue;
    // a sua mão vira só a pedra da batida; o resto vai para o fundo do dorme
    const keyTile = take(z, key.id);
    const rest = z.player.splice(0, z.player.length);
    z.player.push(dressTile(state, 'player', keyTile));
    z.boneyard.push(...rest.map(plain));
    const next = commit(state, z, kind, { board });
    // confere com as regras de verdade (talismãs e regra de mesa podem atrapalhar)
    if (!fits(next.hands.player[0], next.board, rulesFor(next, 'player'))) continue;
    return next;
  }
  return state;
}

/** Última pedra: a sua mão fica com uma pedra só (uma que encaixa, se tiver). */
function lastTileScenario(state) {
  if (state.hands.player.length <= 1) return state;
  const rules = rulesFor(state, 'player');
  const z = zonesOf(state);
  const keep = z.player.find((t) => fits(t, state.board, rules)) ?? z.player[0];
  const rest = z.player.filter((t) => t !== keep);
  z.player = [keep];
  z.boneyard.push(...rest.map(plain));
  return commit(state, z, 'lastTile');
}

/** Vida crítica: você fica com 1 coração. */
function criticalScenario(state) {
  if (state.hearts.player <= 1) return state;
  return emit({ ...state, hearts: { ...state.hearts, player: 1 } }, { type: 'dev', op: 'lab', scenario: 'critical' });
}

/**
 * Cadeia de teste: só os avisos de 3 talismãs no mesmo lote (os eventos 'proc' que a frente
 * cadeia lê). Nada mais muda: nem moedas, nem vidas, nem a mesa.
 */
const FAKE_CHAIN_TEXT = ['+$2', '−1♥ NO RIVAL', 'DANO 2→4', '+$3'];
function fakeChainScenario(state) {
  const mine = state.relics.player.filter((id) => getRelic(id));
  const ids = [...mine, ...RELIC_IDS.filter((id) => !mine.includes(id))].slice(0, Math.max(3, Math.min(4, mine.length)));
  let next = state;
  ids.forEach((id, i) => {
    next = proc(next, { source: 'relic', id, text: `${getRelic(id).short} (TESTE): ${FAKE_CHAIN_TEXT[i % FAKE_CHAIN_TEXT.length]}`, tone: 'player', owner: 'player' });
  });
  return next;
}

/** A ação { type: 'DEV', op: 'lab', scenario, k? } do reducer. */
export function labScenario(state, action) {
  const spec = LAB_SCENARIOS[action?.scenario];
  if (!spec || labBlock(state)) return state;
  if (spec.myTurn && state.turn !== 'player') return state;
  if (spec.rivalTurn && state.turn !== 'tioZe') return state;
  switch (action.scenario) {
    case 'five':
      return ensureFive(state, 3, 'five');
    case 'ensureFive':
      return ensureFive(state, 1, 'ensureFive');
    case 'chain':
      return chainScenario(state);
    case 'talo':
      return taloScenario(state);
    case 'rivalDraw':
      return rivalDrawScenario(state, action.k ?? 0);
    case 'bucha':
    case 'cruzada':
      return batidaScenario(state, action.scenario);
    case 'critical':
      return criticalScenario(state);
    case 'lastTile':
      return lastTileScenario(state);
    case 'fakeChain':
      return fakeChainScenario(state);
    default:
      return state;
  }
}
