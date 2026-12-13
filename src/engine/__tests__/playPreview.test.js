import { describe, expect, it } from 'vitest';
import { buildTioZeView, decideTioZeAction } from '../../ai/tioZeAI.js';
import { FULL_SET, createSeededRng, getPlayableMoves, getValidSides, shuffle } from '../dominoLogic.js';
import { createInitialState, gameReducer } from '../gameReducer.js';
import { NO_PREVIEW, previewFives, previewPlay, wetBonusFor } from '../playPreview.js';
import { requiredOpeningFor, rulesFor } from '../powers.js';

// Versão 1.1: o preview tático da jogada tem de bater com o que o reducer paga

const act = (state, type, extra = {}) => gameReducer(state, { type, ...extra });
const tile = (a, b, extra = {}) => ({ id: `${Math.min(a, b)}-${Math.max(a, b)}`, a, b, ...extra });
const rootBoard = (left, right) => ({ root: { id: `${Math.min(left, right)}-${Math.max(left, right)}`, a: left, b: right, left, right, seq: 0 }, left: [], right: [] });
const EMPTY = { root: null, left: [], right: [] };

describe('playPreview: a soma das pontas depois do encaixe', () => {
  it('soma as pontas depois da jogada e marca o múltiplo de 5', () => {
    const board = rootBoard(2, 3);
    // [3|5] na direita: 2 + 5 = 7 (nada)
    expect(previewPlay(tile(3, 5), board, 'right', {})).toEqual({ sum: 7, five: false });
    // [3|6] na direita deixa 2 + 6 = 8
    expect(previewPlay(tile(3, 6), board, 'right', {})).toEqual({ sum: 8, five: false });
    // [3|3] na direita: 2 + 3 = 5
    expect(previewPlay(tile(3, 3), board, 'right', {})).toEqual({ sum: 5, five: true });
    // não encaixa: null
    expect(previewPlay(tile(4, 4), board, 'left', {})).toBe(null);
  });

  it('a 1ª pedra (raiz) também conta, e soma zero não é múltiplo', () => {
    expect(previewPlay(tile(5, 5), EMPTY, 'root', {})).toEqual({ sum: 10, five: true });
    expect(previewPlay(tile(2, 3), EMPTY, 'root', {})).toEqual({ sum: 5, five: true });
    expect(previewPlay(tile(0, 0), EMPTY, 'root', {})).toEqual({ sum: 0, five: false });
    expect(previewPlay(tile(2, 3), EMPTY, 'left', {})).toBe(null);
  });

  it('previewFives devolve só as pontas que pontuam, com identidade estável quando nada pontua', () => {
    const board = rootBoard(5, 1);
    // [1|5]: na esquerda deixa 1 + 1 = 2; na direita deixa 5 + 5 = 10
    expect(previewFives(tile(1, 5), board, ['left', 'right'], {})).toEqual({ right: 10 });
    expect(previewFives(tile(1, 2), board, ['right'], {})).toBe(NO_PREVIEW);
    expect(previewFives(null, board, ['left'], {})).toBe(NO_PREVIEW);
    expect(previewFives(tile(1, 5), board, [], {})).toBe(NO_PREVIEW);
  });

  it('usa as regras de encaixe dos talismãs (curinga, Bucha de Aço, ±1, Dado de Osso)', () => {
    const board = rootBoard(4, 1);
    // curinga do Cristal na direita: o giro escolhido pelo motor prefere fechar o múltiplo
    expect(previewPlay(tile(2, 6), board, 'right', { wildSides: ['right'] })).toEqual({ sum: 10, five: true });
    expect(previewPlay(tile(0, 0), board, 'left', { steelZero: true })).toEqual({ sum: 1, five: false });
    // Borracha: [3|x] encaixa na ponta 4 (±1) e deixa x
    expect(previewPlay(tile(3, 6), board, 'left', { fuzzy: true })?.sum).toBe(7);
    // Dado de Osso: qualquer pedra entra na ponta 6 (o giro encosta o número mais perto do 6)
    expect(previewPlay(tile(1, 4), rootBoard(6, 0), 'left', { sixWild: true })).toEqual({ sum: 1, five: false });
  });

  it('Mesa Bêbada: a soma usa o número trocado da ponta que ficou', () => {
    const drunk = { ...rootBoard(2, 3), drunk: { right: 6 } };
    // [2|4] na esquerda deixa 4; a direita continua bêbada (6): 10
    expect(previewPlay(tile(2, 4), drunk, 'left', {})).toEqual({ sum: 10, five: true });
  });

  it('Mesa Úmida: o +1 só vale na 1ª pedra sua e só quando é ele que fecha', () => {
    const state = { tableMod: 'mesaUmida', fx: { wetUsed: false } };
    expect(wetBonusFor(state)).toBe(1);
    expect(wetBonusFor({ ...state, fx: { wetUsed: true } })).toBe(0);
    expect(wetBonusFor(state, 'tioZe')).toBe(0);
    expect(wetBonusFor({ tableMod: null, fx: {} })).toBe(0);
    const board = rootBoard(2, 3);
    // [2|6] na esquerda: 6 + 3 = 9, +1 = 10
    expect(previewPlay(tile(2, 6), board, 'left', {}, 1)).toEqual({ sum: 10, five: true });
    // múltiplo de verdade continua sem o +1
    expect(previewPlay(tile(3, 3), board, 'right', {}, 1)).toEqual({ sum: 5, five: true });
  });

  it('bate com o reducer em partidas inteiras (talismãs de encaixe e regras de mesa)', () => {
    const setups = [
      { tableMod: null, relics: [] },
      { tableMod: 'mesaUmida', relics: [] },
      { tableMod: 'mesaDesnivelada', relics: ['borracha'] },
      { tableMod: null, relics: ['buchaDeAco', 'dadoOsso'] },
      { tableMod: 'radioLigado', relics: ['borracha', 'dadoOsso'] },
    ];
    let checked = 0;
    let fives = 0;
    for (const [i, setup] of setups.entries()) {
      for (let seed = 1; seed <= 4; seed += 1) {
        const rng = createSeededRng(seed * 31 + i);
        let s = act(createInitialState(), 'START_DUEL', { seed, deck: shuffle(FULL_SET, rng), tableMod: setup.tableMod });
        s = { ...s, relics: { ...s.relics, player: [...setup.relics] } };
        for (let step = 0; step < 600; step += 1) {
          if (s.phase !== 'playing' && s.phase !== 'roundOver') break;
          if (s.phase === 'playing' && s.turn === 'player' && !s.pending) {
            const rules = rulesFor(s, 'player');
            const wet = wetBonusFor(s);
            for (const { tile: t, side } of getPlayableMoves(s.hands.player, s.board, requiredOpeningFor(s, 'player'), rules)) {
              const preview = previewPlay(t, s.board, side, rules, wet);
              const after = act(s, 'PLAY', { actor: 'player', tileId: t.id, side });
              const paid = after.events.find((e) => e.seq > s.seq && e.type === 'bonus5' && e.by === 'player');
              expect(preview.five).toBe(Boolean(paid));
              if (paid) {
                expect(preview.sum).toBe(paid.sum);
                fives += 1;
              }
              const fiveSides = previewFives(t, s.board, getValidSides(t, s.board, rules), rules, wet);
              expect(fiveSides[side] ?? null).toBe(paid ? paid.sum : null);
              checked += 1;
            }
          }
          let next;
          if (s.phase === 'roundOver') next = act(s, 'NEXT_ROUND', { deck: shuffle(FULL_SET, rng) });
          else if (s.pending?.type === 'drawChoice') next = act(s, 'DRAW_PICK', { tileId: s.pending.options[0].id });
          else if (s.pending?.type === 'discard') next = act(s, 'SKIP_DISCARD');
          else if (s.pending?.type === 'forcedPass') next = act(s, 'PASS', { actor: 'player' });
          else if (s.turn === 'tioZe') next = act(s, 'TIO_ZE_ACT');
          else next = gameReducer(s, decideTioZeAction(buildTioZeView(s, 'player')));
          if (next === s) break;
          s = next;
        }
      }
    }
    expect(checked).toBeGreaterThan(200);
    expect(fives).toBeGreaterThan(10);
  });
});
