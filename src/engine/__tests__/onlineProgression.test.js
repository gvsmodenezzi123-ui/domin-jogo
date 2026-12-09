import { describe, expect, it } from 'vitest';
import {
  BET_TABLES,
  DEFAULT_ONLINE_PROFILE,
  FRAMES,
  MAX_LEVEL,
  applyMatchReward,
  botProfile,
  calculateMatchReward,
  canAffordBet,
  getXpForNextLevel,
  loadOnlineProfile,
  sanitizeOnlineProfile,
  sanitizePeerProfile,
  saveOnlineProfile,
} from '../onlineProgression.js';

describe('Versão 2.51: o perfil online (level 1–50, moedas e molduras)', () => {
  it('começa com 300 moedas (versão 4.1), nível 1 e sem moldura', () => {
    // (versão 4.0: `char`, o personagem do criador, que ninguém tem antes de passar por ele)
    expect(DEFAULT_ONLINE_PROFILE).toEqual({ coins: 300, level: 1, xp: 0, selectedNpcId: 'default_npc', equippedFrameLevel: 0, unlockedFrames: [], ownedItems: [], equippedTileSkin: null, challengeFrames: [], challengeSkins: [], char: null });
    expect(loadOnlineProfile()).toEqual(sanitizeOnlineProfile(DEFAULT_ONLINE_PROFILE));
  });

  it('a conta do XP (versão 4.1: ~3x mais curta, o 50 com ~2.500 vitórias) e para no 50', () => {
    expect(getXpForNextLevel(1)).toBe(50);
    expect(getXpForNextLevel(2)).toBe(Math.max(50, Math.floor(34 * 2 ** 1.32)));
    expect(getXpForNextLevel(49)).toBe(Math.floor(34 * 49 ** 1.32));
    expect(getXpForNextLevel(50)).toBe(0);
    let total = 0;
    for (let l = 1; l < 50; l += 1) total += getXpForNextLevel(l);
    expect(total / 50).toBeGreaterThan(2000);
    expect(total / 50).toBeLessThan(3000);
  });

  it('dez molduras, uma a cada 5 níveis; só a de madeira é parada', () => {
    expect(FRAMES.map((f) => f.level)).toEqual([5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
    expect(FRAMES.filter((f) => !f.dynamic).map((f) => f.level)).toEqual([5]);
  });

  it('as mesas: amistosa sempre; as outras só com o saldo', () => {
    expect(BET_TABLES.map((b) => [b.amount, b.xp])).toEqual([
      [0, 1],
      [10, 1.3],
      [25, 1.6],
      [50, 2.2],
      [100, 3],
      [500, 4],
      [1000, 5],
    ]);
    expect(canAffordBet(999, 1000)).toBe(false);
    expect(calculateMatchReward({ won: true, mode: '1v1', playerCount: 2, betAmount: 1000 })).toEqual({ xp: 300, coinsDelta: 1000 });
    expect(calculateMatchReward({ won: false, mode: '1v1', playerCount: 2, betAmount: 500 })).toEqual({ xp: 15, coinsDelta: -500 });
    expect(canAffordBet(0, 0)).toBe(true);
    expect(canAffordBet(24, 25)).toBe(false);
    expect(canAffordBet(25, 25)).toBe(true);
  });

  it('a recompensa: derrota, vitória no 1×1 e na roda, e a amistosa', () => {
    expect(calculateMatchReward({ won: false, mode: '1v1', playerCount: 2, betAmount: 25 })).toEqual({ xp: 15, coinsDelta: -25 });
    expect(calculateMatchReward({ won: false, mode: 'classic', playerCount: 4, betAmount: 0 })).toEqual({ xp: 15, coinsDelta: 0 });
    expect(calculateMatchReward({ won: true, mode: '1v1', playerCount: 2, betAmount: 0 })).toEqual({ xp: 60, coinsDelta: 0 }); // versão 3.0: a amistosa só dá XP
    expect(calculateMatchReward({ won: true, mode: '1v1', playerCount: 2, betAmount: 50 })).toEqual({ xp: 132, coinsDelta: 50 });
    expect(calculateMatchReward({ won: true, mode: 'classic', playerCount: 4, betAmount: 10 })).toEqual({ xp: Math.round(85 * 1.3), coinsDelta: 30 });
    expect(calculateMatchReward({ won: true, mode: 'classic', playerCount: 5, betAmount: 100 })).toEqual({ xp: 285, coinsDelta: 400 });
    // duplas: os dois vencedores dividem o pote dos dois perdedores
    expect(calculateMatchReward({ won: true, mode: 'classic', playerCount: 4, betAmount: 10, winners: 2 }).coinsDelta).toBe(10);
  });

  it('sobe mais de um nível de uma vez e libera a moldura do 5', () => {
    const r = applyMatchReward(DEFAULT_ONLINE_PROFILE, { xp: getXpForNextLevel(1) + getXpForNextLevel(2) + getXpForNextLevel(3) + getXpForNextLevel(4) + 7, coinsDelta: 30 });
    expect(r.profile.level).toBe(5);
    expect(r.profile.xp).toBe(7);
    expect(r.levelsGained).toBe(4);
    expect(r.newFrames).toEqual([5]);
    expect(r.profile.unlockedFrames).toEqual([5]);
    expect(r.profile.coins).toBe(330);
  });

  it('no 50 o XP para e as moedas nunca ficam negativas', () => {
    const r = applyMatchReward({ ...DEFAULT_ONLINE_PROFILE, level: 49, coins: 5 }, { xp: 1e7, coinsDelta: -50 });
    expect(r.profile.level).toBe(MAX_LEVEL);
    expect(r.profile.xp).toBe(0);
    expect(r.profile.coins).toBe(0);
    expect(r.profile.unlockedFrames).toHaveLength(10);
  });

  it('não dá para equipar moldura que o nível não liberou', () => {
    expect(sanitizeOnlineProfile({ level: 7, equippedFrameLevel: 10 }).equippedFrameLevel).toBe(0);
    expect(sanitizeOnlineProfile({ level: 12, equippedFrameLevel: 10 }).equippedFrameLevel).toBe(10);
    // (versão 4.0: e o personagem do criador, que aqui não veio)
    expect(sanitizePeerProfile({ level: 3, frame: 50 })).toEqual({ level: 3, frame: 0, coins: 0, char: null });
  });

  it('grava e lê de volta; os bots têm nível fixo', () => {
    saveOnlineProfile({ ...DEFAULT_ONLINE_PROFILE, coins: 42, level: 11, equippedFrameLevel: 10, selectedNpcId: 'neide' });
    expect(loadOnlineProfile()).toMatchObject({ coins: 42, level: 11, equippedFrameLevel: 10, selectedNpcId: 'neide', unlockedFrames: [5, 10] });
    saveOnlineProfile(DEFAULT_ONLINE_PROFILE);
    expect(botProfile('Neide')).toEqual(botProfile('Neide'));
    expect(botProfile('Neide').level).toBeGreaterThanOrEqual(3);
  });
});

describe('Versão 2.52: a vendinha do online', () => {
  it('vende 10 pedras e 10 molduras (versão 3.4), de 500 a 1000 moedas', async () => {
    const { SHOP_ITEMS } = await import('../onlineProgression.js');
    expect(SHOP_ITEMS.filter((i) => i.kind === 'pedra')).toHaveLength(10);
    expect(SHOP_ITEMS.filter((i) => i.kind === 'moldura')).toHaveLength(10);
    // (versão 4.1: as roupas e acessórios do personagem vão de 300 a 1300)
    for (const i of SHOP_ITEMS.filter((it) => it.kind !== 'veste')) {
      expect(i.price).toBeGreaterThanOrEqual(500);
      expect(i.price).toBeLessThanOrEqual(1000);
    }
  });

  it('compra com o saldo, equipa na hora e não vende duas vezes', async () => {
    const { buyShopItem, sanitizeOnlineProfile } = await import('../onlineProgression.js');
    const rich = sanitizeOnlineProfile({ coins: 1200 });
    const a = buyShopItem(rich, 'pedra:jade');
    expect(a.ok).toBe(true);
    expect(a.profile.coins).toBe(450);
    expect(a.profile.equippedTileSkin).toBe('jade');
    expect(buyShopItem(a.profile, 'pedra:jade').reason).toBe('owned');
    expect(buyShopItem(a.profile, 'moldura:105').reason).toBe('coins');
    const b = buyShopItem(sanitizeOnlineProfile({ coins: 500 }), 'moldura:101');
    expect(b.profile).toMatchObject({ coins: 0, equippedFrameLevel: 101 });
  });

  it('não deixa equipar o que não comprou (nem pela rede, fora as molduras compradas)', async () => {
    const { sanitizeOnlineProfile, sanitizePeerProfile } = await import('../onlineProgression.js');
    expect(sanitizeOnlineProfile({ equippedTileSkin: 'neon', equippedFrameLevel: 104 })).toMatchObject({ equippedTileSkin: null, equippedFrameLevel: 0 });
    expect(sanitizePeerProfile({ level: 2, frame: 104 }).frame).toBe(104);
    expect(sanitizePeerProfile({ level: 2, frame: 30 }).frame).toBe(0);
    // versão 4.0: a Moldura do Criador chega pela rede (a sala de espera mostra)
    expect(sanitizePeerProfile({ level: 1, frame: 301 }).frame).toBe(301);
  });
});
