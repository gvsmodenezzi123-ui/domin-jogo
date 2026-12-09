import { beforeEach, describe, expect, it } from 'vitest';
import { COIN_LEDGER_KEY, emptyLedger, ledgerTotals, loadCoinLedger, sanitizeLedger } from '../coinLedger.js';
import { LIFETIME_STATS_KEY, loadAccountStats, trackStatsEvents } from '../accountStats.js';
import { CHESTS, DUP_REFUND, PITY_EVERY, openChest } from '../lootChest.js';
import { DEFAULT_ONLINE_PROFILE, calculateMatchReward, sanitizeOnlineProfile } from '../playerProgression.js';
import { writeRaw } from '../storage.js';
import { buyItem, claimMatchReward, claimReward, getOnlineProfile, heldStake, heldStakeTotal, holdStake, openChestNow, refundStake, settleAbandonedStakes, updateOnlineProfile } from '../../pvp/onlineProfile.js';
import { redeemCode } from '../../pvp/redeemCodes.js';

// um localStorage de mentira (o Node não tem): os mesmos dados no arquivo inteiro
const data = new Map();
globalThis.localStorage = {
  getItem: (k) => (data.has(k) ? data.get(k) : null),
  setItem: (k, v) => data.set(k, String(v)),
  removeItem: (k) => data.delete(k),
  clear: () => data.clear(),
  key: (i) => [...data.keys()][i] ?? null,
  get length() {
    return data.size;
  },
};

const KEYS = [COIN_LEDGER_KEY, LIFETIME_STATS_KEY, 'buxaria:online:pagas', 'buxaria:online:pote', 'buxaria:online:perfil', 'buxaria:resgates'];
function reset(coins = 1000) {
  for (const k of KEYS) writeRaw(k, null);
  updateOnlineProfile({ ...DEFAULT_ONLINE_PROFILE, coins, ownedItems: [], chestPity: {} });
}
const book = () => loadCoinLedger();
const row = (dir, cat) => book()[dir][cat];

