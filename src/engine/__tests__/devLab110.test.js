import { beforeEach, describe, expect, it } from 'vitest';
import { FULL_SET, boardTilesInOrder, classifyBatida, createSeededRng, getOpenEnds, getValidSides, isMultipleOfFive, placeTile, shuffle } from '../dominoLogic.js';
import { createInitialState, gameReducer } from '../gameReducer.js';
import { CHAIN_RELICS, hasFiveMove, labBlock, labScenario, rivalDrawNeeded } from '../devLab.js';
import { requiredOpeningFor, rulesFor } from '../powers.js';
import { juice } from '../juiceBus.js';
import { devFakePlay, devSetStreak, devStreakStep, registerStreakSetter, resetDevLabJuice } from '../devLabJuice.js';

const act = (s, type, extra = {}) => gameReducer(s, { type, ...extra });
const lab = (s, scenario, extra = {}) => act(s, 'DEV', { op: 'lab', scenario, ...extra });

/** Um duelo com o baralho embaralhado pela semente (vários para não depender de uma mesa só). */
function duel(seed = 7) {
  const deck = shuffle(FULL_SET.slice(), createSeededRng(seed));
  return act(createInitialState(), 'START_DUEL', { deck, seed });
}

/** O rival joga até ser a sua vez (ou a rodada acabar). */
function toMyTurn(s) {
  let next = s;
  for (let i = 0; i < 40 && next.phase === 'playing' && next.turn !== 'player'; i += 1) next = act(next, 'TIO_ZE_ACT');
  return next;
}

/** A partida já com a mesa aberta e na sua vez (a saída obrigatória jogada). */
function opened(seed) {
  let s = toMyTurn(duel(seed));
  if (!s.board.root) s = toMyTurn(myPlay(s));
  return s;
}

/** Joga a 1ª jogada válida sua (a que fecha múltiplo de 5, se tiver) e devolve a vez para você. */
function myPlay(s, wantFive = false) {
  const rules = rulesFor(s, 'player');
  const required = requiredOpeningFor(s, 'player');
  for (const t of s.hands.player) {
    if (required && t.id !== required) continue;
    for (const side of getValidSides(t, s.board, rules)) {
      if (wantFive && !isMultipleOfFive(placeTile(s.board, t, side, rules))) continue;
      return act(s, 'PLAY', { actor: 'player', tileId: t.id, side });
    }
  }
  return null;
}

/** Todas as pedras da partida (mesa, mãos e dorme), em ordem. */
const allIds = (s) => [...boardTilesInOrder(s.board), ...s.hands.player, ...s.hands.tioZe, ...s.boneyard].map((t) => t.id).sort();

function expectSameTiles(before, after) {
  const ids = allIds(after);
  expect(ids).toHaveLength(28);
  expect(new Set(ids).size).toBe(28);
  expect(ids).toEqual(allIds(before));
}

/** O que o laboratório nunca mexe (semente, rival, run, moedas, corações) continua igual. */
function expectUntouched(before, after, { hearts = true } = {}) {
  expect(after.seed).toEqual(before.seed);
  expect(after.rivalId).toBe(before.rivalId);
  expect(after.run).toEqual(before.run);
  expect(after.coins).toEqual(before.coins);
  expect(after.turn).toBe(before.turn);
  expect(after.round).toBe(before.round);
  if (hearts) expect(after.hearts).toEqual(before.hearts);
}

const SEEDS = [7, 11, 23, 42, 99];

