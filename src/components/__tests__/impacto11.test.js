import { describe, expect, it } from 'vitest';
import { afterHitstop, fiveAfter, freezeTable, hitstopLeft, hitstopMsFor, installHitstop, resetHitstop, takeFinaleHitstop } from '../hitstop.js';
import { digitPosition, leadOpacity, odometerMs } from '../odometerMath.js';
import { bestFive, noTaloPick } from '../noTalo.js';
import { juice } from '../../engine/juiceBus.js';
import { createEmptyBoard, makeTile, placeTile } from '../../engine/dominoLogic.js';

/** Um <html> de mentira: só o que o hitstop usa. */
function fakeDocument({ reduced = false } = {}) {
  const classes = new Set(reduced ? ['reduce-motion'] : []);
  globalThis.document = {
    documentElement: { classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) } },
    querySelectorAll: () => [],
  };
  return classes;
}

describe('versão 1.1 · impacto: hitstop', () => {
  it('decide o congelamento pela jogada (55 a 90 ms) e ignora a jogada comum', () => {
    expect(hitstopMsFor(null)).toBe(0);
    expect(hitstopMsFor({ mine: true, points: 5, streak: 2 })).toBe(0);
    expect(hitstopMsFor({ mine: true, points: 10, streak: 2 })).toBe(60);
    expect(hitstopMsFor({ mine: true, points: 0, isDouble: true })).toBe(0);
    expect(hitstopMsFor({ mine: true, points: 15 })).toBe(65);
    expect(hitstopMsFor({ mine: false, points: 30 })).toBe(75);
    expect(hitstopMsFor({ mine: true, points: 5, streak: 4 })).toBe(70);
    expect(hitstopMsFor({ mine: true, points: 5, streak: 6 })).toBe(90);
    // a sequência é do jogador: jogada do rival com a sua sequência alta não congela
    expect(hitstopMsFor({ mine: false, points: 5, streak: 6 })).toBe(0);
    expect(hitstopMsFor({ mine: false, finish: 'bucha' })).toBe(80);
    expect(hitstopMsFor({ mine: true, finish: 'cruzada' })).toBe(90);
    for (const p of [15, 20, 25, 30, 45, 60]) {
      const ms = hitstopMsFor({ mine: true, points: p });
      expect(ms).toBeGreaterThanOrEqual(55);
      expect(ms).toBeLessThanOrEqual(90);
    }
  });

  it('acha o múltiplo de 5 da jogada no lote de eventos (solo/duelo e roda)', () => {
    const placed = { type: 'tilePlaced', by: 'player', seq: 1 };
    const events = [placed, { type: 'bonus5', by: 'player', sum: 20 }, { type: 'tilePlaced', by: 'tioZe' }, { type: 'bonus5', by: 'tioZe', sum: 10 }];
    expect(fiveAfter(events, placed)?.sum).toBe(20);
    expect(fiveAfter(events, events[2])?.sum).toBe(10);
    const roda = [{ type: 'play', by: 's1' }, { type: 'five', by: 's1', amount: 2 }];
    expect(fiveAfter(roda, roda[0], { play: 'play', five: 'five' })).toBeTruthy();
    expect(fiveAfter([placed], placed)).toBeNull();
  });

  it('um contato só congela uma vez (o pedido logo depois só estica) e respeita o movimento reduzido', async () => {
    const classes = fakeDocument();
    resetHitstop();
    expect(freezeTable(60)).toBe(60);
    expect(classes.has('is-table-hitstop')).toBe(true);
    // o 'play' do mesmo contato chega depois: estica até 90 a partir do início, sem recomeçar
    const left = freezeTable(90);
    expect(left).toBeLessThanOrEqual(90);
    expect(left).toBeGreaterThan(60);
    let ran = false;
    afterHitstop(() => {
      ran = true;
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(ran).toBe(false);
    await new Promise((r) => setTimeout(r, 110));
    expect(ran).toBe(true);
    expect(classes.has('is-table-hitstop')).toBe(false);
    expect(hitstopLeft()).toBe(0);
    resetHitstop();
    fakeDocument({ reduced: true });
    expect(freezeTable(90)).toBe(0);
    delete globalThis.document;
  });

  it('escuta o canal: hitstop {ms} congela; batida de bucha/carretão espera a pancada final', () => {
    fakeDocument();
    resetHitstop();
    const off = installHitstop();
    juice.emit('play', { mine: true, finish: 'cruzada', points: 0, streak: 0 });
    expect(hitstopLeft()).toBe(0);
    expect(takeFinaleHitstop()).toBe(90);
    // armado uma vez só
    expect(takeFinaleHitstop(80)).toBe(80);
    juice.emit('hitstop', { ms: 70 });
    expect(hitstopLeft()).toBeGreaterThan(0);
    off();
    expect(hitstopLeft()).toBe(0);
    delete globalThis.document;
  });
});

describe('versão 1.1 · impacto: odômetro', () => {
  it('a fita da unidade gira solta e a dezena só anda no "vai um"', () => {
    expect(digitPosition(7, 0)).toBe(7);
    expect(digitPosition(7.5, 0)).toBeCloseTo(7.5);
    expect(digitPosition(15, 1)).toBe(1);
    expect(digitPosition(15.5, 1)).toBe(1);
    expect(digitPosition(19.5, 1)).toBeCloseTo(1.5);
    expect(digitPosition(99.5, 2)).toBeCloseTo(0.5);
    expect(digitPosition(123, 2)).toBe(1);
  });

  it('zero à esquerda some e a rolagem fica entre 350 e 600 ms', () => {
    expect(leadOpacity(7, 1)).toBe(0);
    expect(leadOpacity(9.5, 1)).toBeCloseTo(0.5);
    expect(leadOpacity(12, 1)).toBe(1);
    expect(leadOpacity(3, 0)).toBe(1);
    expect(odometerMs(5, 5)).toBe(0);
    for (const [a, b] of [[0, 1], [5, 20], [0, 999], [40, 3]]) {
      const ms = odometerMs(a, b);
      expect(ms).toBeGreaterThanOrEqual(350);
      expect(ms).toBeLessThanOrEqual(600);
    }
  });
});

describe('versão 1.1 · impacto: NO TALO!', () => {
  // mesa [3|4] com [4|6] na direita: pontas 3 e 6 (soma 9)
  let board = placeTile(createEmptyBoard(), makeTile(3, 4), 'root');
  board = placeTile(board, makeTile(4, 6), 'right');
  const old = [makeTile(0, 0), makeTile(1, 1)];
  const before = { ids: new Set(old.map((t) => t.id)), draws: 0, turn: true, playable: 0 };

  it('a pedra comprada que encaixa na hora é NO TALO, com o múltiplo de 5 quando fecha', () => {
    // [3|1] na ponta 3: deixa 1 + 6 = 7 (não fecha); [6|4] na ponta 6: 3 + 4 = 7; [6|2]: 3 + 2 = 5
    const t = makeTile(2, 6);
    expect(bestFive(t, board)).toBe(5);
    const hit = noTaloPick(before, { hand: [...old, t], board, playableIds: new Set([t.id]), isTurn: true, drawsThisTurn: 1 });
    expect(hit?.tile.id).toBe(t.id);
    expect(hit.five).toBe(5);
    const plain = makeTile(1, 3);
    const hit2 = noTaloPick(before, { hand: [...old, plain], board, playableIds: new Set([plain.id]), isTurn: true, drawsThisTurn: 1 });
    expect(hit2?.five).toBe(0);
  });

  it('não é NO TALO: comprou e não encaixa, já tinha jogada, não é a sua vez ou não houve compra', () => {
    const t = makeTile(2, 6);
    const now = { hand: [...old, t], board, playableIds: new Set([t.id]), isTurn: true, drawsThisTurn: 1 };
    expect(noTaloPick(before, { ...now, playableIds: new Set() })).toBeNull();
    expect(noTaloPick({ ...before, playable: 2 }, now)).toBeNull();
    expect(noTaloPick(before, { ...now, isTurn: false })).toBeNull();
    expect(noTaloPick(before, { ...now, drawsThisTurn: 0 })).toBeNull();
    expect(noTaloPick(null, now)).toBeNull();
    expect(noTaloPick(before, { ...now, board: createEmptyBoard() })).toBeNull();
  });
});
