import { describe, expect, it } from 'vitest';
import { CHESTS, chestOdds, drawFrom, openChest, DUP_REFUND } from '../lootChest.js';
import { LEGEND_FRAME_IDS, LEGEND_SKIN_IDS, WEARABLES, frameRarity, sanitizeOnlineProfile, sanitizePeerProfile, skinRarity } from '../playerProgression.js';
import { PAID, decodeChar, encodeChar, randomChar, withoutLocked, DEFAULT_CHAR } from '../../character/charModel.js';

describe('versão 4.1: as lendárias, a raridade e o baú', () => {
  it('cinco pedras e cinco molduras lendárias; a raridade de tudo', () => {
    expect(LEGEND_SKIN_IDS).toHaveLength(5);
    expect(LEGEND_FRAME_IDS).toEqual([311, 312, 313, 314, 315]);
    for (const id of LEGEND_SKIN_IDS) expect(skinRarity(id)).toBe('lendaria');
    for (const l of LEGEND_FRAME_IDS) expect(frameRarity(l)).toBe('lendaria');
    expect(skinRarity('criador')).toBe('unica');
    expect(frameRarity(301)).toBe('unica');
    expect(frameRarity(5)).toBe('comum');
    expect(skinRarity('cobre')).toBe('comum');
    expect(skinRarity('gelo')).toBe('epica');
  });

  it('o Baú da Fênix: 2% a pedra, 3% a moldura, o resto roupas; as chances somam 100', () => {
    const chest = CHESTS[0];
    const odds = chestOdds(chest);
    expect(odds.reduce((a, o) => a + o.pct, 0)).toBeCloseTo(100, 0);
    expect(odds.find((o) => o.rarity === 'lendaria').pct).toBe(5);
    expect(chest.pool.filter((p) => p.rarity === 'lendaria').map((p) => p.id)).toEqual(['pedra:fenix', 'moldura:311']);
    expect(drawFrom(chest.pool, 0).id).toBe('pedra:fenix');
    expect(drawFrom(chest.pool, 0.999).kind).toBe('veste');
  });

  it('abrir paga, guarda o prêmio e o repetido vira moedas', () => {
    const p = sanitizeOnlineProfile({ coins: 500 });
    expect(CHESTS).toHaveLength(5);
    for (const c of CHESTS) {
      expect(c.price).toBe(500);
      expect(chestOdds(c).reduce((a, o) => a + o.pct, 0)).toBeCloseTo(100, 0);
    }
    const a = openChest(p, 'fenix', () => 0.03);
    expect(a.ok).toBe(true);
    expect(a.prize.id).toBe('moldura:311');
    expect(a.profile.coins).toBe(0);
    expect(a.profile.ownedItems).toContain('moldura:311');
    // a lendária vale para equipar e passa pela rede
    expect(sanitizeOnlineProfile({ ...a.profile, equippedFrameLevel: 311 }).equippedFrameLevel).toBe(311);
    expect(sanitizePeerProfile({ level: 3, frame: 311 }).frame).toBe(311);
    const b = openChest({ ...a.profile, coins: 500 }, 'fenix', () => 0.03);
    expect(b.duplicate).toBe(true);
    expect(b.profile.coins).toBe(DUP_REFUND.lendaria);
    expect(openChest(sanitizeOnlineProfile({ coins: 10 }), 'fenix').reason).toBe('coins');
    const s = openChest(p, 'fenix', () => 0);
    expect(sanitizeOnlineProfile({ ...s.profile, equippedTileSkin: 'fenix' }).equippedTileSkin).toBe('fenix');
  });

  it('as roupas da loja: no código do personagem, travadas para quem não tem, fora do sorteio', () => {
    expect(WEARABLES).toHaveLength(20);
    for (const w of WEARABLES) expect(PAID[w.field]).toContain(w.value);
    const st = { ...DEFAULT_CHAR, roupa: 'leather', chapeu: 'cowboy', oculos: 'shades', pescoco: 'cordao', fumo: 'toothpick' };
    expect(decodeChar(encodeChar(st)).roupa).toBe('leather');
    const locked = withoutLocked(st, ['veste:chapeu:cowboy']);
    expect(locked.chapeu).toBe('cowboy');
    expect(locked.roupa).toBe('shirt');
    expect(locked.fumo).toBe('none');
    for (let i = 0; i < 200; i += 1) {
      const r = randomChar();
      for (const [k, list] of Object.entries(PAID)) expect(list).not.toContain(r[k]);
    }
  });
});

describe('versão 4.1: a garantia de lendária', () => {
  it('o 20º baú seguido sem lendária traz uma que falta; a contagem zera', async () => {
    const { PITY_EVERY, pityLeft } = await import('../lootChest.js');
    let p = sanitizeOnlineProfile({ coins: 500 * 40 });
    let got = null;
    for (let i = 1; i <= PITY_EVERY; i += 1) {
      // sorteio sempre no fim do monte (uma comum)
      const r = openChest(p, 'fenix', () => 0.999);
      p = r.profile;
      if (r.prize.rarity === 'lendaria') {
        got = { i, pity: r.pity };
        break;
      }
    }
    expect(got).toEqual({ i: PITY_EVERY, pity: true });
    expect(pityLeft(p, 'fenix')).toBe(PITY_EVERY);
  });
});