describe('versão 1.1: o LABORATÓRIO 1.1 do painel DEV (cenários na partida)', () => {
  it('fora da partida, no online, no treino e na vez errada não faz nada', () => {
    const title = createInitialState();
    expect(lab(title, 'five')).toBe(title);
    const s = toMyTurn(duel());
    const online = { ...s, pvp: { host: true } };
    expect(labBlock(online)).toBeTruthy();
    expect(labScenario(online, { scenario: 'five' })).toBe(online);
    const tutorial = { ...s, tutorial: { step: 0 } };
    expect(labScenario(tutorial, { scenario: 'bucha' })).toBe(tutorial);
    const rivalTurn = { ...s, turn: 'tioZe' };
    expect(labScenario(rivalTurn, { scenario: 'chain' })).toBe(rivalTurn);
    expect(lab(s, 'inexistente')).toBe(s);
  });

  it('MÃO DE MÚLTIPLOS DE 5: a mão ganha jogadas que fecham múltiplo de 5, com as 28 pedras', () => {
    for (const seed of SEEDS) {
      const s = opened(seed);
      const after = lab(s, 'five');
      expect(hasFiveMove(after)).toBe(true);
      expect(after.hands.player).toHaveLength(s.hands.player.length);
      expect(after.hands.tioZe).toHaveLength(s.hands.tioZe.length);
      expect(after.board).toEqual(s.board);
      expectSameTiles(s, after);
      expectUntouched(s, after);
      // pronto de novo: nada a mudar
      expect(lab(after, 'five')).toBe(after);
    }
  });

  it('com a saída obrigatória na mesa vazia, a mão não é mexida (a pedra de saída manda)', () => {
    const s = toMyTurn(duel(7));
    expect(s.board.root).toBe(null);
    expect(requiredOpeningFor(s, 'player')).toBeTruthy();
    expect(lab(s, 'ensureFive')).toBe(s);
  });

  it('SEMPRE TEM MÚLTIPLO DE 5: três jogadas seguidas fechando múltiplo de 5 de verdade', () => {
    let s = opened(11);
    let fives = 0;
    for (let i = 0; i < 3 && s.phase === 'playing'; i += 1) {
      s = lab(s, 'ensureFive');
      expect(hasFiveMove(s)).toBe(true);
      const played = myPlay(s, true);
      expect(played).toBeTruthy();
      if (played.events.some((e) => e.type === 'bonus5' && e.by === 'player' && e.seq > s.seq)) fives += 1;
      s = toMyTurn(played);
      if (s.phase === 'playing') expectSameTiles(played, s);
    }
    expect(fives).toBe(3);
  });

  it('TALISMÃS DE CADEIA: 4 talismãs, mesa 5/5 e a [5|5] na mão; jogada dispara todos juntos', () => {
    for (const seed of SEEDS) {
      const s = toMyTurn(duel(seed));
      const after = lab(s, 'chain');
      expect(after.relics.player).toEqual(CHAIN_RELICS);
      const ends = getOpenEnds(after.board);
      expect([ends.left, ends.right]).toEqual([5, 5]);
      const key = after.hands.player.find((t) => t.a === 5 && t.b === 5);
      expect(key).toBeTruthy();
      expect(after.hands.player).toHaveLength(s.hands.player.length);
      expectSameTiles(s, after);
      const played = act(after, 'PLAY', { actor: 'player', tileId: key.id, side: 'right' });
      const procs = played.events.filter((e) => e.seq > after.seq && e.type === 'proc' && e.source === 'relic' && e.owner === 'player');
      expect(procs.map((e) => e.id).sort()).toEqual([...CHAIN_RELICS].sort());
      expect(played.events.some((e) => e.seq > after.seq && e.type === 'bonus5' && e.by === 'player')).toBe(true);
    }
  });

  it('COMPRA NO TALO: nada encaixa na mão e a 1ª do dorme encaixa fechando múltiplo de 5', () => {
    for (const seed of SEEDS) {
      const s = toMyTurn(duel(seed));
      const after = lab(s, 'talo');
      const rules = rulesFor(after, 'player');
      expect(after.hands.player.some((t) => getValidSides(t, after.board, rules).length)).toBe(false);
      expect(after.hands.player).toHaveLength(s.hands.player.length);
      expectSameTiles(s, after);
      const drawn = act(after, 'DRAW', { actor: 'player' });
      const fresh = drawn.hands.player.find((t) => !after.hands.player.some((h) => h.id === t.id));
      expect(fresh.id).toBe(after.boneyard[0].id);
      expect(hasFiveMove(drawn)).toBe(true);
    }
  });

  it('RIVAL COMPRA 3: sem encaixe na mão dele; o topo só encaixa na 3ª compra', () => {
    for (const seed of SEEDS) {
      const s = myPlay(opened(seed));
      if (!s || s.turn !== 'tioZe' || s.phase !== 'playing') continue;
      const rules = rulesFor(s, 'tioZe');
      const fit = (st, t) => getValidSides(t, st.board, rulesFor(st, 'tioZe')).length > 0;
      const k0 = lab(s, 'rivalDraw', { k: 0 });
      expect(k0.hands.tioZe.some((t) => fit(k0, t))).toBe(false);
      expect(fit(k0, k0.boneyard[0])).toBe(false);
      expect(rivalDrawNeeded(k0, 0)).toBe(false);
      expectSameTiles(s, k0);
      expectUntouched(s, k0);
      const k2 = lab(k0, 'rivalDraw', { k: 2 });
      expect(fit(k2, k2.boneyard[0])).toBe(true);
      expect(k2.hands.tioZe.some((t) => getValidSides(t, k2.board, rules).length)).toBe(false);
      expectSameTiles(s, k2);
      // na sua vez, não mexe
      expect(lab(toMyTurn(k2), 'rivalDraw', { k: 0 }).hands).toEqual(toMyTurn(k2).hands);
    }
  });

  it('o rival compra mesmo: 1ª e 2ª não servem (o motor anota as compras dele)', () => {
    let s = myPlay(opened(23));
    s = lab(s, 'rivalDraw', { k: 0 });
    const a = act(s, 'TIO_ZE_ACT');
    expect(a.events.some((e) => e.seq > s.seq && e.type === 'drawTile' && e.by === 'tioZe')).toBe(true);
  });

  it('BATIDA DE BUCHA e BATIDA CRUZADA: uma pedra na mão, que bate do jeito pedido', () => {
    for (const seed of SEEDS) {
      for (const kind of ['bucha', 'cruzada']) {
        const s = toMyTurn(duel(seed));
        const after = lab(s, kind);
        expect(after.hands.player).toHaveLength(1);
        expectSameTiles(s, after);
        const tile = after.hands.player[0];
        expect(classifyBatida(tile, getOpenEnds(after.board))).toBe(kind);
        const side = getValidSides(tile, after.board, rulesFor(after, 'player'))[0];
        const done = act(after, 'PLAY', { actor: 'player', tileId: tile.id, side });
        const end = done.events.find((e) => e.seq > after.seq && e.type === 'roundEnd');
        expect(end?.result?.kind).toBe(kind);
      }
    }
  });

  it('VIDA CRÍTICA e ÚLTIMA PEDRA', () => {
    const s = toMyTurn(duel(42));
    const crit = lab(s, 'critical');
    expect(crit.hearts.player).toBe(1);
    expect(crit.hearts.tioZe).toBe(s.hearts.tioZe);
    expect(lab(crit, 'critical')).toBe(crit);
    const last = lab(s, 'lastTile');
    expect(last.hands.player).toHaveLength(1);
    expectSameTiles(s, last);
    expectUntouched(s, last);
  });

  it('CADEIA DE TESTE: só os avisos dos talismãs no mesmo lote, nada mais muda', () => {
    const s = toMyTurn(duel(7));
    const after = lab(s, 'fakeChain');
    const procs = after.events.filter((e) => e.seq > s.seq && e.type === 'proc' && e.source === 'relic');
    expect(procs.length).toBeGreaterThanOrEqual(3);
    const strip = ({ events, seq, ...rest }) => rest; // eslint-disable-line no-unused-vars
    expect(strip(after)).toEqual(strip(s));
  });
});