describe('versão 4.1: o livro-caixa das moedas da conta', () => {
  beforeEach(() => reset());

  it('abrir um baú anota o preço uma vez em BAÚS; o repetido anota o troco', () => {
    const a = openChestNow('fenix', () => 0.03); // a moldura lendária (nova)
    expect(a.ok).toBe(true);
    expect(getOnlineProfile().coins).toBe(500);
    expect(row('out', 'baus')).toEqual({ amount: 500, n: 1 });
    expect(row('in', 'troco')).toEqual({ amount: 0, n: 0 });
    const b = openChestNow('fenix', () => 0.03); // a mesma: repetida
    expect(b.duplicate).toBe(true);
    expect(getOnlineProfile().coins).toBe(DUP_REFUND.lendaria);
    expect(row('out', 'baus')).toEqual({ amount: 1000, n: 2 });
    expect(row('in', 'troco')).toEqual({ amount: DUP_REFUND.lendaria, n: 1 });
    // sem saldo: nada muda
    expect(openChestNow('fenix').ok).toBe(false);
    expect(row('out', 'baus').n).toBe(2);
    // o livro bate com a carteira
    expect(1000 + ledgerTotals(book()).net).toBe(getOnlineProfile().coins);
  });

  it('comprar na loja anota em LOJA; a compra recusada não anota', () => {
    expect(buyItem('pedra:cobre').ok).toBe(true);
    expect(buyItem('pedra:cobre').ok).toBe(false); // já é sua
    expect(buyItem('nao-existe').ok).toBe(false);
    expect(row('out', 'loja')).toEqual({ amount: 500, n: 1 });
    expect(getOnlineProfile().coins).toBe(500);
  });

  it('aposta retida + vitória: só o prêmio entra (a aposta que volta não conta em dobro)', () => {
    expect(holdStake('duelo:L:1', 100)).toBe(100);
    expect(heldStakeTotal()).toBe(100);
    expect(ledgerTotals(book())).toEqual({ in: 0, out: 0, net: 0 }); // retida ainda não é gasto
    const r = claimMatchReward('duelo:L:1', { won: true, mode: '1v1', playerCount: 2, betAmount: 100, escrowKey: 'duelo:L:1' });
    expect(r.coinsDelta).toBe(200);
    expect(getOnlineProfile().coins).toBe(1100);
    expect(row('in', 'apostas')).toEqual({ amount: 100, n: 1 });
    expect(row('out', 'apostas')).toEqual({ amount: 0, n: 0 });
    // pedir de novo não paga nem anota
    claimMatchReward('duelo:L:1', { won: true, mode: '1v1', playerCount: 2, betAmount: 100, escrowKey: 'duelo:L:1' });
    expect(getOnlineProfile().coins).toBe(1100);
    expect(row('in', 'apostas').n).toBe(1);
    expect(heldStakeTotal()).toBe(0);
  });

  it('aposta retida + derrota: a perda entra uma vez e não cobra de novo', () => {
    holdStake('duelo:L:2', 50);
    claimMatchReward('duelo:L:2', { won: false, mode: '1v1', playerCount: 2, betAmount: 50, escrowKey: 'duelo:L:2' });
    claimMatchReward('duelo:L:2', { won: false, mode: '1v1', playerCount: 2, betAmount: 50, escrowKey: 'duelo:L:2' });
    expect(getOnlineProfile().coins).toBe(950);
    expect(row('out', 'apostas')).toEqual({ amount: 50, n: 1 });
  });

  it('a aposta que voltou (noite sem vencedor) não entra no livro', () => {
    holdStake('duelo:L:3', 100);
    expect(refundStake('duelo:L:3')).toBe(100);
    expect(getOnlineProfile().coins).toBe(1000);
    expect(ledgerTotals(book())).toEqual({ in: 0, out: 0, net: 0 });
  });

  it('aposta já fechada não cobra uma segunda vez com outra chave (sair da roda depois do fim)', () => {
    holdStake('roda-pote:S:0', 25);
    claimMatchReward('roda:S:1:9:b', { won: false, mode: 'classic', playerCount: 3, betAmount: 25, escrowKey: 'roda-pote:S:0' });
    expect(getOnlineProfile().coins).toBe(975);
    // o botão SAIR com a mesma retenção (já fechada): antes cobrava os 25 outra vez
    claimMatchReward('roda:S:saiu', { won: false, mode: 'classic', playerCount: 3, betAmount: 25, escrowKey: 'roda-pote:S:0' });
    expect(getOnlineProfile().coins).toBe(975);
    // e nada de prêmio sem aposta: vitória com a retenção já fechada não paga
    claimMatchReward('roda:S:2:9:a', { won: true, mode: 'classic', playerCount: 3, betAmount: 25, escrowKey: 'roda-pote:S:0' });
    expect(getOnlineProfile().coins).toBe(975);
    expect(row('out', 'apostas')).toEqual({ amount: 25, n: 1 });
    expect(row('in', 'apostas').n).toBe(0);
  });

  it('com só parte da aposta retida, o prêmio é proporcional ao que arriscou', () => {
    updateOnlineProfile({ coins: 40 });
    expect(holdStake('duelo:L:4', 100)).toBe(40);
    claimMatchReward('duelo:L:4', { won: true, mode: '1v1', playerCount: 2, betAmount: 100, escrowKey: 'duelo:L:4' });
    expect(getOnlineProfile().coins).toBe(80);
    expect(row('in', 'apostas')).toEqual({ amount: 40, n: 1 });
  });

  it('a partida de antes da 4.1 (sem retenção) segue a conta antiga e anota o que mudou', () => {
    claimMatchReward('roda:V:1', { won: false, mode: '1v1', playerCount: 2, betAmount: 10 });
    claimMatchReward('roda:V:2', { won: true, mode: 'classic', playerCount: 3, betAmount: 25 });
    expect(getOnlineProfile().coins).toBe(1040);
    expect(row('out', 'apostas').amount).toBe(10);
    expect(row('in', 'apostas').amount).toBe(50);
  });

  it('a aposta abandonada (mais de 12 h sem fechar) entra como perdida, uma vez só', () => {
    holdStake('duelo:L:5', 100);
    const later = Date.now() + 13 * 3600 * 1000;
    expect(settleAbandonedStakes(Date.now())).toBe(0); // recente: ainda pode voltar
    expect(settleAbandonedStakes(later)).toBe(100);
    expect(settleAbandonedStakes(later)).toBe(0);
    expect(heldStake('duelo:L:5')).toBe(0);
    expect(row('out', 'apostas')).toEqual({ amount: 100, n: 1 });
    // se a mesa ainda assim voltar, não paga nada
    claimMatchReward('duelo:L:5', { won: true, mode: '1v1', playerCount: 2, betAmount: 100, escrowKey: 'duelo:L:5' });
    expect(getOnlineProfile().coins).toBe(900);
  });

  it('campanha, partida rápida e código caem cada um na sua linha', () => {
    claimReward('campanha:1:1:5:neide:v', { xp: 45, coinsDelta: 8 }, { won: true });
    claimReward('campanha:1:1:5:neide:v', { xp: 45, coinsDelta: 8 }, { won: true });
    claimReward('rapida:k:1:2:me', { xp: 46, coinsDelta: 10 }, { won: true });
    claimReward('campanha:1:2:9:tonho:d', { xp: 15, coinsDelta: 0 }, { won: false });
    expect(row('in', 'campanha')).toEqual({ amount: 8, n: 1 });
    expect(row('in', 'rapida')).toEqual({ amount: 10, n: 1 });
    expect(redeemCode('DELGADO').ok).toBe(true);
    expect(redeemCode('delgado').ok).toBe(false);
    expect(row('in', 'codigos')).toEqual({ amount: 5000, n: 1 });
    expect(getOnlineProfile().coins).toBe(1000 + 8 + 10 + 5000);
  });

  it('a conta fecha: saldo inicial + entrou − saiu − retida = saldo, numa sequência misturada', () => {
    reset(2000);
    let r = 7;
    const rand = () => {
      r = (r * 16807) % 2147483647;
      return r / 2147483647;
    };
    for (let i = 0; i < 40; i += 1) {
      const k = i % 6;
      if (k === 0) openChestNow(CHESTS[i % CHESTS.length].id, rand);
      else if (k === 1) claimReward(`campanha:s:${i}:1:x:v`, { xp: 10, coinsDelta: 20 }, { won: true });
      else if (k === 2) {
        holdStake(`duelo:M:${i}`, 50);
        claimMatchReward(`duelo:M:${i}`, { won: i % 4 === 2, mode: '1v1', playerCount: 2, betAmount: 50, escrowKey: `duelo:M:${i}` });
      } else if (k === 3) holdStake(`duelo:P:${i}`, 10); // fica na mesa
      else if (k === 4) buyItem(['pedra:cobre', 'veste:fumo:toothpick', 'moldura:101'][i % 3]);
      else refundStake(`duelo:P:${i - 2}`);
    }
    const t = ledgerTotals(book());
    expect(2000 + t.in - t.out - heldStakeTotal()).toBe(getOnlineProfile().coins);
  });

  it('o livro torto ou de outra versão vira zeros (sem NaN nem negativo)', () => {
    expect(sanitizeLedger(null)).toEqual(emptyLedger());
    const bad = sanitizeLedger({ in: { campanha: { amount: -5, n: 'x' }, inventada: { amount: 9, n: 1 } }, out: { baus: { amount: Infinity, n: 2.7 } } });
    expect(bad.in.campanha).toEqual({ amount: 0, n: 0 });
    expect(bad.in.inventada).toBeUndefined();
    expect(bad.out.baus).toEqual({ amount: 0, n: 2 });
    writeRaw(COIN_LEDGER_KEY, '{quebrado');
    expect(ledgerTotals(book())).toEqual({ in: 0, out: 0, net: 0 });
  });
});

