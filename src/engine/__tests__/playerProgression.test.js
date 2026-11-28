import { describe, expect, it } from 'vitest';
import { QUICK_UNLOCK_LEVEL, calculateMatchReward, campaignReward, quickMatchReward } from '../playerProgression.js';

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
