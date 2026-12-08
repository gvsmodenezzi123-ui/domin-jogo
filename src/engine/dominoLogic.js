/**
 * Buxaria — motor matemático do dominó (duplo-seis, duelo 1x1).
 *
 * Tudo aqui é puro e imutável: as funções recebem estado e devolvem estado novo.
 *
 * Modelo da mesa:
 *   board.root  -> primeira pedra { id, a, b, left, right }
 *   board.left  -> pedras que saem da raiz para a esquerda, em ordem de colocação
 *   board.right -> pedras que saem da raiz para a direita, em ordem de colocação
 * Cada pedra de ramo é { id, a, b, inner, outer, seq }: `inner` encosta na pedra
 * anterior, `outer` é o valor que fica livre (a "rotação automática") e `seq` é
 * a ordem em que ela foi jogada. Pedras aprimoradas levam `enhancement`; encaixes
 * especiais (curinga, ±1, Bucha de Aço) levam `via`.
 */

import { mulberry32, shuffleWith } from './seedEngine.js';

export const MAX_PIP = 6;
export const HAND_SIZE = 7;
export const MAX_HEARTS = 5;
export const STARTING_COINS = 5;
export const MULTIPLE_OF_FIVE_BONUS = 3;

/** Dano por tipo de vitória na rodada. */
export const DAMAGE = Object.freeze({
  normal: 1,
  bucha: 2,
  duasPontas: 2,
  cruzada: 3,
  tranca: 1,
});

/**
 * Escada de compra por turno: 1ª grátis, 2ª custa $3, 3ª custa 1 coração.
 * Depois da 3ª compra o turno não permite comprar mais.
 */
export const DRAW_LADDER = Object.freeze([
  Object.freeze({ type: 'free', amount: 0 }),
  Object.freeze({ type: 'coins', amount: 3 }),
  Object.freeze({ type: 'heart', amount: 1 }),
]);

export const SIDES = Object.freeze({ ROOT: 'root', LEFT: 'left', RIGHT: 'right' });

// ---------------------------------------------------------------------------
// Pedras
// ---------------------------------------------------------------------------

export function tileId(a, b) {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return `${lo}-${hi}`;
}

export function makeTile(a, b) {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return Object.freeze({ id: tileId(lo, hi), a: lo, b: hi });
}

/** As 28 pedras do duplo-seis, ordenadas. */
export function createDoubleSixSet() {
  const tiles = [];
  for (let a = 0; a <= MAX_PIP; a += 1) {
    for (let b = a; b <= MAX_PIP; b += 1) {
      tiles.push(makeTile(a, b));
    }
  }
  return tiles;
}

export const FULL_SET = Object.freeze(createDoubleSixSet());
export const TOTAL_PIPS = FULL_SET.reduce((sum, t) => sum + t.a + t.b, 0);

/** Fisher–Yates. Não altera o array original (o mesmo do motor de sementes, engine/seedEngine.js). */
export const shuffle = (items, rng = Math.random) => shuffleWith(items, rng);

/** Gerador determinístico (Mulberry32 do motor de sementes): as seeds da run e dos testes. */
export const createSeededRng = mulberry32;

export const isDouble = (tile) => tile.a === tile.b;
export const pipSum = (tile) => tile.a + tile.b;
export const handSum = (hand) => hand.reduce((sum, t) => sum + pipSum(t), 0);
export const hasValue = (tile, value) => tile.a === value || tile.b === value;

export function sortHand(hand) {
  return hand.slice().sort((x, y) => x.a - y.a || x.b - y.b);
}

/** Distribui 7 pedras para cada lado; o resto vira o Dorme. */
export function dealFromDeck(deck) {
  if (!Array.isArray(deck) || deck.length !== FULL_SET.length) {
    throw new Error(`O baralho precisa ter ${FULL_SET.length} pedras.`);
  }
  const ids = new Set(deck.map((t) => t.id));
  if (ids.size !== FULL_SET.length) {
    throw new Error('O baralho tem pedras repetidas.');
  }
  return {
    hands: {
      player: sortHand(deck.slice(0, HAND_SIZE)),
      tioZe: sortHand(deck.slice(HAND_SIZE, HAND_SIZE * 2)),
    },
    boneyard: deck.slice(HAND_SIZE * 2),
  };
}

// ---------------------------------------------------------------------------
// Mesa
// ---------------------------------------------------------------------------

export function createEmptyBoard() {
  return { root: null, left: [], right: [] };
}

