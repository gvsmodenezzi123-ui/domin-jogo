import { describe, expect, it } from 'vitest';
import { CHALLENGES } from '../../data/meta.js';
import { createInitialState, gameReducer } from '../gameReducer.js';
import { shopPrice } from '../loadout.js';
import { applyBatidaDamage } from '../powers.js';
import { CHALLENGE_SKINS, CHALLENGE_FRAMES, sanitizeOnlineProfile, skinsForChallenges } from '../playerProgression.js';

const run = (challenge) => gameReducer(createInitialState(), { type: 'NEW_RUN', seed: 7, mode: 'normal', maleta: 'classica', challenge });
describe('versão 4.0: os desafios novos', () => {
  it('cinco desafios: três dão pedra, dois dão moldura de retrato', () => {
    const fresh = ['semDorme', 'luaCheia', 'mareAlta', 'leilao', 'madrugada'];
    for (const id of fresh) expect(CHALLENGES[id]).toBeTruthy();
    expect(CHALLENGE_SKINS.map((t) => t.challenge)).toEqual(['semDorme', 'luaCheia', 'mareAlta']);
    expect(CHALLENGE_FRAMES.filter((f) => f.level > 203).map((f) => f.challenge)).toEqual(['leilao', 'madrugada']);
    expect(skinsForChallenges(['mareAlta', 'semDorme'])).toEqual(['brasa', 'rio']);
  });

  it('a pedra do desafio só se equipa depois de vencido', () => {
    expect(sanitizeOnlineProfile({ equippedTileSkin: 'brasa' }).equippedTileSkin).toBe(null);
    expect(sanitizeOnlineProfile({ equippedTileSkin: 'brasa', challengeSkins: ['brasa', 'xyz'] })).toMatchObject({ equippedTileSkin: 'brasa', challengeSkins: ['brasa'] });
  });

  it('Leilão do Bicho: a loja cobra o dobro', () => {
    expect(shopPrice(run('leilao'), 10)).toBe(shopPrice(run(null), 10) * 2);
  });

  it('Lua Cheia: a batida de bucha fere em dobro (as outras não)', () => {
    const s = run('luaCheia');
    expect(applyBatidaDamage(s, 'player', 2, { a: 4, b: 4 }).damage).toBe(4);
    expect(applyBatidaDamage(s, 'player', 2, { a: 3, b: 4 }).damage).toBe(2);
    expect(applyBatidaDamage(run(null), 'player', 2, { a: 4, b: 4 }).damage).toBe(2);
  });
});
