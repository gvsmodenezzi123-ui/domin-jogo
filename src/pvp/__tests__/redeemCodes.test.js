import { describe, expect, it } from 'vitest';
import { CHALLENGE_FRAME_IDS, MAX_LEVEL, SHOP_ITEMS } from '../../engine/playerProgression.js';
import { getOnlineProfile, updateOnlineProfile } from '../onlineProfile.js';
import { redeemCode } from '../redeemCodes.js';

describe('Versão 3.7: códigos de resgate', () => {
  it('recusa código inválido', () => {
    expect(redeemCode('qualquer')).toEqual({ ok: false, reason: 'invalid' });
  });

  it('DELGADO dá 5000 moedas uma vez só', () => {
    updateOnlineProfile({ coins: 100 });
    expect(redeemCode('  Delgado ').ok).toBe(true);
    expect(getOnlineProfile().coins).toBe(5100);
    expect(redeemCode('delgado')).toEqual({ ok: false, reason: 'used' });
    expect(getOnlineProfile().coins).toBe(5100);
  });

  it('BALNEÁRIO (com ou sem acento) libera nível 50, molduras e pedras', () => {
    expect(redeemCode('BALNEÁRIO').ok).toBe(true);
    const p = getOnlineProfile();
    expect(p.level).toBe(MAX_LEVEL);
    expect(p.ownedItems.length).toBe(SHOP_ITEMS.length);
    expect(p.challengeFrames).toEqual([...CHALLENGE_FRAME_IDS]);
    expect(redeemCode('balneario').reason).toBe('used');
  });
});
