import { beforeEach, describe, expect, it } from 'vitest';
import { fakeClock } from '../../pvp/__tests__/kit.js';
import { createTableSession } from '../tableSession.js';
import { TABLE_PROTOCOL, TMSG, makeTableMessage, validateTableMessage } from '../tableProtocol.js';
import { createStarNetwork } from './starKit.js';
import { claimMatchReward, getOnlineProfile, updateOnlineProfile } from '../../pvp/onlineProfile.js';
import { DEFAULT_ONLINE_PROFILE } from '../../engine/onlineProgression.js';

function setup({ bet = 0, guestCoins = 100 } = {}) {
  const clock = fakeClock();
  const net = createStarNetwork({ clock });
  const host = createTableSession({ role: 'host', code: 'ABCDE', me: { id: 'h', name: 'Ana', face: 'marquinhos', profile: { level: 12, frame: 10, coins: 300 } }, transport: net.host(), clock, config: { seats: 4, bet } });
  host.start();
  clock.advance(50);
  const guest = createTableSession({ role: 'guest', code: 'ABCDE', me: { id: 'g', name: 'Bia', face: 'neide', profile: { level: 7, frame: 5, coins: guestCoins } }, transport: net.guest(), clock });
  guest.start();
  clock.advance(200);
  return { clock, host, guest };
}

describe('versão 2.51: o perfil online na roda', () => {
  it('o protocolo é o 5 e o HELLO leva o perfil (nível, moldura, moedas)', () => {
    expect(TABLE_PROTOCOL).toBe(5);
    expect(validateTableMessage(makeTableMessage(TMSG.HELLO, { id: 'x', name: 'X', face: null, version: 5, profile: { level: 3, frame: 0, coins: 10 } }))).toBe(true);
    expect(validateTableMessage(makeTableMessage(TMSG.HELLO, { id: 'x', name: 'X', face: null, version: 5, profile: { level: 'a' } }))).toBe(false);
  });

  it('cada cadeira mostra o nível e a moldura de quem sentou', () => {
    const { host, guest } = setup();
    const seats = guest.getSnapshot().lobby.seats.filter(Boolean);
    expect(seats.find((s) => s.name === 'Ana')).toMatchObject({ level: 12, frame: 10 });
    expect(host.getSnapshot().lobby.seats.filter(Boolean).find((s) => s.name === 'Bia')).toMatchObject({ level: 7, frame: 5 });
  });

  it('a roda apostada recusa quem não tem o saldo da aposta', () => {
    const { guest } = setup({ bet: 50, guestCoins: 20 });
    expect(guest.getSnapshot().stage).toBe('error');
    expect(guest.getSnapshot().error).toBe('bet');
  });

  it('com o saldo, senta normal', () => {
    const { guest } = setup({ bet: 50, guestCoins: 60 });
    expect(guest.getSnapshot().stage).toBe('lobby');
    expect(guest.getSnapshot().lobby.config.bet).toBe(50);
  });
});

describe('versão 2.51: a recompensa paga uma vez só', () => {
  beforeEach(() => {
    globalThis.localStorage?.clear?.();
    updateOnlineProfile({ ...DEFAULT_ONLINE_PROFILE, unlockedFrames: [] });
  });

  it('vitória numa mesa de $25 com 3: +50 moedas e XP com ×1,6; pedir de novo não paga outra vez', () => {
    const a = claimMatchReward('teste:1', { won: true, mode: 'classic', playerCount: 3, betAmount: 25 });
    expect(a.coinsDelta).toBe(50);
    expect(a.xp).toBe(Math.round((45 + 30) * 1.6));
    expect(getOnlineProfile().coins).toBe(350);
    const b = claimMatchReward('teste:1', { won: true, mode: 'classic', playerCount: 3, betAmount: 25 });
    expect(b).toEqual(a);
    expect(getOnlineProfile().coins).toBe(350);
  });

  it('derrota apostada tira a aposta e dá 15 de XP', () => {
    const r = claimMatchReward('teste:2', { won: false, mode: '1v1', playerCount: 2, betAmount: 10 });
    expect(r).toMatchObject({ xp: 15, coinsDelta: -10 });
    expect(getOnlineProfile().coins).toBe(290);
  });
});

describe('versão 3.8: a foto do perfil na roda', () => {
  const PH = 'data:image/jpeg;base64,FOTO';
  it('a foto do HELLO vai para a cadeira, e o T_SEAT troca ou tira', () => {
    const clock = fakeClock();
    const net = createStarNetwork({ clock });
    const host = createTableSession({ role: 'host', code: 'ABCDE', me: { id: 'h', name: 'Ana', face: 'marquinhos', profile: { level: 12, frame: 10, coins: 300, photo: PH } }, transport: net.host(), clock, config: { seats: 4 } });
    host.start();
    clock.advance(50);
    const guest = createTableSession({ role: 'guest', code: 'ABCDE', me: { id: 'g', name: 'Bia', face: 'neide', profile: { level: 7, frame: 5, coins: 100, photo: 'https://fora.com/x.jpg' } }, transport: net.guest(), clock });
    guest.start();
    clock.advance(200);
    const seatOf = (s, name) => s.getSnapshot().lobby.seats.filter(Boolean).find((x) => x.name === name);
    expect(seatOf(guest, 'Ana').photo).toBe(PH);
    expect(seatOf(host, 'Bia').photo).toBe(null);
    guest.setPhoto(PH);
    clock.advance(100);
    expect(seatOf(host, 'Bia').photo).toBe(PH);
    guest.setPhoto(null);
    clock.advance(100);
    expect(seatOf(host, 'Bia').photo).toBe(null);
    host.setPhoto(null);
    clock.advance(100);
    expect(seatOf(guest, 'Ana').photo).toBe(null);
  });
});
