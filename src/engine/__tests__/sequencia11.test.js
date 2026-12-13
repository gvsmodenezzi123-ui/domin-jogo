import { describe, expect, it } from 'vitest';
import { FULL_SET, makeTile } from '../dominoLogic.js';
import { STREAK_PANIC, isFiveSum, isPanicStreak, nextFiveStreak, streakTier } from '../fiveStreak.js';
import { createInitialState, gameReducer } from '../gameReducer.js';
import { createJuiceDetector } from '../juiceDetector.js';
import { createTable, tableReducer, viewFor, botAction } from '../../table/tableEngine.js';
import { FIRE_H, FIRE_W, createFire, fireLook } from '../../components/pixelFire.js';

const t = (a, b) => makeTile(a, b);

/** Detector com um emissor que anota tudo. */
function spy() {
  const log = [];
  const detector = createJuiceDetector({ emit: (type, payload) => log.push({ type, ...payload }) });
  return { log, detector, of: (type) => log.filter((e) => e.type === type) };
}

/** Estado mínimo do gameReducer: só a lista numerada de eventos. */
function evState(events) {
  let seq = 0;
  const list = events.map((e) => ({ ...e, seq: (seq += 1) }));
  return (upTo = list.length) => ({ seq: upTo ? list[upTo - 1].seq : 0, events: list.slice(0, upTo) });
}

const play = (by, tileId, extra = {}) => ({ type: 'tilePlaced', by, tileId, side: 'right', double: false, ...extra });
const five = (by, sum) => ({ type: 'bonus5', by, sum, amount: 3 });

describe('versão 1.1: fiveStreak (lógica pura)', () => {
  it('soma 1 a cada jogada sua com múltiplo de 5', () => {
    let n = 0;
    n = nextFiveStreak(n, { type: 'play', mine: true, mult5: true });
    n = nextFiveStreak(n, { type: 'play', mine: true, mult5: true });
    expect(n).toBe(2);
  });

  it('zera quando a sua jogada seguinte não pontua', () => {
    expect(nextFiveStreak(3, { type: 'play', mine: true, mult5: false })).toBe(0);
  });

  it('zera quando você passa; o passe dos outros não mexe', () => {
    expect(nextFiveStreak(4, { type: 'pass', mine: true })).toBe(0);
    expect(nextFiveStreak(4, { type: 'pass', mine: false })).toBe(4);
  });

  it('zera na rodada nova', () => {
    expect(nextFiveStreak(5, { type: 'round' })).toBe(0);
  });

  it('jogada e compra dos outros não mexem', () => {
    expect(nextFiveStreak(2, { type: 'play', mine: false, mult5: false })).toBe(2);
    expect(nextFiveStreak(2, { type: 'play', mine: false, mult5: true })).toBe(2);
    expect(nextFiveStreak(2, { type: 'draw', mine: true })).toBe(2);
  });

  it('degrau visual vai de 0 a 7 (7x ou mais é o topo); pânico a partir de 6', () => {
    expect([0, 1, 6, 7, 12].map(streakTier)).toEqual([0, 1, 6, 7, 7]);
    expect(isPanicStreak(STREAK_PANIC - 1)).toBe(false);
    expect(isPanicStreak(STREAK_PANIC)).toBe(true);
    expect(isFiveSum(0)).toBe(false);
    expect(isFiveSum(15)).toBe(true);
    expect(isFiveSum(14)).toBe(false);
  });
});