/** Todas as pedras na mesa, da ponta esquerda até a ponta direita. */
export function boardTilesInOrder(board) {
  if (!board.root) return [];
  return [...board.left.slice().reverse(), board.root, ...board.right];
}

export function boardTileCount(board) {
  return board.root ? 1 + board.left.length + board.right.length : 0;
}

/** Pontas abertas { left, right } ou null se a mesa está vazia. */
export function getOpenEnds(board) {
  if (!board.root) return null;
  // Mesa Bêbada (desafio, Patch 0.8.0): `board.drunk` troca o número de uma ponta até a
  // próxima pedra entrar nela
  const left = board.drunk?.left ?? (board.left.length ? board.left[board.left.length - 1].outer : board.root.left);
  const right = board.drunk?.right ?? (board.right.length ? board.right[board.right.length - 1].outer : board.root.right);
  return { left, right };
}

export function endsSum(board) {
  const ends = getOpenEnds(board);
  return ends ? ends.left + ends.right : 0;
}

/** Soma das pontas é múltiplo de 5 (zero não conta). */
export function isMultipleOfFive(board) {
  const sum = endsSum(board);
  return sum > 0 && sum % 5 === 0;
}

export const canPlayOn = (tile, endValue) => hasValue(tile, endValue);

/**
 * Regras extras de encaixe (relíquias e peças aprimoradas). Sem nada = dominó normal.
 *   frozenSides: pontas em que não se pode jogar (Chumbo, na vez do Tio Zé)
 *   wildSides:   pontas que aceitam qualquer número (Cristal, na sua próxima jogada)
 *   fuzzy:       aceita 1 número de diferença da ponta (Borracha Escolar)
 *   steelZero:   a [0|0] encaixa em qualquer ponta (Bucha de Aço)
 *   tilted:      Mesa Desnivelada (regra de mesa, Patch 0.9.4): a 1ª pedra de cada ponta tem
 *                de deixar número PAR na esquerda e ÍMPAR na direita
 *   noDoubles:   nenhuma bucha entra nesta vez (Taco de Sinuca Lascado do adversário, versão 1.4)
 */
export const BASE_RULES = Object.freeze({});

const otherSide = (side) => (side === SIDES.LEFT ? SIDES.RIGHT : SIDES.LEFT);

/**
 * Encaixe "forçado" (curinga ou ±1): escolhe o giro da pedra. Prefere fechar
 * múltiplo de 5, depois o lado que encosta mais perto do número da ponta.
 */
/** Mesa Desnivelada: o número que a pedra deixa na ponta (`outer`) serve? (só a 1ª pedra de cada ponta) */
const levelOk = (board, side, rules, outer) => !rules.tilted || board[side].length > 0 || outer % 2 === (side === SIDES.LEFT ? 0 : 1);

function forcedOrientation(tile, endValue, otherEnd, accepts) {
  const options = [
    { inner: tile.a, outer: tile.b },
    { inner: tile.b, outer: tile.a },
  ].filter((o) => accepts(o.inner));
  if (!options.length) return null;
  const fives = (o) => {
    const sum = o.outer + otherEnd;
    return sum > 0 && sum % 5 === 0 ? 1 : 0;
  };
  options.sort(
    (p, q) =>
      fives(q) - fives(p) || Math.abs(p.inner - endValue) - Math.abs(q.inner - endValue) || q.outer - p.outer,
  );
  return options[0];
}

/**
 * Como a pedra entra na ponta `side`: { inner, outer, via } ou null.
 * `via` diz o motivo: 'root' | 'match' | 'steel' | 'wild' | 'fuzzy' | 'six'.
 */
