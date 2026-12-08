import { describe, expect, it } from 'vitest';
import { createSession } from '../session.js';
import { createLoopbackNetwork } from '../transport.js';
import { duelDeck } from '../duelHost.js';
import { MSG, makeMessage } from '../protocol.js';
import { fakeClock, makeMatch } from './kit.js';

const inDuel = (m) => Boolean(m.host.getSnapshot().duel && !m.host.getSnapshot().duel.result && m.guest.getSnapshot().duel);

describe('versão 4.1: o online à prova de trapaça', () => {
  it('GAME_OVER do convidado só vale quando ele entrega a vitória', () => {
    const clock = fakeClock();
    const net = createLoopbackNetwork({ clock, delay: 10 });
    const host = createSession({ role: 'host', code: 'T', me: { id: 'a', name: 'Ana' }, transport: net.transport('host'), clock });
    const gt = net.transport('guest');
    const guest = createSession({ role: 'guest', code: 'T', me: { id: 'b', name: 'Bento' }, transport: gt, clock });
    host.start();
    guest.start();
    clock.advance(500);
    expect(host.getSnapshot().stage).toBe('maletas');
    // forjado: "b ganhou"
    gt.send(1, makeMessage(MSG.GAME_OVER, { winnerId: 'b', reason: 'hearts' }));
    clock.advance(100);
    expect(host.getSnapshot().stage).not.toBe('over');
    // desistência de verdade: "a ganhou"
    guest.quit();
    clock.advance(100);
    expect(host.getSnapshot().over).toMatchObject({ winnerId: 'a', reason: 'quit' });
  });

  it('o embaralho do duelo usa o sal secreto do anfitrião (a semente sozinha não refaz a mão)', () => {
    const plain = duelDeck(1234, 1, 1).map((t) => t.id).join(',');
    const salted = duelDeck(1234, 1, 1, 987654).map((t) => t.id).join(',');
    expect(salted).not.toBe(plain);
    // sem sal, o mesmo embaralho de antes (compatível)
    expect(duelDeck(1234, 1, 1, 0).map((t) => t.id).join(',')).toBe(plain);
  });

  it('o sal não vai pela rede: o espelho do convidado não carrega a semente do embaralho', () => {
    const m = makeMatch({ seed: 18 });
    let seen = null;
    m.run(undefined, 50, {
      during: () => {
        if (!seen && inDuel(m)) seen = JSON.stringify(m.guest.getSnapshot());
      },
    });
    const salt = m.host.snapshot().deckSalt;
    expect(salt).toBeTruthy();
    expect(seen.includes(String(salt))).toBe(false);
  });

  it('quem volta depois de mais de 60 s fora (o outro já levou o W.O.) não ganha de volta', () => {
    const clock = fakeClock();
    const net = createLoopbackNetwork({ clock, delay: 10 });
    const snap = {
      v: 1,
      role: 'guest',
      code: 'T',
      s: { stage: 'run', opp: { id: 'a', name: 'Ana' }, me: { id: 'b', name: 'Bento' }, seed: 5, duelCount: 1, closedDuelId: 0 },
      hostDuel: null,
      savedAt: clock.now() - 5 * 60 * 1000,
    };
    const guest = createSession({ role: 'guest', code: 'T', me: { id: 'b', name: 'Bento' }, transport: net.transport('guest'), clock, restore: snap });
    guest.start();
    expect(guest.getSnapshot().over).toMatchObject({ winnerId: 'a', reason: 'wo', self: true });
  });

  it('a queda não dá o tempo da vez de novo: o relógio volta de onde parou', () => {
    const m = makeMatch({ seed: 27 });
    let cut = false;
    let leftAtCut = null;
    let leftAfter = null;
    m.run(undefined, 50, {
      during: () => {
        const hd = m.host._hostDuel();
        if (!cut && inDuel(m) && hd?.actor === 'tioZe') {
          cut = true;
          leftAtCut = hd.deadline - m.clock.now();
          m.net.cut();
        }
        if (cut && leftAfter == null && m.host.getSnapshot().link === 'open' && hd?.pausedLeft == null && hd?.actor === 'tioZe') leftAfter = hd.deadline - m.clock.now();
      },
    });
    expect(cut).toBe(true);
    if (leftAfter != null) expect(leftAfter).toBeLessThanOrEqual(Math.max(leftAtCut, 5000) + 100);
  });
});

describe('versão 4.1: a aposta retida', () => {
  const mem = () => {
    const data = new Map();
    return {
      getItem: (k) => (data.has(k) ? data.get(k) : null),
      setItem: (k, v) => data.set(k, String(v)),
      removeItem: (k) => data.delete(k),
      key: (i) => [...data.keys()][i] ?? null,
      get length() {
        return data.size;
      },
    };
  };

  it('sai da carteira no começo, volta em dobro para quem ganha e não cobra duas vezes', async () => {
    const saved = globalThis.localStorage;
    globalThis.localStorage = mem();
    try {
      const op = await import('../onlineProfile.js');
      op.updateOnlineProfile({ coins: 500 });
      expect(op.holdStake('duelo:X:1', 100)).toBe(100);
      expect(op.holdStake('duelo:X:1', 100)).toBe(100); // voltar à mesa não cobra de novo
      expect(op.getOnlineProfile().coins).toBe(400);
      const win = op.claimMatchReward('duelo:X:1', { won: true, mode: '1v1', playerCount: 2, betAmount: 100, escrowKey: 'duelo:X:1' });
      expect(win.coinsDelta).toBe(200);
      expect(op.getOnlineProfile().coins).toBe(600);
      // quem perde não paga de novo (já pagou no começo)
      op.holdStake('duelo:X:2', 100);
      const lose = op.claimMatchReward('duelo:X:2', { won: false, mode: '1v1', playerCount: 2, betAmount: 100, escrowKey: 'duelo:X:2' });
      expect(lose.coinsDelta).toBe(0);
      expect(op.getOnlineProfile().coins).toBe(500);
      // noite sem vencedor: a aposta volta
      op.holdStake('duelo:X:3', 100);
      expect(op.refundStake('duelo:X:3')).toBe(100);
      expect(op.refundStake('duelo:X:3')).toBe(0);
      expect(op.getOnlineProfile().coins).toBe(500);
    } finally {
      globalThis.localStorage = saved;
    }
  });
});

describe('versão 4.1: a revanche', () => {
  it('os dois pedem e os dois ficam sabendo; quem sai desliga a revanche do outro', () => {
    const clock = fakeClock();
    const net = createLoopbackNetwork({ clock, delay: 10 });
    const host = createSession({ role: 'host', code: 'T', me: { id: 'a', name: 'Ana' }, transport: net.transport('host'), clock });
    const guest = createSession({ role: 'guest', code: 'T', me: { id: 'b', name: 'Bento' }, transport: net.transport('guest'), clock });
    host.start();
    guest.start();
    clock.advance(500);
    guest.quit();
    clock.advance(100);
    expect(host.getSnapshot().stage).toBe('over');
    expect(host.rematch(true)).toBe(true);
    clock.advance(100);
    expect(guest.getSnapshot().oppRematch).toBe(true);
    guest.rematch(true);
    clock.advance(100);
    expect(host.getSnapshot()).toMatchObject({ myRematch: true, oppRematch: true });
    guest.leave();
    clock.advance(100);
    expect(host.getSnapshot().oppLeft).toBe(true);
  });
});
