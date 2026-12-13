import { describe, it, expect, beforeEach } from 'vitest';
import { juice } from '../juiceBus.js';
import { GAME_SPEEDS, getGameSpeed, setGameSpeed, cycleGameSpeed, scaleMs } from '../gameSpeed.js';

describe('versão 1.1: a base do pacote de gameplay', () => {
  beforeEach(() => {
    juice.reset();
    setGameSpeed(1);
  });

  it('o canal de eventos entrega, desliga e não deixa um efeito quebrado derrubar os outros', () => {
    const got = [];
    const off = juice.on('play', (p) => got.push(p.points));
    juice.on('play', () => {
      throw new Error('efeito quebrado');
    });
    const orig = console.error;
    console.error = () => {};
    juice.emit('play', { points: 10 });
    off();
    juice.emit('play', { points: 15 });
    console.error = orig;
    expect(got).toEqual([10]);
  });

  it('a velocidade anda 1x → 1.5x → 2x → 1x e encurta as esperas', () => {
    expect(GAME_SPEEDS).toEqual([1, 1.5, 2]);
    expect(getGameSpeed()).toBe(1);
    expect(scaleMs(900)).toBe(900);
    cycleGameSpeed();
    expect(scaleMs(900)).toBe(600);
    cycleGameSpeed();
    expect(scaleMs(900)).toBe(450);
    cycleGameSpeed();
    expect(getGameSpeed()).toBe(1);
    expect(setGameSpeed(3)).toBe(1);
  });
});