export function getPlacement(tile, board, side, rules = BASE_RULES) {
  const ends = getOpenEnds(board);
  if (!ends) return side === SIDES.ROOT ? { inner: tile.a, outer: tile.b, via: 'root' } : null;
  if (side !== SIDES.LEFT && side !== SIDES.RIGHT) return null;
  if (rules.frozenSides?.includes(side)) return null;
  // Taco de Sinuca Lascado (versão 1.4): nesta vez, bucha não entra
  if (rules.noDoubles && tile.a === tile.b) return null;
  const end = ends[side];
  // Mesa Desnivelada: nos encaixes "forçados" o giro já escolhe o lado que deixa a paridade certa
  const level = (outer) => levelOk(board, side, rules, outer);
  const exact = orientTile(tile, end);
  if (exact && level(exact.outer)) return { ...exact, via: 'match' };
  if (rules.steelZero && tile.a === 0 && tile.b === 0 && level(0)) return { inner: 0, outer: 0, via: 'steel' };
  const otherEnd = ends[otherSide(side)];
  const free = (inner) => level(inner === tile.a ? tile.b : tile.a);
  if (rules.wildSides?.includes(side)) {
    const wild = forcedOrientation(tile, end, otherEnd, free);
    return wild ? { ...wild, via: 'wild' } : null;
  }
  if (rules.fuzzy) {
    const near = forcedOrientation(tile, end, otherEnd, (v) => Math.abs(v - end) === 1 && free(v));
    if (near) return { ...near, via: 'fuzzy' };
  }
  // Dado de Osso Humano: toda pedra do dono conta como tendo um 6 (encaixa em ponta 6)
  if (rules.sixWild && end === 6) {
    const six = forcedOrientation(tile, end, otherEnd, free);
    return six ? { ...six, via: 'six' } : null;
  }
  return null;
}

/** Lados em que a pedra encaixa: ['root'] com a mesa vazia, ou 'left'/'right'. */
export function getValidSides(tile, board, rules = BASE_RULES) {
  if (!board.root) return [SIDES.ROOT];
  return [SIDES.LEFT, SIDES.RIGHT].filter((side) => getPlacement(tile, board, side, rules));
}

/** Gira a pedra para que `inner` encoste no valor da ponta. */
export function orientTile(tile, endValue) {
  if (tile.a === endValue) return { inner: tile.a, outer: tile.b };
  if (tile.b === endValue) return { inner: tile.b, outer: tile.a };
  return null;
}

/**
 * Coloca a pedra e devolve uma nova mesa. Lança erro se não encaixa.
 * A pedra leva junto o aprimoramento (`enhancement`), se tiver, e `meta`
 * (o reducer passa { by }: quem jogou).
 */
export function placeTile(board, tile, side, rules = BASE_RULES, meta = {}) {
  const extra = tile.enhancement ? { enhancement: tile.enhancement, ...meta } : { ...meta };
  if (!board.root) {
    if (side !== SIDES.ROOT) throw new Error('A primeira pedra deve ir na raiz.');
    return {
      root: { id: tile.id, a: tile.a, b: tile.b, left: tile.a, right: tile.b, seq: 0, ...extra },
      left: [],
      right: [],
    };
  }
  if (side !== SIDES.LEFT && side !== SIDES.RIGHT) {
    throw new Error(`Lado inválido: ${side}`);
  }
  const placement = getPlacement(tile, board, side, rules);
  if (!placement) {
    throw new Error(`A pedra ${tile.id} não encaixa na ponta ${side} (${getOpenEnds(board)[side]}).`);
  }
  const { inner, outer, via } = placement;
  // `seq` = ordem em que a pedra entrou na mesa (a raiz é 0). O layout da mesa
  // posiciona as pedras nessa ordem, então uma pedra nova nunca move as antigas.
  const placed = { id: tile.id, a: tile.a, b: tile.b, inner, outer, seq: boardTileCount(board), ...extra };
  if (via !== 'match') placed.via = via;
  const next = {
    root: board.root,
    left: side === SIDES.LEFT ? [...board.left, placed] : board.left,
    right: side === SIDES.RIGHT ? [...board.right, placed] : board.right,
  };
  // a pedra nova "acorda" a ponta bêbada onde entrou; a outra continua trocada
  if (board.drunk) {
    const rest = { ...board.drunk };
    delete rest[side];
    if (Object.keys(rest).length) next.drunk = rest;
  }
  return next;
}

/** Id da pedra que segura a ponta `side` (a raiz, se o ramo está vazio). */
export function endTileId(board, side) {
  if (!board.root) return null;
  const branch = board[side];
  return branch?.length ? branch[branch.length - 1].id : board.root.id;
}

/** Lista de jogadas possíveis [{ tile, side }] para uma mão. */
export function getPlayableMoves(hand, board, requiredTileId = null, rules = BASE_RULES) {
  const moves = [];
  for (const tile of hand) {
    if (requiredTileId && tile.id !== requiredTileId) continue;
    for (const side of getValidSides(tile, board, rules)) {
      moves.push({ tile, side });
    }
  }
  return moves;
}

export function hasAnyPlay(hand, board, rules = BASE_RULES) {
  if (!board.root) return hand.length > 0;
  return hand.some((t) => getValidSides(t, board, rules).length > 0);
}

