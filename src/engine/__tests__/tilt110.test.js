import { describe, it, expect, beforeEach } from 'vitest';
import { juice } from '../juiceBus.js';
import { onTilt, tiltStart, tiltStep } from '../tiltWatch.js';
import { playPanic, playTilt } from '../sfx/tilt.js';
import { sweatSpots, tiltHits } from '../../components/RivalTilt.jsx';

const run = (events) => {
  let s = tiltStart();
  const fired = [];
  for (const [type, p] of events) {
    const r = tiltStep(s, type, p);
    s = r.state;
    if (r.fire) fired.push(r.fire);
  }
  return fired;
};

describe('versão 1.1: o tilt do rival', () => {
  beforeEach(() => juice.reset());

  it('10+ pontos numa jogada sua: o rival entra em tilt (a dele, não)', () => {
    expect(run([['play', { mine: true, points: 5 }]])).toEqual([]);
    expect(run([['play', { mine: true, points: 10 }]])).toEqual([{ who: 'opponent', why: 'points' }]);
    expect(run([['play', { mine: true, points: 15 }]])).toEqual([{ who: 'opponent', why: 'points' }]);
    expect(run([['play', { mine: false, actor: 'rival', points: 20 }]])).toEqual([]);
  });

  it('a sequência subindo para 4+ dispara; apagar ou repetir o número, não', () => {
    expect(run([['streak', { n: 3, prev: 2 }]])).toEqual([]);
    expect(run([['streak', { n: 4, prev: 3 }]])).toEqual([{ who: 'opponent', why: 'streak' }]);
    expect(run([['streak', { n: 0, prev: 5 }]])).toEqual([]);
    expect(run([['streak', { n: 5, prev: 5 }]])).toEqual([]);
  });

  it('3 compras seguidas do rival sem jogar disparam (de novo a cada 3); jogar ou rodada nova zera', () => {
    const d = (actor, count = 1) => ['draw', { actor, mine: false, count }];
    expect(run([d('rival'), d('rival')])).toEqual([]);
    expect(run([d('rival'), d('rival'), d('rival')])).toEqual([{ who: 'rival', why: 'draws' }]);
    expect(run([d('rival', 2), ['pass', { actor: 'rival' }], d('rival')])).toHaveLength(1);
    expect(run([d('rival', 2), ['play', { actor: 'rival', mine: false, points: 0 }], d('rival')])).toEqual([]);
    expect(run([d('rival', 2), ['round', { phase: 'start' }], d('rival')])).toEqual([]);
    expect(run([d('b2', 7)])).toEqual([{ who: 'b2', why: 'draws' }]);
    expect(run([d('b2', 3), d('b2', 3)])).toHaveLength(2);
    // as suas compras não contam
    expect(run([['draw', { actor: 'player', mine: true, count: 5 }]])).toEqual([]);
  });

  it('o canal: avisa o tilt e o pânico, e a rodada nova apaga o pânico', () => {
    const got = [];
    const off = onTilt((e) => got.push(e));
    juice.emit('play', { mine: true, points: 20 });
    juice.emit('rival-panic', { on: true });
    juice.emit('round', { phase: 'end' });
    off();
    expect(got[0]).toEqual({ fire: { who: 'opponent', why: 'points' }, panic: false });
    expect(got[1]).toEqual({ fire: null, panic: true });
    expect(got[2]).toEqual({ fire: null, panic: false });
  });

  it('na roda: a sua jogada pega o próximo; a compra pega quem comprou; no solo, sempre o rival', () => {
    expect(tiltHits({ who: 'opponent' })).toBe(true);
    expect(tiltHits({ who: 'b1' })).toBe(true);
    expect(tiltHits({ who: 'opponent' }, 'b1', true)).toBe(true);
    expect(tiltHits({ who: 'opponent' }, 'b2', false)).toBe(false);
    expect(tiltHits({ who: 'b2' }, 'b2', false)).toBe(true);
    expect(tiltHits({ who: 'b2' }, 'b1', true)).toBe(false);
  });

  it('as gotas nascem perto da testa, dentro do quadro, uma de cada lado (de frente) ou testa e nuca (de lado)', () => {
    for (const facing of [null, 'left', 'right']) {
      const spots = sweatSpots({ art: 'baiano', facing });
      expect(spots).toHaveLength(2);
      for (const p of spots) {
        expect(p.left).toBeGreaterThan(0);
        expect(p.left + p.w).toBeLessThan(100);
        expect(p.top).toBeGreaterThan(0);
        expect(p.top).toBeLessThan(facing ? 40 : 50);
      }
      if (!facing) {
        expect(spots[0].left).toBeGreaterThan(50);
        expect(spots[1].left + spots[1].w).toBeLessThan(50);
      }
    }
  });

  it('o som respeita o motor: sem contexto pronto não toca; pronto, usa a voz dele', () => {
    const calls = [];
    const fake = (ready) => ({ ready: () => ready, tone: (o) => calls.push(['tone', o]), noise: (o) => calls.push(['noise', o]) });
    playTilt(fake(false), 'baiano');
    expect(calls).toHaveLength(0);
    playTilt(fake(true), 'valdir');
    expect(calls.some(([k, o]) => k === 'tone' && o.type === 'sawtooth')).toBe(true);
    playPanic(fake(true), 'neide');
    expect(calls.length).toBeGreaterThan(4);
  });
});