describe('versão 4.1: a garantia do baú', () => {
  it('a lendária REPETIDA não zera a contagem; a nova zera', () => {
    const fenix = CHESTS.find((c) => c.id === 'fenix');
    const skin = fenix.pool.find((x) => x.kind === 'pedra');
    let p = sanitizeOnlineProfile({ coins: 100000, ownedItems: [skin.id], chestPity: { fenix: 10 } });
    const dup = openChest(p, 'fenix', () => 0); // a pedra (já tem): repetida
    expect(dup.duplicate).toBe(true);
    expect(dup.profile.chestPity.fenix).toBe(11);
    p = { ...dup.profile, chestPity: { fenix: PITY_EVERY - 1 } };
    const pity = openChest(p, 'fenix', () => 0.99);
    expect(pity.pity).toBe(true);
    expect(pity.prize.id).toBe('moldura:311');
    expect(pity.profile.chestPity.fenix).toBe(0);
    // com as duas na mão, a contagem fica parada em 0
    expect(openChest(pity.profile, 'fenix', () => 0.99).profile.chestPity.fenix).toBe(0);
  });
});

describe('versão 4.1: o $ das runs por origem', () => {
  beforeEach(() => writeRaw(LIFETIME_STATS_KEY, null));

  it('a compra do Barbante (drawPeek + drawTile escolhida) conta $3 uma vez só', () => {
    const cost = { type: 'coins', amount: 3 };
    trackStatsEvents([{ type: 'drawPeek', by: 'player', count: 2, cost }, { type: 'drawTile', by: 'player', tileId: '1-2', cost, picked: true }], {});
    expect(loadAccountStats().totalGoldSpent).toBe(3);
    expect(loadAccountStats().goldSpentBy).toEqual({ dorme: 3 });
  });

  it('cada $ cai na sua linha: gasto, ganho e o que o rival levou', () => {
    trackStatsEvents(
      [
        { type: 'coins', who: 'player', amount: -8, source: 'shop' },
        { type: 'coins', who: 'player', amount: -2, source: 'reroll' },
        { type: 'coins', who: 'player', amount: -12, source: 'market' },
        { type: 'coins', who: 'player', amount: -3, source: 'pass' },
        { type: 'coins', who: 'player', amount: -5, source: 'evento' },
        { type: 'coins', who: 'player', amount: -4, source: 'juros' },
        { type: 'coins', who: 'tioZe', amount: 4, source: 'juros' },
        { type: 'coins', who: 'player', amount: 10, source: 'prize' },
        { type: 'coins', who: 'player', amount: 2, source: 'cofrinho' },
        { type: 'coins', who: 'player', amount: 6, source: 'sell' },
        { type: 'coins', who: 'player', amount: 50, source: 'dev' },
      ],
      {},
    );
    const s = loadAccountStats();
    expect(s.totalGoldSpent).toBe(30);
    expect(s.goldSpentBy).toEqual({ loja: 10, mercado: 12, dorme: 3, eventos: 5 });
    expect(s.totalGoldTaken).toBe(4);
    expect(s.goldEarnedBy).toEqual({ premios: 10, talismas: 2, venda: 6 });
  });

  it('a carreira de antes da 4.1 carrega sem as linhas novas (zeradas, sem NaN)', () => {
    writeRaw(LIFETIME_STATS_KEY, JSON.stringify({ v: 1, runsStarted: 3, totalGoldSpent: 77, goldSpentBy: 'x', totalGoldTaken: -9 }));
    const s = loadAccountStats();
    expect(s.totalGoldSpent).toBe(77);
    expect(s.goldSpentBy).toEqual({});
    expect(s.goldEarnedBy).toEqual({});
    expect(s.totalGoldTaken).toBe(0);
  });
});

describe('versão 4.1: o W.O. sem rodada não vira fazenda de XP', () => {
  it('leva o pote, mas o XP de uma derrota; com rodada jogada, o XP cheio da mesa', () => {
    const wo = calculateMatchReward({ won: true, mode: '1v1', playerCount: 2, betAmount: 1000, played: false });
    expect(wo).toEqual({ xp: 15, coinsDelta: 1000 });
    expect(calculateMatchReward({ won: true, mode: '1v1', playerCount: 2, betAmount: 1000 })).toEqual({ xp: 300, coinsDelta: 1000 });
  });
});