describe('versão 1.1: detector de eventos (gameReducer)', () => {
  it('a mesa que já estava aberta não toca de novo; depois, cada jogada sai uma vez só', () => {
    const at = evState([{ type: 'roundStart' }, play('player', '5-5'), five('player', 10), play('tioZe', '5-4')]);
    const { detector, of } = spy();
    detector.feedGame(at(2), { scope: 'solo' });
    expect(of('play')).toHaveLength(0);
    detector.feedGame(at(3), { scope: 'solo' });
    detector.feedGame(at(4), { scope: 'solo' });
    detector.feedGame(at(4), { scope: 'solo' }); // re-render
    detector.feedGame(at(4), { scope: 'solo' }); // StrictMode
    expect(of('play').map((e) => e.tileId)).toEqual(['5-4']);
    expect(of('play')[0]).toMatchObject({ actor: 'rival', mine: false, mult5: false, points: 0, mode: 'buxaria' });
  });

  it('a jogada leva os pontos que o motor usou (bonus5.sum), o streak e a batida', () => {
    const at = evState([
      { type: 'roundStart' },
      play('player', '5-5', { double: true }),
      five('player', 11), // Mesa Úmida: o motor somou +1 e pagou com 11? usa o que o motor anotou
      play('tioZe', '5-1'),
      play('player', '1-4'),
      five('player', 15),
      play('tioZe', '4-0'),
      play('player', '0-6'),
      { type: 'roundEnd', result: { kind: 'normal', winner: 'player', lastTileId: '0-6' } },
    ]);
    const { detector, of } = spy();
    detector.feedGame(at(0), { scope: 'solo' });
    // cada ação do motor anota a pedra e o múltiplo de 5 juntos (uma leva por ação)
    for (const i of [1, 3, 4, 6, 7, 9]) detector.feedGame(at(i), { scope: 'solo' });
    const plays = of('play');
    expect(plays.map((e) => [e.actor, e.points, e.mult5, e.streak])).toEqual([
      ['player', 11, true, 1],
      ['rival', 0, false, 1],
      ['player', 15, true, 2],
      ['rival', 0, false, 2],
      ['player', 0, false, 0],
    ]);
    expect(plays[0].isDouble).toBe(true);
    expect(plays[4].finish).toBe('normal');
    expect(plays[0].finish).toBe(null);
    expect(of('streak').map((e) => [e.n, e.prev, e.reason])).toEqual([
      [1, 0, 'five'],
      [2, 1, 'five'],
      [0, 2, 'miss'],
    ]);
    expect(of('round').map((e) => e.phase)).toEqual(['start', 'end']);
  });

  it('passe seu zera (com o motivo), compras viram um evento só com a contagem', () => {
    const at = evState([
      play('player', '5-5'),
      five('player', 10),
      { type: 'drawTile', by: 'tioZe', n: 1 },
      { type: 'drawTile', by: 'tioZe', n: 2 },
      { type: 'drawTile', by: 'tioZe', n: 3 },
      { type: 'pass', by: 'tioZe' },
      { type: 'pass', by: 'player' },
    ]);
    const { detector, of } = spy();
    detector.feedGame(at(0), { scope: 'solo' });
    detector.feedGame(at(2), { scope: 'solo' });
    detector.feedGame(at(7), { scope: 'solo' });
    expect(of('draw')).toEqual([{ type: 'draw', actor: 'rival', mine: false, count: 3, turnTotal: 3 }]);
    expect(of('pass').map((e) => e.mine)).toEqual([false, true]);
    expect(of('streak').at(-1)).toMatchObject({ n: 0, prev: 1, reason: 'pass' });
  });

  it('6x liga o pânico do rival e ele desliga quando a sequência cai', () => {
    const events = [];
    for (let i = 0; i < 6; i += 1) events.push(play('player', `p${i}`), five('player', 10), play('tioZe', `r${i}`));
    events.push(play('player', 'x'));
    const at = evState(events);
    const { detector, of } = spy();
    detector.feedGame(at(0), { scope: 'solo' });
    for (let i = 1; i <= 6; i += 1) {
      detector.feedGame(at(i * 3 - 1), { scope: 'solo' });
      detector.feedGame(at(i * 3), { scope: 'solo' });
    }
    detector.feedGame(at(events.length), { scope: 'solo' });
    expect(of('rival-panic').map((e) => e.on)).toEqual([true, false]);
    expect(of('streak').filter((e) => e.n === 6)).toHaveLength(1);
  });

  it('rodada nova zera sem repetir; seq que volta (save) só realinha; escopo novo começa do zero', () => {
    const at = evState([play('player', 'a'), five('player', 5), { type: 'roundStart' }]);
    const { detector, of } = spy();
    detector.feedGame(at(0), { scope: 'solo' });
    detector.feedGame(at(2), { scope: 'solo' });
    expect(detector.streak).toBe(1);
    detector.feedGame(at(3), { scope: 'solo' });
    expect(detector.streak).toBe(0);
    expect(of('streak').at(-1).reason).toBe('round');
    const before = of('play').length;
    detector.feedGame(at(1), { scope: 'solo' }); // seq voltou: nada
    detector.feedGame(at(2), { scope: 'solo' }); // anda de novo a partir do realinhamento
    expect(of('play').length).toBe(before);
    detector.feedGame(at(3), { scope: 'duelo:2' }); // revanche: escopo novo, nada antigo sai
    expect(of('play').length).toBe(before);
  });

  it('dispose apaga a sequência (sem pânico preso)', () => {
    const events = [];
    for (let i = 0; i < 6; i += 1) events.push(play('player', `p${i}`), five('player', 10));
    const at = evState(events);
    const { detector, of } = spy();
    detector.feedGame(at(0));
    detector.feedGame(at(events.length));
    expect(detector.streak).toBe(6);
    detector.dispose();
    expect(of('rival-panic').at(-1).on).toBe(false);
    expect(of('streak').at(-1)).toMatchObject({ n: 0, reason: 'reset' });
  });

  it('com o gameReducer de verdade: a abertura com [5|5] é jogada sua com 10 pontos', () => {
    const player = [t(5, 5), t(0, 1), t(0, 2), t(1, 2), t(1, 3), t(2, 3), t(0, 3)];
    const tioZe = [t(1, 1), t(2, 2), t(0, 0), t(3, 3), t(1, 4), t(2, 4), t(0, 4)];
    const used = new Set([...player, ...tioZe].map((x) => x.id));
    const deck = [...player, ...tioZe, ...FULL_SET.filter((x) => !used.has(x.id))];
    const { detector, of } = spy();
    let s = createInitialState();
    detector.feedGame(s, { scope: 'solo' });
    s = gameReducer(s, { type: 'START_DUEL', deck });
    detector.feedGame(s, { scope: 'solo' });
    s = gameReducer(s, { type: 'PLAY', actor: 'player', tileId: '5-5', side: 'root' });
    detector.feedGame(s, { scope: 'solo' });
    detector.feedGame(s, { scope: 'solo' });
    expect(of('round')[0]).toEqual({ type: 'round', phase: 'start' });
    expect(of('play')).toHaveLength(1);
    expect(of('play')[0]).toMatchObject({ actor: 'player', mine: true, tileId: '5-5', isDouble: true, points: 10, mult5: true, streak: 1, mode: 'buxaria' });
    expect(of('streak')).toEqual([{ type: 'streak', n: 1, prev: 0, reason: 'five' }]);
  });
});