/** Quantas pedras com o valor `value` já estão na mesa. */
export function countValueOnBoard(board, value) {
  return boardTilesInOrder(board).filter((t) => hasValue(t, value)).length;
}

/**
 * Tranca fechada: as duas pontas têm o mesmo número e as 7 pedras desse número
 * já estão na mesa. Ninguém consegue jogar, nem comprando.
 */
export function isTrancaFechada(board, pools = null) {
  const ends = getOpenEnds(board);
  if (!ends || ends.left !== ends.right) return false;
  // versão 4.1: com as mãos e o dorme à vista, "fechada" é nenhuma pedra do número fora da mesa (o
  // Canivete faz cópia de bucha e some com outra pedra: contar 7 na mesa falhava)
  if (pools) {
    const out = [...Object.values(pools.hands ?? {}).flat(), ...(pools.boneyard ?? [])];
    // (e quase todas na mesa: o Canivete some com no máximo uma de cada lado)
    return !out.some((t) => t && hasValue(t, ends.left)) && countValueOnBoard(board, ends.left) >= MAX_PIP - 1;
  }
  return countValueOnBoard(board, ends.left) >= MAX_PIP + 1;
}

/**
 * Validação de Tranca. Retorna o motivo ou null:
 *  - 'fechada': pontas iguais e esgotadas;
 *  - 'bloqueio': Dorme vazio e nenhum dos dois tem pedra que encaixe.
 * (A tranca por dois passes seguidos é tratada pelo controle de turno.)
 */
export function getTrancaReason({ board, hands, boneyard }, rules = {}) {
  if (!board.root) return null;
  // `rules` = poderes permanentes de cada lado (ex.: Bucha de Aço ainda encaixa numa mesa fechada)
  const stuck = () => !hasAnyPlay(hands.player, board, rules.player) && !hasAnyPlay(hands.tioZe, board, rules.tioZe);
  if (isTrancaFechada(board, { hands, boneyard }) && stuck()) return 'fechada';
  if (boneyard.length === 0 && stuck()) return 'bloqueio';
  return null;
}

// ---------------------------------------------------------------------------
// Batida, tranca e dano
// ---------------------------------------------------------------------------

/**
 * Tipo da batida feita com `tile`, dadas as pontas ANTES da jogada.
 *  - cruzada: a pedra casa com as duas pontas ao mesmo tempo (ex.: 3|5 em pontas 3 e 5,
 *    ou bucha 4|4 em pontas 4 e 4);
 *  - duasPontas (Patch 0.6.2, "Nas duas pontas!"): a pedra serve nas duas pontas, mas não
 *    fecha as duas (ex.: 4|2 em pontas 4 e 4: dava para bater de qualquer lado);
 *  - bucha: a última pedra é uma bucha (dupla);
 *  - normal: qualquer outra.
 */
export function classifyBatida(tile, endsBefore) {
  if (endsBefore) {
    const tileValues = [tile.a, tile.b].sort((x, y) => x - y);
    const endValues = [endsBefore.left, endsBefore.right].sort((x, y) => x - y);
    if (tileValues[0] === endValues[0] && tileValues[1] === endValues[1]) return 'cruzada';
    if (canPlayOn(tile, endsBefore.left) && canPlayOn(tile, endsBefore.right)) return 'duasPontas';
  }
  if (isDouble(tile)) return 'bucha';
  return 'normal';
}

export function batidaDamage(kind) {
  return DAMAGE[kind] ?? DAMAGE.normal;
}

/**
 * Resolve uma tranca: vence quem tem a MENOR soma de pontos na mão.
 * Empate = ninguém leva dano.
 */
export function resolveTranca(hands, tileValue = {}, offset = {}) {
  // `tileValue[seat]` troca o valor de cada pedra na contagem (ex.: Chave de Fenda: bucha vale 0)
  // `offset[seat]` mexe na soma toda (Balança de Açougue: −10), nunca abaixo de zero
  const sumFor = (seat) =>
    Math.max(0, hands[seat].reduce((sum, t) => sum + (tileValue[seat] ? tileValue[seat](t) : pipSum(t)), 0) + (offset[seat] ?? 0));
  const sums = { player: sumFor('player'), tioZe: sumFor('tioZe') };
  if (sums.player === sums.tioZe) {
    return { kind: 'tranca', winner: null, loser: null, damage: 0, sums };
  }
  const winner = sums.player < sums.tioZe ? 'player' : 'tioZe';
  const loser = winner === 'player' ? 'tioZe' : 'player';
  return { kind: 'tranca', winner, loser, damage: DAMAGE.tranca, sums };
}

