import { describe, expect, it } from 'vitest';
import { CHALLENGE_FRAMES, QUICK_UNLOCK_LEVEL, calculateMatchReward, campaignReward, frameOf, framesForChallenges, quickMatchReward, sanitizeOnlineProfile, sanitizePeerProfile } from '../playerProgression.js';

describe('Versão 3.0: a progressão da conta inteira', () => {
  it('campanha: vitória +45 XP/+8, chefe +110/+20, derrota +15/0, zerar +40 a mais', () => {
    expect(campaignReward({ won: true })).toEqual({ xp: 45, coinsDelta: 8 });
    expect(campaignReward({ won: true, boss: true })).toEqual({ xp: 110, coinsDelta: 20 });
    expect(campaignReward({ won: false })).toEqual({ xp: 15, coinsDelta: 0 });
    expect(campaignReward({ won: true, boss: true, runWon: true })).toEqual({ xp: 110, coinsDelta: 60 });
  });

  it('partida rápida: 30 + 8n de XP e 6 + 2n moedas na vitória; derrota +10 XP', () => {
    expect(quickMatchReward({ won: true, playerCount: 2 })).toEqual({ xp: 46, coinsDelta: 10 });
    expect(quickMatchReward({ won: true, playerCount: 5 })).toEqual({ xp: 70, coinsDelta: 16 });
    expect(quickMatchReward({ won: false, playerCount: 4 })).toEqual({ xp: 10, coinsDelta: 0 });
    expect(QUICK_UNLOCK_LEVEL).toBe(5);
  });

  it('online: a amistosa só dá XP; moeda só com aposta', () => {
    expect(calculateMatchReward({ won: true, mode: 'classic', playerCount: 3, betAmount: 0 }).coinsDelta).toBe(0);
    expect(calculateMatchReward({ won: true, mode: '1v1', playerCount: 2, betAmount: 25 }).coinsDelta).toBe(25);
  });
});

describe('Versão 3.1: dificuldade paga mais e os desafios dão moldura', () => {
  it('Peças Pretas ×1,5 e Prateadas ×2 no XP e nas moedas', () => {
    expect(campaignReward({ won: true, mode: 'hard' })).toEqual({ xp: 68, coinsDelta: 12 });
    expect(campaignReward({ won: true, mode: 'inferno' })).toEqual({ xp: 90, coinsDelta: 16 });
    expect(campaignReward({ won: true, boss: true, runWon: true, mode: 'inferno' })).toEqual({ xp: 220, coinsDelta: 120 });
    expect(campaignReward({ won: false, mode: 'hard' })).toEqual({ xp: 23, coinsDelta: 0 });
    expect(campaignReward({ won: true, mode: 'qualquer' })).toEqual({ xp: 45, coinsDelta: 8 });
  });

  it('as molduras dos desafios: só quem venceu equipa; a rede aceita', () => {
    expect(framesForChallenges(['soNoOsso', 'tudoOuNada'])).toEqual([201, 203]);
    expect(sanitizeOnlineProfile({ equippedFrameLevel: 202 }).equippedFrameLevel).toBe(0);
    expect(sanitizeOnlineProfile({ equippedFrameLevel: 202, challengeFrames: [202, 999] })).toMatchObject({ equippedFrameLevel: 202, challengeFrames: [202] });
    expect(sanitizePeerProfile({ level: 1, frame: 203 }).frame).toBe(203);
    expect(CHALLENGE_FRAMES.every((f) => frameOf(f.level)?.dynamic)).toBe(true);
  });
});

describe('Versão 3.4: Pretas e Prateadas no perfil', () => {
  it('equipa onyx/silver sem compra; as da loja só compradas', () => {
    expect(sanitizeOnlineProfile({ equippedTileSkin: 'onyx' }).equippedTileSkin).toBe('onyx');
    expect(sanitizeOnlineProfile({ equippedTileSkin: 'silver' }).equippedTileSkin).toBe('silver');
    expect(sanitizeOnlineProfile({ equippedTileSkin: 'lapis' }).equippedTileSkin).toBe(null);
    expect(sanitizeOnlineProfile({ equippedTileSkin: 'lapis', ownedItems: ['pedra:lapis'] }).equippedTileSkin).toBe('lapis');
  });
});
