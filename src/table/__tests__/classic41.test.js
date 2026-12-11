import { describe, expect, it } from 'vitest';
import { createEmptyBoard, makeTile, placeTile, SIDES } from '../../engine/dominoLogic.js';
import { botAction, createTable, tableReducer, turnOptions } from '../tableEngine.js';

const t = (a, b) => makeTile(a, b);
const seatsOf = (n) => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, name: `P${i}` }));

function midRound({ n = 2, hands, board = [], boneyard = [], turn = 's0', hearts = 5 }) {
  let b = createEmptyBoard();
  board.forEach(([tile, side], i) => {
    b = placeTile(b, tile, i === 0 ? SIDES.ROOT : side);
  });
  const base = createTable({ seed: 1, seats: seatsOf(n), hearts, rules: { classic: true } });
  return { ...base, phase: 'playing', round: 1, hands, board: b, boneyard, turn };
}

describe('versão 4.1: o Clássico de verdade', () => {
  it('é o padrão da roda', () => {
    expect(createTable({ seed: 1, seats: seatsOf(2) }).rules.classic).toBe(true);
  });

  it('sem jogada, compra UMA de graça; não encaixou, passa de graça (versão 4.1.1)', () => {
    let s = midRound({ hands: { s0: [t(0, 0)], s1: [t(1, 1)] }, board: [[t(5, 6)]], boneyard: [t(2, 2), t(3, 3), t(4, 5)] });
    let o = turnOptions(s, 's0');
    expect(o.draw).toMatchObject({ allowed: true, cost: { type: 'free' } });
    expect(o.pass.allowed).toBe(false);
    s = tableReducer(s, { type: 'DRAW', seat: 's0' });
    o = turnOptions(s, 's0');
    expect(o.moves).toHaveLength(0);
    expect(o.draw.allowed).toBe(false);
    expect(o.pass).toMatchObject({ allowed: true, cost: 0 });
    expect(o.exhausted).toBe(true);
    const me = s.seats.find((x) => x.id === 's0');
    expect(me.coins).toBe(createTable({ seed: 1, seats: seatsOf(2), rules: { classic: true } }).seats[0].coins);
    expect(me.hearts).toBe(5);
    const passed = tableReducer(s, { type: 'PASS', seat: 's0' });
    expect(passed.turn).toBe('s1');
  });

  it('com jogada não compra nem passa (nada de passe pago)', () => {
    const s = midRound({ hands: { s0: [t(6, 1)], s1: [t(1, 1)] }, board: [[t(5, 6)]], boneyard: [t(2, 2)] });
    const o = turnOptions(s, 's0');
    expect(o.moves.length).toBeGreaterThan(0);
    expect(o.draw.allowed).toBe(false);
    expect(o.pass.allowed).toBe(false);
    expect(tableReducer(s, { type: 'DRAW', seat: 's0' })).toBe(s);
    expect(tableReducer(s, { type: 'PASS', seat: 's0' })).toBe(s);
  });

  it('sem jogada e sem dorme: passa de graça (e o bot também)', () => {
    const s = midRound({ hands: { s0: [t(0, 0)], s1: [t(1, 1), t(6, 2)] }, board: [[t(5, 6)]], boneyard: [] });
    const o = turnOptions(s, 's0');
    expect(o.pass).toMatchObject({ allowed: true, cost: 0 });
    expect(o.exhausted).toBe(true);
    expect(botAction(s, 's0')).toMatchObject({ type: 'PASS' });
  });

  it('a batida de bucha tira 2 corações (versão 4.1.1: o dano da batida vale no clássico)', () => {
    const s = midRound({ hands: { s0: [t(6, 6)], s1: [t(1, 2), t(3, 4)] }, board: [[t(5, 6)]], boneyard: [] });
    const done = tableReducer(s, { type: 'PLAY', seat: 's0', tileId: '6-6', side: 'right' });
    expect(done.phase).toMatch(/roundOver|matchOver/);
    expect(done.seats.find((x) => x.id === 's1').hearts).toBe(3);
  });
});