describe('versão 1.1: detector de eventos (roda)', () => {
  const seats = (n) => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, name: `C${i}`, bot: true }));

  it('uma partida de bots: cada jogada sai uma vez, a soma vem da mesa, só s0 tem sequência', () => {
    let s = createTable({ seed: 7, seats: seats(3), hearts: 2 });
    const { detector, of } = spy();
    const feed = () => {
      const v = viewFor(s, 's0');
      detector.feedTable(v, { me: 's0' });
      detector.feedTable(v, { me: 's0' }); // re-render
    };
    feed();
    let plays = 0;
    let fives = 0;
    let guard = 0;
    while (s.phase !== 'matchOver' && guard < 3000) {
      guard += 1;
      s = s.phase === 'roundOver' || s.phase === 'lobby' ? tableReducer(s, { type: 'START_ROUND' }) : tableReducer(s, botAction(s));
      if (s.events.some((e) => e.type === 'play')) plays += 1;
      feed();
    }
    const got = of('play');
    expect(got.length).toBe(plays);
    for (const e of got) {
      expect(e.mode).toBe('classico');
      expect(e.mult5 ? e.points % 5 === 0 && e.points > 0 : e.points === 0).toBe(true);
      if (e.mine && e.mult5) fives += 1;
    }
    expect(got.every((e) => e.mine === (e.actor === 's0'))).toBe(true);
    const ups = of('streak').filter((e) => e.reason === 'five').length;
    expect(ups).toBe(fives);
    expect(of('round').filter((e) => e.phase === 'start').length).toBeGreaterThan(0);
  });
});

describe('versão 1.1: o fogo em pixel art (motor sem DOM)', () => {
  it('cada degrau acima queima mais alto; 2x laranja, 3x a 6x azul, 7x+ dourado prismático', () => {
    expect(fireLook(2).palette).toBe('orange');
    expect([3, 4, 5, 6].map((n) => fireLook(n).palette)).toEqual(['blue', 'blue', 'blue', 'blue']);
    expect(fireLook(9)).toMatchObject({ palette: 'gold', prism: true });
    const height = (tier) => {
      let seed = 7;
      const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const f = createFire(FIRE_W, FIRE_H, rand);
      f.setTier(tier);
      let sum = 0;
      for (let k = 0; k < 160; k += 1) {
        f.step();
        if (k < 60) continue;
        let top = FIRE_H;
        for (let y = 0; y < FIRE_H; y += 1) if (f.buffer[y * FIRE_W + FIRE_W / 2] > 2) { top = y; break; }
        sum += FIRE_H - top;
      }
      return sum / 100;
    };
    expect(height(3)).toBeGreaterThan(height(2));
    expect(height(7)).toBeGreaterThan(height(3));
    expect(height(7)).toBeLessThanOrEqual(FIRE_H);
  });

  it('pinta todos os pixels do quadro (fundo transparente)', () => {
    const f = createFire();
    f.setTier(7);
    for (let k = 0; k < 40; k += 1) f.step();
    const px = new Uint32Array(FIRE_W * FIRE_H);
    f.paint(px);
    expect(px[0]).toBe(0);
    expect(px[(FIRE_H - 1) * FIRE_W + FIRE_W / 2]).not.toBe(0);
  });
});