describe('versão 1.1: os gatilhos diretos do LABORATÓRIO 1.1 (canal de efeitos)', () => {
  beforeEach(() => {
    juice.reset();
    resetDevLabJuice();
  });

  it('COMEÇAR SEQUÊNCIA EM Nx sem a frente sequência: emite streak { n, prev } e o pânico no 6x', () => {
    const got = [];
    juice.on('streak', (p) => got.push(['streak', p.n, p.prev]));
    juice.on('rival-panic', (p) => got.push(['panic', p.on]));
    devSetStreak(3);
    devSetStreak(6);
    devSetStreak(0);
    expect(got).toEqual([
      ['streak', 3, 0],
      ['streak', 6, 3],
      ['panic', true],
      ['streak', 0, 6],
      ['panic', false],
    ]);
  });

  it('com o setter da frente sequência registrado, é ele quem muda e emite', () => {
    const calls = [];
    const emitted = [];
    juice.on('streak', (p) => emitted.push(p.n));
    const off = registerStreakSetter((n) => calls.push(n));
    devSetStreak(5);
    expect(calls).toEqual([5]);
    expect(emitted).toEqual([]);
    off();
    devSetStreak(2);
    expect(emitted).toEqual([2]);
  });

  it('a jogada de mentira segue o contrato do play', () => {
    const got = [];
    juice.on('play', (p) => got.push(p));
    devFakePlay({ points: 20 });
    devStreakStep(4);
    expect(got[0]).toMatchObject({ actor: 'player', mine: true, points: 20, mult5: true, finish: null, mode: 'buxaria' });
    expect(got[1]).toMatchObject({ mine: true, mult5: true, streak: 4 });
  });
});