// ---------------------------------------------------------------------------
// Abertura e compra
// ---------------------------------------------------------------------------

/**
 * Quem abre a rodada quando não há vencedor anterior: quem tiver a maior bucha.
 * Se ninguém tiver bucha, a pedra mais pesada (desempate pelo maior número).
 */
export function findOpening(hands) {
  let best = null;
  // qualquer bucha vence qualquer pedra comum
  const rank = (tile) => (isDouble(tile) ? 1000 + tile.a : pipSum(tile) * 10 + tile.b);
  for (const who of ['player', 'tioZe']) {
    for (const tile of hands[who]) {
      const r = rank(tile);
      if (!best || r > best.rank) best = { starter: who, tileId: tile.id, rank: r };
    }
  }
  return best ? { starter: best.starter, tileId: best.tileId } : null;
}

/** Custo da próxima compra no turno (ou null se o limite foi atingido). */
export function getDrawCost(drawsThisTurn) {
  return DRAW_LADDER[drawsThisTurn] ?? null;
}

/**
 * Verifica se a próxima compra é possível.
 * Comprar com coração exige um coração a mais do que o custo: a compra nunca mata.
 * `heartCost`: quantos corações custa a compra paga com coração (Pacto do Coveiro: 2).
 * `maxDraws`: compras permitidas no turno (Maleta Seca: 1).
 */
export function getDrawAvailability({ drawsThisTurn, boneyardCount, coins, hearts, heartCost = 1, maxDraws = DRAW_LADDER.length, coinCost = null }) {
  // `maxDraws`: Maleta Seca deixa 1 compra por turno
  const base = drawsThisTurn < maxDraws ? getDrawCost(drawsThisTurn) : null;
  // `coinCost`: a compra paga em moedas com outro preço (Fumaça Densa: $4)
  const cost =
    base?.type === 'heart' && heartCost !== base.amount
      ? { type: 'heart', amount: heartCost }
      : base?.type === 'coins' && coinCost != null && coinCost !== base.amount
        ? { type: 'coins', amount: coinCost }
        : base;
  if (boneyardCount <= 0) return { allowed: false, reason: 'empty', cost };
  if (!cost) return { allowed: false, reason: 'limit', cost: null };
  if (cost.type === 'coins' && coins < cost.amount) return { allowed: false, reason: 'coins', cost };
  if (cost.type === 'heart' && hearts <= cost.amount) return { allowed: false, reason: 'hearts', cost };
  return { allowed: true, reason: null, cost };
}

/** Taxa do passe voluntário: passar podendo jogar, sem ter comprado no turno. */
export const PASS_FEE = 3;

/**
 * Regra do botão PASSAR A VEZ no turno do jogador (Patch 0.5.4):
 * - Já comprou ao menos 1 pedra no turno: passa de graça.
 * - Nada encaixa e o dorme tem pedra: não passa; a 1ª compra (grátis) é obrigatória.
 * - Nada encaixa e o dorme secou: passa de graça (não há o que fazer).
 * - Tem jogada e não comprou: passe estratégico por $3 (sem saldo, bloqueado).
 *
 * Retorna `{ allowed, cost, reason }`, com `reason` em null | 'mustDraw' | 'coins'.
 */
export function getPassAvailability({ hasPlay, drawsThisTurn, boneyardCount, coins, fee = PASS_FEE }) {
  if (drawsThisTurn > 0) return { allowed: true, cost: 0, reason: null };
  if (!hasPlay) {
    return boneyardCount > 0 ? { allowed: false, cost: 0, reason: 'mustDraw' } : { allowed: true, cost: 0, reason: null };
  }
  // `fee`: o passe estratégico custa $3 (Moeda Furada: $1)
  if (coins < fee) return { allowed: false, cost: fee, reason: 'coins' };
  return { allowed: true, cost: fee, reason: null };
}

/**
 * Turno sem saída: já comprou, nada encaixa e não dá para comprar de novo
 * (3 compras feitas, dorme seco ou sem como pagar a próxima). O passe é automático.
 */
export function isTurnExhausted({ hasPlay, drawsThisTurn, drawAllowed }) {
  return !hasPlay && drawsThisTurn > 0 && !drawAllowed;
}
